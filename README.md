<img src="docs/images/icon.png" alt="" width="96" align="right">

# Fortnite Chest Counter (desktop app)

A standalone Windows app for counting the Fortnite chests you open and logging rare treasure drops. No Stream Deck needed: the counter is on screen, and global hotkeys work while you play. You also get the full stats page, a mini window over the game, a friends leaderboard, an OBS overlay and (optionally) Twitch chat commands.

Looking for the Stream Deck plugin? It lives in its own repository: **[Fortnite-Chest-Counter-Stream-Deck-Plugin](https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin)**.

![Fortnite Chest Counter desktop app](docs/images/app-00-thumbnail.jpg)

Author: [InnoXx1k](https://github.com/InnoXx1k)

> Made by a Fortnite player as a passion project to help other players. The idea and the feature ideas are mine; the code, design and documentation were created by AI (Claude), and I tested everything and gave feedback.

> Unofficial fan project. Not affiliated with, endorsed, sponsored or approved by Epic Games, Inc. Portions of the materials used are trademarks and/or copyrighted works of Epic Games, Inc. All rights reserved by Epic. This material is not official and is not endorsed by Epic. See [LEGAL.md](LEGAL.md).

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

## Screenshots

| | |
|---|---|
| ![The counter and the stats page](docs/images/app-01-app.jpg) | ![Mini window on top of the game](docs/images/app-02-mini.jpg) |
| ![History with tags](docs/images/app-03-history.jpg) | ![Treasures, odds and luck](docs/images/app-04-treasures.jpg) |
| ![Friends leaderboard](docs/images/app-05-leaderboard.jpg) | ![Chest Wrapped](docs/images/app-06-wrapped.jpg) |
| ![Settings](docs/images/app-07-settings.jpg) | ![OBS overlay](docs/images/app-08-stream.jpg) |

The stats page, overlay and Twitch work the same in the app and in the Stream Deck plugin.

## Download and install

1. Open the [latest release](https://github.com/InnoXx1k/Fortnite-Chest-Counter-App/releases/latest).
2. Download **FortniteChestCounter-Setup-<version>.exe** and run it.
3. The app is not code-signed, so Windows SmartScreen may warn you. Click **More info → Run anyway**.

There is also a **portable** .exe that runs without installing. The portable version does not update itself.

## Using the app

- **The left panel** holds everything you press while playing:
  - **The big number** is the current game: left click +1, right click −1, **hold** left click to save the game. The −, + and *Save game* buttons do the same.
  - **Playing**: pick the tag for this game (Solo, Duo, Trio, Squad or your own). Every saved game keeps its tag, and History can filter by it.
  - **Treasures**: left click logs a drop, right click takes it back. Each row shows the odds and how many you have.
  - **✎ Edit** adds, removes, reorders and changes the keys.
- **Global hotkeys** (+1, −1, hold +1 = save the game) work while Fortnite is focused. Set them in Settings.
- **Stats inside the app.** The stats page opens in the app window: overview, treasures, quests, achievements, history with notes and tags, and Chest Wrapped.
- **Friends leaderboard** (opt-in): make a group, send friends the code, and compare today, week, total, best game and more. Weekly challenges (first to 100, Gizmo hunt, best weekend game, group goal), duels, winner of the week, who is playing right now, friends' profiles and badges. Only your nickname, totals and weekly numbers are shared (see PRIVACY.md).
- **Mini window** (optional): a small always-on-top chest counter over the game. Works over borderless or windowed Fortnite, not exclusive fullscreen.
- **Compact mode** (⇔): only the key panel, for a second screen.
- **Tray.** Closing the window keeps the app in the tray, so hotkeys, the overlay and Twitch keep working. The tray icon shows the chest count of the current game. Right-click it for +1 / −1, Save game, *Start with Windows* and *Quit*.
- **Windows notifications** (optional) for records, milestones and rare treasures.
- **Daily backups** into a folder you pick (default `Documents\Fortnite Chest Counter\Backups`). The last 30 days are kept.
- **Language:** English or Czech (CZ / EN in the stats page header).
- **Settings** as their own page, like Windows 11 Settings, with search. Open them with the *Settings* button in the left panel.
- **Report a bug** (Settings → General): saves a file with the version and the end of the log (no games, webhook or sign-ins) and opens a GitHub issue or an e-mail.
- **Setup guide** on the first start (language, hotkeys, tag, start with Windows). Open it again in Settings → General → *Setup guide*.
- **Show the app when you start Fortnite** (on by default, can be turned off in Settings): while the app runs in the tray, its window (and the mini window, if on) pops up when you launch Fortnite. It only checks the Windows process list for the game's name.
- **Excel export**: Export & backup tab → *Excel*: games, days and treasures in one .xlsx.
- **Look and sound**: themes and accent colours, your own sounds, and a day summary you can send to Discord.

## Moving from the Stream Deck plugin

On the first start the app looks for a running Chest Counter plugin and offers to move its data (games, treasures, records, quests and hotkeys). Later you can do it in Settings → Data and backups → *Load data from the Stream Deck plugin*, or restore a backup file saved on the plugin's stats page.

**Using both:** the plugin 1.6 and newer links up with the app by itself. While the app runs, the Stream Deck keys count straight into the app, and hotkeys are read only once. When the app closes, the plugin carries on with the same data, and whatever it counts alone reaches the app next time. If both changed in the meantime, the app asks which data to keep and saves the other one as a backup. An older plugin can't do this: clear its hotkeys so they don't count twice.

## Moving to a new computer

Copy the folder `%APPDATA%\Fortnite Chest Counter` from the old PC to the same place on the new one (with the app closed): that's all data, settings, tags and your own sounds. Or, for the data only: stats page → Export & backup → *Backup (JSON)*, then *Restore backup* on the new PC.

## Stats page, OBS overlay and Twitch

These work the same as in the plugin, and the [plugin README](https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin#stats-page) describes them in detail.

- Stats page: inside the app, and also at `http://127.0.0.1:28999/` for a second screen.
- OBS overlay: add a **Browser** source with the URL `http://127.0.0.1:28999/overlay`, size 1920 × 1080.
- Twitch (optional): connect on the stats page, History tab → Twitch card. Each streamer uses their own free Twitch Client ID; the guide is on the page.

## Updates

The installed version checks this repository's releases and updates itself. You can see the version in Settings → Updates.

## Your data

Everything stays on your computer, in `%APPDATA%\Fortnite Chest Counter\data.json` (with a `.bak` copy of the previous save next to it). See [PRIVACY.md](PRIVACY.md).

## Troubleshooting

- **"Port 28999 is already used".** An older Stream Deck plugin (before 1.6) or another program is running on the same port. Update the plugin, or quit Stream Deck.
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

## License

[MIT](LICENSE). Third-party notices are in [LEGAL.md](LEGAL.md).
