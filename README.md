<img src="docs/images/icon.png" alt="" width="96" align="right">

# Fortnite Chest Counter (desktop app)

A standalone Windows app for counting the Fortnite chests you open and logging rare treasure drops. No Stream Deck needed: the keys are on screen, and global hotkeys work while you play. You also get the full stats page, an OBS overlay and (optionally) Twitch chat commands.

Looking for the Stream Deck plugin? It lives in its own repository: **[Fortnite-Chest-Counter-Stream-Deck-Plugin](https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin)**.

<img src="docs/images/app-panel-mini.png" alt="The app's key panel and the mini window" width="470">

Author: [InnoXx1k](https://github.com/InnoXx1k)

> Made by a Fortnite player as a passion project to help other players. The idea and the feature ideas are mine; the code, design and documentation were created by AI (Claude), and I tested everything and gave feedback.

> Unofficial fan project. Not affiliated with, endorsed, sponsored or approved by Epic Games, Inc. See [LEGAL.md](LEGAL.md).

**Requirements:** Windows 10 or later (64-bit).

- [Screenshots](#screenshots)
- [Download and install](#download-and-install)
- [Using the app](#using-the-app)
- [Moving from the Stream Deck plugin](#moving-from-the-stream-deck-plugin)
- [Stats page, OBS overlay and Twitch](#stats-page-obs-overlay-and-twitch)
- [Updates](#updates)
- [Your data](#your-data)
- [Troubleshooting](#troubleshooting)
- [Support](#support)
- [Building from source](#building-from-source)
- [Code signing policy](#code-signing-policy)

## Screenshots

| | |
|---|---|
| ![Stats page](docs/images/02-dashboard.jpg) | ![Records and milestones](docs/images/03-records.jpg) |
| ![Treasures](docs/images/04-treasures.jpg) | ![Wrapped](docs/images/05-wrapped.jpg) |
| ![OBS overlay](docs/images/06-overlay.jpg) | ![Twitch chat](docs/images/07-twitch.jpg) |

The stats page, overlay and Twitch work the same in the app and in the Stream Deck plugin.

## Download and install

1. Open the [latest release](https://github.com/InnoXx1k/Fortnite-Chest-Counter-App/releases/latest).
2. Download **FortniteChestCounter-Setup-<version>.exe** and run it.
3. The app is not code-signed yet, so Windows SmartScreen may warn you. Click **More info → Run anyway**. Signing through SignPath Foundation is in progress, see the [Code signing policy](CODE_SIGNING_POLICY.md).

There is also a **portable** .exe that runs without installing. The portable version does not update itself.

## Using the app

- **Keys on screen.** Left click adds, right click removes.
  - Chest key: +1 / −1. **Hold** left click to save the current game.
  - Treasure keys: log a drop / take the last one back.
  - **✎ Edit** adds, removes, reorders and changes keys.
- **−, + and Save game** buttons above the keys.
- **Global hotkeys** (+1, −1, hold +1 = save the game) work while Fortnite is focused. Set them in Settings.
- **Stats inside the app.** The stats page opens in the app window.
- **Mini window** (optional): a small always-on-top chest counter over the game. Works over borderless or windowed Fortnite, not exclusive fullscreen.
- **Compact mode** (⇔): only the key panel, for a second screen.
- **Tray.** Closing the window keeps the app in the tray, so hotkeys, the overlay and Twitch keep working. The tray icon shows the chest count of the current game. Right-click it for +1 / −1, Save game, *Start with Windows* and *Quit*.
- **Windows notifications** (optional) for records, milestones and rare treasures.
- **Daily backups** into a folder you pick (default `Documents\Fortnite Chest Counter\Backups`). The last 30 days are kept.
- **Language:** English or Czech (CZ / EN in the stats page header).

## Moving from the Stream Deck plugin

On the first start the app looks for a running Chest Counter plugin and offers to move its data (games, treasures, records, quests and hotkeys). Later you can do it in Settings → *Load data from the Stream Deck plugin*, or restore a backup file saved on the plugin's stats page.

Don't let the plugin and the app count at the same time, or your hotkeys count twice.

## Stats page, OBS overlay and Twitch

These work the same as in the plugin, and the [plugin README](https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin#stats-page) describes them in detail.

- Stats page: inside the app, and also at `http://127.0.0.1:28999/` for a second screen.
- OBS overlay: add a **Browser** source with the URL `http://127.0.0.1:28999/overlay`, size 1920 × 1080.
- Twitch (optional): connect on the stats page, History tab → Twitch card. Each streamer uses their own free Twitch Client ID; the guide is on the page.

## Updates

The installed version checks this repository's releases and updates itself. You can see the version in Settings.

## Your data

Everything stays on your computer, in `%APPDATA%\Fortnite Chest Counter\data.json` (with a `.bak` copy of the previous save next to it). See [PRIVACY.md](PRIVACY.md).

## Troubleshooting

- **"Port 28999 is already used".** The Stream Deck plugin (or something else) is running on the same port. Quit Stream Deck or remove the plugin.
- **Hotkeys do nothing.** Check that another app isn't using the same combination.
- **The mini window is hidden in game.** Switch Fortnite to borderless or windowed mode.
- **The overlay is empty in OBS.** The app must be running (the tray is enough). Right-click the source and choose **Refresh**.

## Support

Found a bug or have an idea? [Open an issue](https://github.com/InnoXx1k/Fortnite-Chest-Counter-App/issues) or email **innoxgamescz@gmail.com**. Please include your Windows version, the app version and what you did before the problem happened.

## Building from source

Requirements: Node.js 24.

```
npm ci
npm test             # tests of the shared counting code
cd app
npm ci
npm start            # run the app
npm run portable     # release/FortniteChestCounter-<version>-portable.exe
npm run dist         # installer + portable (on Windows)
```

The counting, stats page, overlay, Twitch and hotkeys are shared with the Stream Deck plugin and live in `src/`. The app itself is in `app/src` (window, tray, on-screen keys, data file). Release steps are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/) (applied for; releases are signed once SignPath Foundation approves the project). Who builds, reviews and approves signed releases, and what gets signed, is described in the [Code signing policy](CODE_SIGNING_POLICY.md). Privacy: [PRIVACY.md](PRIVACY.md).

## License

[MIT](LICENSE). Third-party notices are in [LEGAL.md](LEGAL.md).
