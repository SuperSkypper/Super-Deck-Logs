import os
import re
import ssl
import json
import asyncio
import subprocess
import urllib.request
from pathlib import Path
from datetime import datetime

try:
    import decky_plugin
except ImportError:
    decky_plugin = None  # type: ignore[assignment]
    import logging

    logger = logging.getLogger("DeckyRunner")
    logger.setLevel(logging.INFO)
    if not logger.hasHandlers():
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(levelname)s:%(name)s:%(message)s"))
        logger.addHandler(handler)
else:
    logger = decky_plugin.logger

# Determine paths respecting Decky environment (where the backend runs as root)
DECK_HOME = Path(
    os.environ.get("DECKY_USER_HOME")
    or (decky_plugin.DECKY_USER_HOME if decky_plugin and hasattr(decky_plugin, "DECKY_USER_HOME") else None)
    or "/home/deck"
)
PLUGIN_DIR = Path(
    (decky_plugin.DECKY_PLUGIN_DIR if decky_plugin and hasattr(decky_plugin, "DECKY_PLUGIN_DIR") else None)
    or (DECK_HOME / "homebrew" / "plugins" / "DeckyRunner")
)
CONFIG_FILE = Path(
    (decky_plugin.DECKY_PLUGIN_SETTINGS_DIR if decky_plugin and hasattr(decky_plugin, "DECKY_PLUGIN_SETTINGS_DIR") else None)
    or PLUGIN_DIR
) / "config.json"
LOGTEXT_FILE = PLUGIN_DIR / "Log_Template.md"

# Default log directory â€” can be overridden via config.json
DEFAULT_GAMELOGS_DIR = PLUGIN_DIR / "gamelogs"

# Steam root path where libraryfolders.vdf lives
STEAM_ROOT = DECK_HOME / ".local" / "share" / "Steam"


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


def _save_config(config: dict):
    """Persists plugin config to disk."""
    try:
        CONFIG_FILE.write_text(json.dumps(config, indent=2), encoding="utf-8")
    except Exception as e:
        logger.error(f"Error saving config: {e}")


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
            headers={"User-Agent": "DeckyRunner/1.0"},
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
        cache[app_id] = year
        config["release_year_cache"] = cache
        _save_config(config)

        return year
    except Exception as e:
        logger.warning(f"Could not parse release year for {app_id}: {e}")
        return None


# ---------------------------------------------------------------------------
# Plugin
# ---------------------------------------------------------------------------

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

        # Load persisted log directory (falls back to default if not set)
        config = _load_config()
        self._gamelogs_dir = Path(config.get("logs_dir", DEFAULT_GAMELOGS_DIR))
        self._gamelogs_dir.mkdir(parents=True, exist_ok=True)

        self._task = asyncio.create_task(self._monitor_game_lifecycle())
        logger.info(f"DeckyRunner ready. Logs at {self._gamelogs_dir}")

    async def _unload(self):
        if self._task:
            self._task.cancel()
        logger.info("DeckyRunner plugin unloaded")

    # -----------------------------------------------------------------------
    # Frontend-facing API (called via Decky RPC)
    # -----------------------------------------------------------------------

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

    async def set_logs_dir(self, path: str | dict) -> dict:
        """
        Updates the log directory. Creates the folder if it doesn't exist.
        Returns {"success": True, "path": str} or {"success": False, "error": str}.
        """
        try:
            if isinstance(path, dict):
                path = path.get("path", "")

            new_path = Path(path).expanduser().resolve()
            new_path.mkdir(parents=True, exist_ok=True)

            self._gamelogs_dir = new_path

            config = _load_config()
            config["logs_dir"] = str(new_path)
            _save_config(config)

            logger.info(f"Log directory updated to: {new_path}")
            return {"success": True, "path": str(new_path)}
        except Exception as e:
            logger.error(f"Error setting log directory: {e}")
            return {"success": False, "error": str(e)}

    async def list_directory(self, path: str | dict) -> dict:
        """
        Lists the subdirectories in the given path.
        Returns {"success": True, "dirs": [...], "parent": str} or {"success": False, "error": str}.
        """
        try:
            if isinstance(path, dict):
                path = path.get("path", "")

            dir_path = Path(path).expanduser().resolve()
            
            if not dir_path.exists():
                return {"success": False, "error": f"Path does not exist: {path}"}
            
            if not dir_path.is_dir():
                return {"success": False, "error": f"Path is not a directory: {path}"}
            
            # Get subdirectories
            dirs = sorted([d.name for d in dir_path.iterdir() if d.is_dir()])
            
            # Get parent path
            parent = str(dir_path.parent) if dir_path.parent != dir_path else None
            
            return {
                "success": True,
                "dirs": dirs,
                "parent": parent,
                "current": str(dir_path),
            }
        except Exception as e:
            logger.error(f"Error listing directory {path}: {e}")
            return {"success": False, "error": str(e)}

    # -----------------------------------------------------------------------
    # Game monitoring loop
    # -----------------------------------------------------------------------

    async def _monitor_game_lifecycle(self):
        while True:
            try:
                running = self._get_running_game()

                if running and running["id"] != self.current_game_id:
                    self.current_game_id = running["id"]
                    await self._on_game_start(running["id"], running["name"])

                elif not running and self.current_game_id:
                    await self._on_game_end()
                    self.current_game_id = None

            except Exception as e:
                logger.error(f"Error in monitoring loop: {e}")

            await asyncio.sleep(3)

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
        try:
            result = subprocess.run(["ps", "aux"], capture_output=True, text=True)
        except Exception as e:
            logger.error(f"Error checking running game: {e}")
            return None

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
        if decky_plugin is None:
            logger.info(f"Skipping toast notification because decky_plugin is unavailable: {message}")
            return
        try:
            logger.info(f"Emitting toast notification: {message}")
            await decky_plugin.emit("deckyrunner_toast", message)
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
        filename = f"{{{timestamp}}} {safe_name}{year_suffix} {{SD}}.md"

        # The configured folder may have been removed or unmounted since the
        # plugin started, so recreate it before writing. Without this the
        # write fails and no log is produced at all.
        try:
            self._gamelogs_dir.mkdir(parents=True, exist_ok=True)
        except Exception as e:
            logger.error(f"Could not create log directory {self._gamelogs_dir}: {e}")
            self.current_log_file = None
            return

        self.current_log_file = self._gamelogs_dir / filename

        content = _get_log_template(datetime_str)
        try:
            self.current_log_file.write_text(content, encoding="utf-8")
        except Exception as e:
            logger.error(f"Could not write log file {self.current_log_file}: {e}")
            self.current_log_file = None
            return
        await self._send_notification("Log Created")
        logger.info(f"Game started: {game_id} ({game_name}) | Log: {filename}")

    async def _on_game_end(self):
        """Fills in the End field when a game session ends."""
        datetime_str = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")

        # Only ever update the file this session created and opened itself.
        # The previous fallback picked the last *.md in the folder and wrote
        # the End into it, which silently overwrote an unrelated
        # historical log whenever the session reference was lost (e.g. the
        # plugin reloaded mid-session). Never write to a file we did not
        # create in this session.
        if not self.current_log_file:
            logger.warning("Game ended but no log file belongs to this session; nothing to update")
            return

        if not self.current_log_file.exists():
            logger.warning(
                f"Session log disappeared before game end: {self.current_log_file.name}; nothing to update"
            )
            self.current_log_file = None
            return

        try:
            content = self.current_log_file.read_text(encoding="utf-8")
        except Exception as e:
            logger.error(f"Could not read session log {self.current_log_file.name}: {e}")
            self.current_log_file = None
            return

        updated = "\n".join(
            f"End: {datetime_str}" if line.startswith("End:") else line
            for line in content.splitlines()
        )
        self.current_log_file.write_text(updated, encoding="utf-8")
        await self._send_notification("Log Ended")
        logger.info(f"Game ended. Log updated: {self.current_log_file.name}")
        self.current_log_file = None
