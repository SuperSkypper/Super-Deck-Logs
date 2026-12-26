import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

import main


class Sessions(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.log = self.root / "game.md"
        session = self.root / "active-session.json"
        session.write_text("{}")
        self.enterContext(patch.object(main, "SESSION_FILE", session))
        self.plugin = main.Plugin()
        self.plugin.current_game_id = "10"
        self.plugin.current_log_file = self.log
        self.plugin._send_notification = AsyncMock()

    async def test_bom_and_interleaved_edit(self):
        initial = b"\xef\xbb\xbf---\r\nEnd:\r\n---\r\nhello"
        self.log.write_bytes(initial)
        write = main._write_atomic
        def interleave(path, content, **kw):
            if path.read_bytes() == initial:
                path.write_bytes(initial + b" world")
            return write(path, content, **kw)
        with patch.object(main, "_write_atomic", interleave):
            await self.plugin._on_game_end()
        result = self.log.read_bytes()
        self.assertTrue(result.startswith(b"\xef\xbb\xbf---\r\nEnd: 20"))
        self.assertTrue(result.endswith(b"\r\n---\r\nhello world"))
        self.assertFalse(main.SESSION_FILE.exists())

    async def test_unparseable_log_keeps_recovery_record(self):
        self.log.write_text("note without metadata")
        await self.plugin._on_game_end()
        self.assertIsNone(self.plugin.current_game_id)
        pending, = self.root.glob("pending-*.json")
        self.assertEqual(json.loads(pending.read_text())["log_file"], str(self.log))
        self.assertEqual(self.log.read_text(), "note without metadata")

    async def test_preserve_manual_end(self):
        value = "---\nEnd: manual\n---\n"
        self.log.write_text(value)
        await self.plugin._on_game_end()
        self.assertEqual(self.log.read_text(), value)
        self.assertFalse(list(self.root.glob("pending-*.json")))

    async def test_failed_folder_change_keeps_previous_value(self):
        self.plugin._gamelogs_dir = self.root
        with patch.object(main, "prepare_output_folder", side_effect=PermissionError):
            result = await self.plugin.set_logs_dir({"path": str(self.root / "new")})
        self.assertFalse(result["success"])
        self.assertEqual(self.plugin._gamelogs_dir, self.root)
        self.assertTrue(main.inspect_folder(self.root / "missing")["missing"])

    async def test_only_uploaded_installable_updates(self):
        release = {"tag_name": "50.0.0", "assets": [{"name": main.RELEASE_ASSET, "state": "uploaded", "size": 21}]}
        self.enterContext(patch.object(main, "PLUGIN_DIR", Path(__file__).parent))
        with patch.object(main.urllib.request, "urlopen") as fetch:
            response = fetch.return_value.__enter__.return_value
            for changes, ok in [({}, True), ({"draft": True}, False), ({"prerelease": True}, False),
                                ({"assets": []}, False), ({"assets": [{"name": main.RELEASE_ASSET, "size": 0}]}, False)]:
                response.read.return_value = json.dumps({**release, **changes})
                result = await self.plugin.check_for_update()
                self.assertEqual(result.get("available", False), ok)
