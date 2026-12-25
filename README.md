# Super Deck Logs

Super Deck Logs is a Decky Loader plugin for Steam Deck. It tracks Steam game sessions and writes Markdown notes with start and end times for Obsidian. Choose a log folder and configure notifications from the plugin panel.

## Install and update

In Decky Loader, enable Developer Mode under General. Open Developer, then paste this URL into **Install Plugin from URL**:

https://github.com/SuperSkypper/Super-Deck-Logs/releases/latest/download/Super-Deck-Logs.zip

The plugin checks for updates when it loads and every six hours while it is active. With notifications enabled, it shows an alert when a new version is available. Open **Update** in the plugin to check manually or copy the install URL.

## Project files

- `main.py` tracks game sessions and writes Markdown.
- `src/index.tsx` contains the Decky panel source recovered from the original package.
- `dist/index.js` is the packaged frontend loaded by Decky. The original frontend build configuration was unavailable when this repository was created.
- `Log_Template.md` defines the default note template.
