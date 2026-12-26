# Super Deck Logs

Super Deck Logs is a Decky Loader plugin for Steam Deck. It tracks Steam game sessions and writes Markdown notes with start and end times for Obsidian. Choose a log folder and configure notifications from the plugin panel.

## Install and update

In Decky Loader, enable Developer Mode under General. Open Developer, then paste this URL into **Install Plugin from URL**:

https://github.com/SuperSkypper/Super-Deck-Logs/releases/latest/download/Super-Deck-Logs.zip

The plugin checks for updates when it loads and every six hours while it is active. With notifications enabled, it shows an alert when a new version is available. Open **Update** in the plugin to check manually or copy the install URL.

## Project files

- `main.py` tracks game sessions and writes Markdown.
- `src/index.tsx` contains the Decky panel. The loader bindings, folder picker and update controls live in src/controls.js.
- `dist/index.js` is the packaged frontend loaded by Decky. Run npm ci then npm run build to regenerate it.
- `Log_Template.md` defines the default note template.

## Session recovery

If a note cannot be closed safely, its path and original end time are kept in a
separate pending JSON record in the plugin settings directory. Review the note
and fill in the missing End field using that timestamp. Later games continue to log.
