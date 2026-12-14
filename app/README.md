# Fortnite Chest Counter – desktop app

The same Chest Counter as the Stream Deck plugin, as a normal Windows app. No Stream Deck needed.

- **Keys on screen**: the left panel has the same keys as Stream Deck. Left click adds, right click removes:
  chest key = +1 / −1 (hold left click = save the game), treasure keys = dropped / take the last one back. **✎ Edit** adds, removes, reorders and changes keys.
- **Stats inside the app**: the stats page opens in the app window, not in the browser
  (it is still on `http://127.0.0.1:28999/` for a second screen, and the OBS overlay stays on `/overlay`).
- **Global hotkeys** (+1 / −1, hold +1 = save the game) work while Fortnite is focused, same as in the plugin.
- **Tray**: closing the window keeps the app in the tray, so hotkeys, the overlay and Twitch keep working.
  Right-click the tray icon for +1 / −1, saving a game, *Start with Windows* and *Quit*.
- **Moving from the plugin**: on the first start the app finds a running Stream Deck plugin and offers to move its data
  (games, treasures, records, quests, hotkeys). Later: Settings → Data and backups → *Load data from the Stream Deck plugin*, or a backup
  file from the plugin's stats page. Don't let the plugin and the app count at the same time.
- **−, + and Save game** buttons above the keys.
- **Compact mode** (⇔): only the key panel, no stats, for a second screen.
- **Mini window** (optional): a small always-on-top chest counter over the game (works over borderless / windowed
  Fortnite, not exclusive fullscreen). Drag it anywhere.
- **Tray icon** shows the chest count of the current game.
- **Windows notifications** (optional) for records, milestones and rare treasures.
- **Daily backups** into a folder you pick (default `Documents\Fortnite Chest Counter\Backups`), the last 30 days are kept.
- **Automatic updates** in the installed version (setup .exe), from the `app-latest` release on GitHub.
- **Tags** (Solo / Duo / Trio / Squad / your own): pick what you're playing and every saved game gets that tag. Stats stay shared; filter the history by tag and change a game's tag from History → 🎁.
- **Game notes** with search in the history, **season comparison**, **game timer** with chests per minute.
- **Friends leaderboard** (1.6): groups with a join code, shared leaderboard of chests, records, tokens and level. Opt-in, anonymous, see PRIVACY.md. Backend: Firebase (free plan), rules in `firebase/firestore.rules`.
- **Themes and accent colours**, **custom sounds**, **day summary to Discord** (your own webhook), foldable left panel.
- Data: `%APPDATA%\Fortnite Chest Counter\data.json` (a `.bak` of the previous save sits next to it).

## Build

```
cd app
npm ci
npm start            # run it
npm run portable     # release/FortniteChestCounter-<version>-portable.exe
npm run dist         # installer + portable (on Windows; on Linux the installer needs a working Wine)
```

## Versions and releases

The app has its own versions (from 1.1.0), separate from the Stream Deck plugin (1.5.x).
To release the app: set `version` in `app/package.json`, commit, then push a tag `app-v<version>`
(e.g. `git tag app-v1.1.0 && git push origin app-v1.1.0`). GitHub Actions (`.github/workflows/app.yml`) builds the
installer and portable .exe on Windows, creates the release "Desktop app <version>" and refreshes the `app-latest` release that installed apps check for updates.
The repository has to be public for updates to work.

The counting, stats page, overlay, Twitch and hotkeys are the plugin's own code in `../src`;
`src/deck.js` is the key logic both use, `src/host.js` says where data is saved.
The app adds only `app/src` (window, tray, on-screen keys, data file).

Unofficial fan project, not affiliated with Epic Games, Inc. The idea and the feature ideas are InnoXx1k's; the code, design and documentation were created by AI (Claude), and InnoXx1k tested everything and gave feedback.
