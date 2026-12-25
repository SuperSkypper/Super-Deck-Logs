# Super Deck Logs

Super Deck Logs is a Decky Loader plugin for Steam Deck. It tracks Steam game sessions and writes Markdown notes with start and end times for Obsidian. Choose a log folder and configure notifications from the plugin panel.

## Project files

- `main.py` tracks game sessions and writes Markdown.
- `src/index.tsx` contains the Decky panel source recovered from the original package.
- `dist/index.js` is the packaged frontend loaded by Decky. The original frontend build configuration was unavailable when this repository was created.
- `Log_Template.md` defines the default note template.
