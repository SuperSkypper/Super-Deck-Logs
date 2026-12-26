import os
import re
import ssl
import json
import asyncio
import subprocess
import tempfile
import stat
import urllib.request
from pathlib import Path
from datetime import datetime

try:
    import decky
except ImportError:
    try:
        import decky_plugin as decky
    except ImportError:
        decky = None  # type: ignore[assignment]

if decky is None:
    import logging

    logger = logging.getLogger("Super Deck Logs")
    logger.setLevel(logging.INFO)
    if not logger.hasHandlers():
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(levelname)s:%(name)s:%(message)s"))
        logger.addHandler(handler)
else:
    logger = decky.logger

# Determine paths respecting Decky environment (where the backend runs as root)
DECK_HOME = Path(
    os.environ.get("DECKY_USER_HOME")
    or (decky.DECKY_USER_HOME if decky and hasattr(decky, "DECKY_USER_HOME") else None)
    or "/home/deck"
)
PLUGIN_DIR = Path(
    (decky.DECKY_PLUGIN_DIR if decky and hasattr(decky, "DECKY_PLUGIN_DIR") else None)
    or (DECK_HOME / "homebrew" / "plugins" / "Super Deck Logs")
)
CONFIG_FILE = Path(
    (decky.DECKY_PLUGIN_SETTINGS_DIR if decky and hasattr(decky, "DECKY_PLUGIN_SETTINGS_DIR") else None)
    or PLUGIN_DIR
) / "config.json"
SESSION_FILE = CONFIG_FILE.with_name("active-session.json")
LOGTEXT_FILE = PLUGIN_DIR / "Log_Template.md"

# Default log directory â€” can be overridden via config.json
DEFAULT_GAMELOGS_DIR = PLUGIN_DIR / "gamelogs"

# Steam root path where libraryfolders.vdf lives
STEAM_ROOT = DECK_HOME / ".local" / "share" / "Steam"

LATEST_RELEASE_API = "https://api.github.com/repos/SuperSkypper/Super-Deck-Logs/releases/latest"
RELEASE_ASSET = "Super-Deck-Logs.zip"
VERSION_PATTERN = re.compile(r"[0-9]+\.[0-9]+\.[0-9]+")



# ---------------------------------------------------------------------------
# TLS helpers
# ---------------------------------------------------------------------------

# Candidate CA bundles, most authoritative first. Decky runs plugins inside a
# PyInstaller bundle, which ships its own certifi copy and can shadow the
# system trust store; naming the system bundle explicitly avoids that.
_CA_BUNDLE_CANDIDATES = (
    "/etc/ssl/certs/ca-certificates.crt",
    "/etc/ssl/cert.pem",
    "/etc/pki/tls/certs/ca-bundle.crt",
)


def _build_ssl_context() -> ssl.SSLContext:
    """
    Builds a TLS context that trusts the system CA store.

    Returns a default context as a fallback, so a missing bundle degrades to
    the previous behaviour instead of breaking the lookup outright.
    """
    for bundle in _CA_BUNDLE_CANDIDATES:
        try:
            if os.path.exists(bundle):
                ctx = ssl.create_default_context(cafile=bundle)
                logger.info(f"TLS trust store: {bundle} ({len(ctx.get_ca_certs())} CAs)")
                return ctx
        except Exception as e:
            logger.warning(f"Could not load CA bundle {bundle}: {e}")

    # Fall back to certifi if the distro bundle is unavailable
    try:
        import certifi  # type: ignore

        ctx = ssl.create_default_context(cafile=certifi.where())
        logger.info(f"TLS trust store: certifi ({certifi.where()})")
        return ctx
    except Exception as e:
        logger.warning(f"Falling back to default TLS context: {e}")

    return ssl.create_default_context()


# Built once at import; the retry loop in _get_release_year handles the case
# where the network is not yet online when the plugin starts.
_SSL_CONTEXT = _build_ssl_context()


# ---------------------------------------------------------------------------
# Config helpers
# ---------------------------------------------------------------------------

def _load_config() -> dict:
    """Loads plugin config from disk. Returns empty dict if missing or invalid."""
    if CONFIG_FILE.exists():
        try:
            return json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
        except Exception as e:
            logger.error(f"Error reading config: {e}")
    return {}


class NoteChanged(Exception):
    pass


def _write_atomic(path: Path, content: str, mode: int = 0o600, *, expected=None, owner=None):
    existing = path.stat() if path.exists() else None
    temporary_path = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", dir=path.parent, encoding="utf-8", newline="", delete=False
        ) as temporary:
            temporary_path = Path(temporary.name)
            temporary.write(content)
        if existing and hasattr(os, "chown"):
            temporary_stat = temporary_path.stat()
            if (temporary_stat.st_uid, temporary_stat.st_gid) != (existing.st_uid, existing.st_gid):
                os.chown(temporary_path, existing.st_uid, existing.st_gid)
        if owner is not None and hasattr(os, "chown") and os.geteuid() == 0:
            os.chown(temporary_path, owner.st_uid, owner.st_gid)
        temporary_path.chmod(stat.S_IMODE(existing.st_mode) if existing else mode)
        if expected is not None and path.read_bytes() != expected:
            raise NoteChanged
        temporary_path.replace(path)
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)


def _save_config(config: dict):
    """Persist plugin config or propagate the write failure to the caller."""
    CONFIG_FILE.parent.mkdir(parents=True, exist_ok=True)
    _write_atomic(CONFIG_FILE, json.dumps(config, indent=2))


def _migrate_legacy_settings():
    if CONFIG_FILE.exists():
        return

    legacy_settings = CONFIG_FILE.parent.with_name("DeckyRunner")
    legacy_config = legacy_settings / CONFIG_FILE.name
    try:
        config = json.loads(legacy_config.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return
    except (OSError, ValueError) as error:
        logger.warning(f"Could not read legacy settings: {error}")
        return

    try:
        CONFIG_FILE.parent.mkdir(parents=True, exist_ok=True)
        legacy_session = legacy_settings / SESSION_FILE.name
        if legacy_session.is_file() and not SESSION_FILE.exists():
            _write_atomic(SESSION_FILE, legacy_session.read_text(encoding="utf-8"))
        _save_config(config)
    except OSError as error:
        logger.warning(f"Could not migrate legacy settings: {error}")


def _get_log_template(date_start: str) -> str:
    """Loads the log header template from Log_Template.md, with a fallback."""
    if LOGTEXT_FILE.exists():
        try:
            template = LOGTEXT_FILE.read_text(encoding="utf-8")
            return template.format(date_start=date_start)
        except Exception as e:
            logger.warning(f"Could not read log template: {e}")

    return (
        "---\n"
        f"Start: {date_start}\n"
        "End:\n"
        "Media Version:\n"
        "Version:\n"
        "Platform:\n"
        "  - \"[[ðŸŽ®SD = Steam Deck]]\"\n"
        "---\n"
    )


# ---------------------------------------------------------------------------
# Steam library helpers
# ---------------------------------------------------------------------------

def _get_steam_library_paths() -> list[Path]:
    """
    Reads libraryfolders.vdf and returns all configured Steam library paths,
    including the default library.
    """
    libraries = [STEAM_ROOT / "steamapps"]  # default library always included

    vdf_path = STEAM_ROOT / "steamapps" / "libraryfolders.vdf"
    if not vdf_path.exists():
        logger.warning(f"libraryfolders.vdf not found at {vdf_path}")
        return libraries

    try:
        content = vdf_path.read_text(encoding="utf-8", errors="ignore")
        # VDF entries look like:  "path"   "/some/library/path"
        for match in re.finditer(r'"path"\s+"([^"]+)"', content):
            path = Path(match.group(1)) / "steamapps"
            if path not in libraries and path.exists():
                libraries.append(path)
                logger.info(f"Steam library found: {path}")
    except Exception as e:
        logger.error(f"Error reading libraryfolders.vdf: {e}")

    return libraries


# ---------------------------------------------------------------------------
# Steam Store API helper
# ---------------------------------------------------------------------------

async def _get_release_year(app_id: str) -> str | None:
    """
    Fetches the release year for a Steam app via the Store API.
    Returns a 4-digit year string (e.g. '2018'), or None on failure.
    Results are cached in config.json under 'release_year_cache'.
    """
    # Check cache first to avoid redundant API calls
    config = _load_config()
    cache: dict = config.get("release_year_cache", {})
    if app_id in cache:
        return cache[app_id]

    url = f"https://store.steampowered.com/api/appdetails?appids={app_id}&filters=release_date"

    def fetch_json() -> dict:
        request = urllib.request.Request(
            url,
            headers={"User-Agent": "Super-Deck-Logs/1.0"},
        )
        with urllib.request.urlopen(request, timeout=5, context=_SSL_CONTEXT) as response:
            return json.loads(response.read().decode("utf-8"))

    # The plugin starts before the network is guaranteed to be online (the
    # Decky unit only waits for network.target, not network-online.target), so
    # the first lookup after boot often fails with a TLS/DNS error. Retry with
    # backoff instead of giving up and losing the year permanently.
    data = None
    last_error: Exception | None = None
    for attempt, delay in enumerate((0, 2, 5, 10)):
        if delay:
            await asyncio.sleep(delay)
        try:
            data = await asyncio.to_thread(fetch_json)
            break
        except Exception as e:
            last_error = e
            if attempt < 3:
                logger.info(f"Release year lookup for {app_id} failed (attempt {attempt + 1}/4), retrying: {e}")

    if data is None:
        logger.warning(f"Could not fetch release year for {app_id} after retries: {last_error}")
        return None

    try:
        app_data = data.get(app_id, {})
        if not app_data.get("success"):
            return None

        # Steam returns dates in various formats: "21 Nov, 2018" / "2018" / "Q4 2018"
        release_date: str = app_data["data"]["release_date"].get("date", "")
        year_match = re.search(r"\b(19|20)\d{2}\b", release_date)
        year = year_match.group(0) if year_match else None

        # Persist to cache so we don't hit the API again for this game
        config = _load_config()
        config.setdefault("release_year_cache", {})[app_id] = year
        try:
            _save_config(config)
        except OSError as e:
            logger.warning(f"Could not cache release year for {app_id}: {e}")

        return year
    except Exception as e:
        logger.warning(f"Could not parse release year for {app_id}: {e}")
        return None


# ---------------------------------------------------------------------------
# Plugin
# ---------------------------------------------------------------------------

def deck_user():
    import pwd
    account = pwd.getpwuid(DECK_HOME.stat().st_uid)
    runtime = f"/run/user/{account.pw_uid}"
    options = {
        "env": {
            "HOME": str(DECK_HOME), "USER": account.pw_name, "PATH": "/usr/bin:/bin",
            "XDG_RUNTIME_DIR": runtime, "DBUS_SESSION_BUS_ADDRESS": f"unix:path={runtime}/bus",
        },
        "cwd": str(DECK_HOME),
    }
    effective_uid = os.geteuid()
    if effective_uid == 0 and account.pw_uid != 0:
        options.update(user=account.pw_uid, group=account.pw_gid,
                       extra_groups=os.getgrouplist(account.pw_name, account.pw_gid))
    elif effective_uid != account.pw_uid:
        raise RuntimeError("Folder access must run as the Steam Deck session user.")
    return options


def folder_path(path):
    if not isinstance(path, str) or not Path(path).is_absolute() or "\0" in path:
        raise ValueError("Choose an absolute folder path.")
    return Path(path)


def inspect_folder(path):
    directory = path.resolve()
    parent = str(directory.parent) if directory.parent != directory else None
    try:
        dirs = sorted(entry.name for entry in directory.iterdir() if entry.is_dir())
    except FileNotFoundError:
        return {
            "success": False,
            "parent": parent,
            "missing": True,
            "error": "Folder not found. Choose Create and Select to create it.",
        }
    except (OSError, RuntimeError):
        return {"success": False, "parent": parent, "error": "Could not open this folder."}
    return {"success": True, "dirs": dirs, "parent": parent, "current": str(directory)}


def check_output_folder(path):
    result = subprocess.run(["test", "-d", str(path), "-a", "-w", str(path), "-a", "-x", str(path)],
                            **deck_user(), timeout=5)
    if result.returncode:
        raise RuntimeError("Choose a folder the Steam Deck user can write to.")


def prepare_output_folder(path, create=False):
    if create:
        subprocess.run(["mkdir", "-p", "--", str(path)], **deck_user(), capture_output=True,
                       check=True, timeout=5)
    check_output_folder(path)


def create_child_folder(parent, name):
    if not isinstance(name, str):
        raise ValueError("Enter a folder name.")
    name = name.strip()
    if not name or name in (".", "..") or any(ord(char) < 32 or char in "/\\" for char in name):
        raise ValueError("Enter a folder name without slashes.")
    path = parent / name
    result = subprocess.run(["mkdir", "--", str(path)], **deck_user(), capture_output=True, timeout=5)
    if result.returncode:
        if path.exists() or path.is_symlink():
            raise ValueError("A file or folder with that name already exists.")
        raise RuntimeError("Could not create the folder. Check that this location is writable.")
    return str(path)


class Plugin:
    current_game_id: str | None = None
    current_log_file: Path | None = None
    _task: asyncio.Task | None = None
    _gamelogs_dir: Path = DEFAULT_GAMELOGS_DIR

    # -----------------------------------------------------------------------
    # Lifecycle
    # -----------------------------------------------------------------------

    async def _main(self):
        PLUGIN_DIR.mkdir(parents=True, exist_ok=True)

        _migrate_legacy_settings()

        # Load persisted log directory (falls back to default if not set)
        config = _load_config()
        self._gamelogs_dir = Path(config.get("logs_dir", DEFAULT_GAMELOGS_DIR))
        self._restore_session()

        self._task = asyncio.create_task(self._monitor_game_lifecycle())
        logger.info(f"Super Deck Logs ready. Logs at {self._gamelogs_dir}")

    async def _unload(self):
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        logger.info("Super Deck Logs plugin unloaded")

    # -----------------------------------------------------------------------
    # Frontend-facing API (called via Decky RPC)
    # -----------------------------------------------------------------------

    async def check_for_update(self) -> dict:
        """Compare the installed version against the latest installable stable release."""
        def fetch_latest() -> str:
            request = urllib.request.Request(
                LATEST_RELEASE_API,
                headers={"Accept": "application/vnd.github+json", "User-Agent": "Super-Deck-Logs"},
            )
            with urllib.request.urlopen(request, timeout=8, context=_SSL_CONTEXT) as response:
                release = json.load(response)
            if release.get("draft") or release.get("prerelease"):
                raise ValueError("Expected a stable release")
            version = release.get("tag_name", "")
            if not VERSION_PATTERN.fullmatch(version) or not any(
                asset.get("name") == RELEASE_ASSET and asset.get("state") == "uploaded"
                and asset.get("size", 0) > 0 for asset in release.get("assets", [])
            ):
                raise ValueError("Latest release has no compatible version or ZIP")
            return version

        try:
            installed = json.loads((PLUGIN_DIR / "plugin.json").read_text(encoding="utf-8"))["version"]
            if not VERSION_PATTERN.fullmatch(installed):
                raise ValueError("Invalid installed version")
            latest = await asyncio.to_thread(fetch_latest)
            available = tuple(map(int, latest.split("."))) > tuple(map(int, installed.split(".")))
            return {"installed": installed, "latest": latest, "available": available}
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
            logger.warning(f"Could not check for a plugin update: {error}")
            return {"error": "Could not check for updates."}

    async def get_notifications_enabled(self) -> bool:
        """Returns whether notifications are enabled."""
        config = _load_config()
        return config.get("notifications_enabled", True)

    async def set_notifications_enabled(self, enabled: bool | dict) -> dict:
        """Persists the notification preference."""
        try:
            if isinstance(enabled, dict):
                enabled = enabled.get("enabled", True)
            config = _load_config()
            config["notifications_enabled"] = enabled
            _save_config(config)
            return {"success": True}
        except Exception as e:
            logger.error(f"Error saving notification setting: {e}")
            return {"success": False, "error": str(e)}

    async def get_logs_dir(self) -> str:
        """Returns the current log directory path as a string."""
        return str(self._gamelogs_dir)

    async def list_directory(self, path):
        try:
            if isinstance(path, dict):
                path = path.get("path")
            return await asyncio.to_thread(inspect_folder, folder_path(path))
        except (OSError, ValueError, RuntimeError) as error:
            logger.warning("Could not list log folders: %s", error)
            return {"success": False, "error": "Could not open this folder. Choose another folder."}

    async def create_log_folder(self, request):
        try:
            if not isinstance(request, dict):
                raise ValueError("Choose a parent folder and enter a folder name.")
            parent = folder_path(request.get("parent"))
            path = await asyncio.to_thread(create_child_folder, parent, request.get("name"))
            return {"path": path}
        except (ValueError, RuntimeError) as error:
            return {"error": str(error)}
        except (OSError, subprocess.SubprocessError):
            return {"error": "Could not create the folder. Check that this location is writable."}

    async def get_home(self):
        return str(DECK_HOME)

    async def set_logs_dir(self, path):
        try:
            create = isinstance(path, dict) and path.get("create") is True
            folder = folder_path(path.get("path") if isinstance(path, dict) else path).resolve()
            await asyncio.to_thread(prepare_output_folder, folder, create)
            config = _load_config()
            config["logs_dir"] = str(folder)
            _save_config(config)
            self._gamelogs_dir = folder
            return {"success": True, "path": str(folder)}
        except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
            logger.warning("Could not save log folder")
            return {"success": False, "error": "Could not save this folder. Choose a writable location."}

    def _restore_session(self):
        try:
            session = json.loads(SESSION_FILE.read_text(encoding="utf-8"))
            log_file = Path(session["log_file"])
            game_id = session["game_id"]
            if not log_file.is_absolute() or log_file.suffix != ".md" or not game_id.isdigit():
                raise ValueError("Invalid session record")
            if log_file.is_file():
                self.current_game_id = game_id
                self.current_log_file = log_file
        except FileNotFoundError:
            pass
        except (OSError, ValueError, TypeError, KeyError, AttributeError) as e:
            logger.warning(f"Could not restore active session: {e}")

    async def _monitor_game_lifecycle(self):
        while True:
            try:
                await self._update_session()
            except Exception as e:
                logger.error(f"Error in monitoring loop: {e}")

            await asyncio.sleep(3)

    async def _update_session(self):
        running = await asyncio.to_thread(self._get_running_game)
        if self.current_game_id and (not running or running["id"] != self.current_game_id):
            await self._on_game_end()

        if running and not self.current_game_id:
            await self._on_game_start(running["id"], running["name"])

    # -----------------------------------------------------------------------
    # Game detection
    # -----------------------------------------------------------------------

    def _get_running_game(self) -> dict | None:
        """
        Detects a running Steam game by locating its launch process.

        Steam starts a game through:
            reaper SteamLaunch AppId=<id> -- <runtime>/_v2-entry-point
                --verb=waitforexitandrun -- .../proton waitforexitandrun <game.exe>

        The discriminator is "--verb=waitforexitandrun": Steam reuses the same
        "reaper SteamLaunch AppId=" wrapper during downloads, updates,
        integrity checks and shader pre-compilation, but only a real play
        session goes on to wait for the game and exit with it. Checking just
        for the wrapper (the previous behaviour) made updates look like
        launches and produced spurious logs.

        Note: registry.vdf's RunningAppID was tried as an alternative source
        but is NOT reliable on SteamOS -- it was observed to stay "0" for the
        whole duration of a running game, so process inspection is used
        instead.

        Returns {"id": str, "name": str} or None when no game is running.
        """
        result = subprocess.run(
            ["ps", "aux"], capture_output=True, text=True, check=True, timeout=5
        )

        for line in result.stdout.splitlines():
            if "reaper" not in line or "SteamLaunch" not in line:
                continue
            if "AppId=" not in line or "waitforexitandrun" not in line:
                continue

            app_id = None
            for part in line.split():
                if part.startswith("AppId="):
                    val = part.split("=", 1)[1]
                    if val.isdigit():
                        app_id = val

            if app_id:
                name = self._get_game_name_from_manifest(app_id)
                return {"id": app_id, "name": name}

        return None

    def _get_game_name_from_manifest(self, app_id: str) -> str:
        """Reads the game name from its appmanifest across all Steam libraries."""
        for library_path in _get_steam_library_paths():
            manifest = library_path / f"appmanifest_{app_id}.acf"
            if manifest.exists():
                try:
                    content = manifest.read_text(encoding="utf-8", errors="ignore")
                    match = re.search(r'"name"\s+"([^"]+)"', content)
                    if match:
                        return match.group(1)
                except Exception as e:
                    logger.error(f"Error reading manifest for {app_id}: {e}")
        return f"Steam App {app_id}"

    def _sanitize_name(self, name: str) -> str:
        """
        Sanitizes a game name for use as a filename and Obsidian note title.
        - Replaces ':' with ' -'  (e.g. 'Reigns: The Witcher' -> 'Reigns - The Witcher')
        - Removes characters forbidden in Windows filenames / Obsidian: # [ ] ^ | \\ / * ? " < >
        - Removes trademark / copyright symbols: Â® â„¢ Â©
        - Collapses extra spaces
        """
        name = re.sub(r':\s*', ' - ', name)
        name = re.sub(r'[Â®â„¢Â©]', '', name)
        name = re.sub(r'[#\[\]^|\\/*?"<>]', '', name)
        name = re.sub(r' +', ' ', name).strip()
        return name

    # -----------------------------------------------------------------------
    # Log file management
    # -----------------------------------------------------------------------

    async def _send_notification(self, message: str):
        """Emits a toast event to the frontend, if notifications are enabled."""
        config = _load_config()
        if not config.get("notifications_enabled", True):
            return
        if decky is None:
            logger.info(f"Skipping toast notification because decky is unavailable: {message}")
            return
        try:
            logger.info(f"Emitting toast notification: {message}")
            await decky.emit("super_deck_logs_toast", message)
        except Exception as e:
            logger.warning(f"Could not emit toast event: {e}")

    async def _on_game_start(self, game_id: str, game_name: str):
        """Creates a new Markdown log file when a game session starts."""
        now = datetime.now()
        timestamp = now.strftime("%y%m%d-%H%M%S")
        datetime_str = now.strftime("%Y-%m-%dT%H:%M:%S")

        safe_name = self._sanitize_name(game_name)
        year = await _get_release_year(game_id)
        year_suffix = f" ({year})" if year else ""
        stem = f"{{{timestamp}}} {safe_name}{year_suffix} {{SD}}"
        self._gamelogs_dir.mkdir(parents=True, exist_ok=True)
        log_file = (self._gamelogs_dir / f"{stem}.md").absolute()
        suffix = 2
        while log_file.exists():
            log_file = log_file.with_name(f"{stem} ({suffix}).md")
            suffix += 1

        content = _get_log_template(datetime_str)
        SESSION_FILE.parent.mkdir(parents=True, exist_ok=True)
        _write_atomic(SESSION_FILE, json.dumps({"game_id": game_id, "log_file": str(log_file)}))
        _write_atomic(log_file, content, mode=0o644, owner=DECK_HOME.stat() if DECK_HOME.exists() else None)
        self.current_game_id = game_id
        self.current_log_file = log_file
        await self._send_notification("Log Created")
        logger.info(f"Game started: {game_id} ({game_name}) | Log: {log_file.name}")

    async def _on_game_end(self):
        """Close the active note and clear its persisted session."""
        log_file = self.current_log_file
        if log_file is None:
            raise RuntimeError("Active game has no associated log")

        ended_at = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
        try:
            for attempt in range(3):
                original = log_file.read_bytes()
                content = original.decode("utf-8")
                front = re.match(r"^\ufeff?---[ \t]*\r?\n(.*?)^---[ \t]*(?:\r?\n|$)", content, re.M | re.S)
                if not front:
                    raise ValueError("Missing frontmatter")
                field = re.search(r"^End:[ \t]*([^\r\n]*)", front[1], re.M)
                if not field:
                    raise ValueError("Missing End field")
                if field[1].strip():
                    break
                at = front.start(1) + field.start()
                updated = content[:at] + "End: " + ended_at + content[front.start(1) + field.end():]
                try:
                    _write_atomic(log_file, updated, expected=original)
                    await self._send_notification("Log Ended")
                    break
                except NoteChanged:
                    if attempt == 2:
                        raise
        except (OSError, ValueError, NoteChanged) as error:
            # Keep the path and actual end time for recovery, never overwrite a conflicting edit.
            logger.warning("Could not close %s: %s", log_file, error)
            pending = SESSION_FILE.with_name("pending-" + os.urandom(8).hex() + ".json")
            _write_atomic(pending, json.dumps({"game_id": self.current_game_id,
                                               "log_file": str(log_file), "end": ended_at}))
            await self._send_notification("Log needs review: " + log_file.name)
        SESSION_FILE.unlink(missing_ok=True)
        self.current_log_file = None
        self.current_game_id = None
