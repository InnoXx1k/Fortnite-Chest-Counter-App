# Changelog (desktop app)

The app is versioned separately from the Stream Deck plugin. The shared counting code comes from the plugin; its changes are listed in the [plugin changelog](https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin/blob/main/CHANGELOG.md).

## 1.1.0
- First public release of the desktop app, with every feature of the Stream Deck plugin 1.5.1.1.
- Keys on screen (left click adds, right click removes, hold the chest key to save the game), with **−, + and Save game** buttons above them.
- Stats page inside the app window; still available at `http://127.0.0.1:28999/` and the OBS overlay at `/overlay`.
- Global hotkeys, tray icon with the current game's chest count, *Start with Windows*.
- Optional always-on-top mini window, compact mode and Windows notifications.
- Daily backups to a chosen folder (last 30 days kept).
- Moving data from a running Stream Deck plugin.
- Installer with automatic updates, plus a portable .exe.
