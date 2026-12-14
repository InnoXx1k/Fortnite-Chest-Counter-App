# Changelog (desktop app)

The app is versioned separately from the Stream Deck plugin. The shared counting code comes from the plugin; its changes are listed in the [plugin changelog](https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin/blob/main/CHANGELOG.md).

## 1.7.6
- **Friends leaderboard is easier to read**: the eight sort buttons in one row are now four period tabs (Today, Week, Season, Total) plus a **Records** picker (best game, best day, tokens, level). A small header above the list says what it is sorted by.

## 1.7.5
- **Twitch moderator commands**: `!chest +N` / `!chest -N` (at most 5 at once), `!drop <treasure>` / `!undrop`, `!save`, `!spot <name>`, `!note <text>`, `!tip open` / `close` / `reset`. The streamer always may; moderators are on by default, VIPs off, plus a list of names (stats page → Twitch). The bot confirms each action in chat ("✔ Mod Pepa: +1 (today 34)"), the stats page keeps a log of the last 30 actions with an **Undo** button each, and `!modlock` (streamer only) turns moderator commands off and on.
- **Profile**: an avatar with your initials and colour (friends see it in the leaderboard too), a **showcase** of up to 3 records, click a record for a **chart of how it grew**, **My journey** (first chest, first game, milestones, first of each treasure) and **progress to the next achievements**.
- **Friends**: a **Season** leaderboard (chests since the current season started, for members on 1.7.5), the group's **hall of fame**, **Compare with me** in a friend's profile, and members not seen for 14 days are marked inactive; the owner can remove them in one go.
- **Notification center**: the 🔔 on the stats page lists the last 50 records, milestones, rare treasures, weekly winners, evening summaries and moderator actions.
- **Quiet hours** (Settings → Sounds): no sounds at that time, also in the OBS overlay, and Windows notifications stay silent.
- **Click-through mini window** (Settings → Mini window) and a **low-resource mode** while Fortnite runs (on by default: the main window drops animations and effects; the mini window is left as it is).
- **Hotkey check**: Settings → Hotkeys warns when +1 and −1 are the same key or a key Fortnite uses (like F or 1) without Ctrl / Alt.
- **Games saved by mistake**: History offers to select games with at most 2 chests that lasted under a minute, so you can merge or delete them.
- **Move to a new PC**: Settings → Data saves data, settings, hotkeys and your sounds in one `.ccmove` file and loads it on the new PC (no webhook or sign-ins inside).
- **Seasons from GitHub**: the season list is now `seasons.json` in this repository; the app downloads it once a day, so new seasons show without an update.
- **Challenges on stream**: the OBS overlay shows the race to 100, the group goal and your duel with `&chal=1` (no friends' names), and the Discord day summary adds last week's winner, the race, the goal and finished duels.
- **Full changelog** in Settings → About.
- The friends' data grew a little (avatar, season chests; see PRIVACY.md). **Publish the new Firebase rules before this version goes out.**

## 1.7.1
- **Player profile in the leaderboard** now looks like your own Profile tab: level and numbers on top, records, all treasures as tiles and badges. For friends still on 1.6 it shows how many treasures they have and says the rest comes with 1.7.

## 1.7.0
- **Data check at start**: if `data.json` is damaged (for example after a power cut in the middle of a save), the app restores the last good copy (or the newest daily backup) by itself, keeps the damaged file aside as `data.json.broken-…` and tells you what happened. Before, it silently fell back to the last copy or started empty.
- The running game was already saved on every chest, so it survives a crash or power cut. This is now covered by a test.
- **Records in History**: a game that broke a record back then gets a mark (🏆 game record, 🔥 day record, 📈 week record, 💰 treasure record, ⚡ fastest game), like the treasure chips.
- **Pick several games** in History (☑ Select): merge them into one game (chests, length, notes and treasures add up, for a game saved by mistake halfway), delete them, change their tag or move them to a season at once.
- **Undo**: after saving, deleting, merging or editing games in bulk, an Undo bar shows for 10 seconds. Saving a game by mistake (holding +1 too long) is one click to take back.
- **Overview your way**: ✎ Edit (Overview) moves cards by dragging the ⠿ handle and hides them with the eye; Reset puts it back.
- **Compact mode** (▤ Compact button, off by default): Overview cards in two columns, without the day summary.
- **Explanations**: hover a number's ⓘ to see what it means.
- **Evening session**: games played in one go (less than 30 min apart) are grouped, with chests, games, time and pace.
- **Insights**: short sentences like "longer games give more chests", shown only when there are enough games for it to be true.
- **Next milestone** now says roughly when you get there at your pace.
- **New season** banner for the first weeks of a season, with a jump to the season comparison. Season list updated up to Infinite S1 (5. 12. 2026).
- **Token calculator** inside the folded Treasure prediction card: how long to a token, Gizmo, vehicle or gold at your pace.
- **Profile** (new tab): level, chests, games, days played, records, every treasure with how many and when it first dropped, and the season comparison (moved here from History).
- **Wrapped for any period**: pick a week, a month, a season or a year (or your own dates). Fixed: your own date range showed the newest month instead.
- **Import games from CSV** (History → ⤓ Import CSV): adds games from our own CSV export or any sheet with a date and a chests column (`;` or `,`). The same games are never added twice, and Undo takes the import back. Data from the old Stream Deck plugin still comes in with Settings → Data → Load data from the Stream Deck plugin, or as a backup file.
- **End of play**: when you close Fortnite, the app saves the running game and shows how your evening went (chests, games, best game, treasures, time). Settings → General → Summary when you close Fortnite (on by default).
- **Drop spots** (optional): type where you landed under the game note in the left panel (earlier spots are offered), or later in History ⚙. Profile shows chests and treasures per game for each spot. Leave it empty and nothing changes.
- **Stream mode** (Settings → Friends leaderboard): the leaderboard shows "Player 2, Player 3…" instead of your friends' names and hides the group code, so you can show it on stream.
- **Challenges with friends**, counted by themselves from what the app already knows: first to 100 chests this week, Gizmo hunt (first Gizmo of the week), best game of the weekend and a group goal of 1 000 chests together.
- **Duels**: challenge a friend for today; whoever opens more chests that day wins. Either player can call it off.
- **Winner of the week**: last week's winner gets a crown in the leaderboard and everyone gets a Windows notification once.
- **Playing now**: a green dot shows who is playing right now, and a bar shows how many chests you have together tonight.
- **Friend's profile**: click a name in the leaderboard to see their numbers, treasures and badges. Your own badges are in your Profile.
- The friends' data grew for this (see PRIVACY.md). Members still on 1.6 keep working; they just take no part in the challenges. **The new Firebase rules must be published before this version goes out.**

## 1.6.5
- **New Settings page**: Settings now open as their own page in the main window, like Windows 11 Settings, with a search box and sections on the left (General, Hotkeys, Mini window, Look, Sounds, Tags, Friends leaderboard, Discord and stream, Data and backups, Updates, About). Toggle switches instead of checkboxes, themes picked by their preview. Open them with the **Settings** button in the left panel; the panel no longer has the long fold-out list.
- **Report a bug** (Settings → General or About): saves a file with the app version, Windows version, plain settings and the end of the log, then opens a GitHub issue or an e-mail. No games, webhook or sign-ins are in it (see PRIVACY.md).
- **What's new** window once after an update, in the app's own look.
- The update questions (new version available / downloaded) are now app-style windows instead of plain Windows dialogs.

## 1.6.4
- The Stream Deck plugin's **Game Tag** key (plugin 1.6.4) now switches the app's tag while the app runs. Before, it only showed an alert.
- The stats page opened in a browser (for example with the Stream Deck Stats key) shows the **Leaderboard** again, with a way back to the stats. The app's own window keeps its Leaderboard button.
- Works with the plugin's new **Remove Chest** key: its −1 counts in the app.

## 1.6.3
- The stats page sits in the middle of the window next to the left menu, instead of hugging the left edge on wide screens.

## 1.6.2
- Fix: the stats page opened from the Stream Deck plugin's Stats key or a browser now has the app's look and theme. Before, only the stats inside the app window got it.
- Fix: the stats page in the app no longer shows Leaderboard and Settings menu items. Clicking Leaderboard there opened the leaderboard in place of the stats with no way back, so you had to quit and restart the app. Open the leaderboard with the app's own Leaderboard button (its own window).
- New ⚙ button on every game in History: game settings with the game tag (moved here from the 🎁 treasures window) and the season. If a game landed in the wrong season, pick the right one and the season comparison counts it there.
- Fix: adding or removing chests with a hotkey now plays the add / remove sound, also when you never clicked into the stats page.
- The friends leaderboard links to the privacy policy. PRIVACY.md now has the GDPR details for the leaderboards (controller, legal basis, Google as processor, retention, your rights, complaints) and LEGAL.md has the disclaimer from Epic's Fan Content Policy.

## 1.6.1
- Under the hood: the app now uses the same shared code as the Stream Deck plugin 1.6.1 (looks, sounds, Discord, backups, tags and the friends leaderboard). Nothing changes in how the app looks or works.
- The friends leaderboard window now loads from the app's local stats server, like the stats page.

## 1.6.0
- **Friends leaderboard**: compare chests with your friends. Create a group and send them its code, or join with a code you got. The leaderboard shows today, this week, total, best game, best day, tokens and level, refreshes every minute and your own numbers are always current. Up to 5 groups; the group's creator can rename it and remove members. Open it from the left panel or the tray menu.
- Strictly opt-in: nothing is shared until you join a group, and then only your nickname and totals. No e-mail or password (anonymous account). Leaving a group deletes your numbers from it. Details in PRIVACY.md.

## 1.5.0
- **Works together with the Stream Deck plugin** (plugin 1.6 or newer). When both run, they share one set of data: the Stream Deck keys count straight into the app, the stats page and OBS overlay stay on `127.0.0.1:28999`, and hotkeys are read only once. When the app closes, the plugin carries on with the same data; what it counts alone reaches the app next time. If both changed meanwhile, the app asks which data to keep and saves the other as a backup (`update-backups`).
- **Shows up when Fortnite starts**: while the app runs in the tray, its window (and the mini window, if on) pops up when you launch Fortnite. It only looks at the Windows process list. On by default, switch it off in Settings.
- **Excel export**: Export & backup → Excel, with games, days and treasures on three sheets.
- **Setup guide** on the first start: language, hotkeys, tag, start with Windows, show with Fortnite, mini window. Can be opened again in Settings.
- **New token sound**: a victory bell fanfare, levelled to the same loudness as the other treasure sounds.

## 1.4.2
- **New treasure sounds** (also in the OBS overlay): a reward sound for the pickaxe / back bling, vehicle and gold outfit, a bonus sound for the gizmo, Jam Track and loading screen, and a victory fanfare for the token. Your own custom sounds still win over them. Sounds from Pixabay, see LEGAL.md.

## 1.4.1
- Cleaner menus: the tag picker and the key type picker no longer show emoji icons, which Windows drew as small odd symbols. The same goes for the tag chips in History, the tag in the stats header and the mini window, the Save game button and the note field.

## 1.4.0
- **New look** in the style of Windows 11: calm grey surfaces with a soft tint behind them (the "Mica" theme, now the default), one accent colour, cleaner type and spacing.
- Left panel: the current game is a big counter at the top (left click +1, right click −1, hold to save the game, as before), with today, total, timer and note under it. Treasures are a tidy list with their odds, how many you have and a thin progress bar. Left click logs a drop, right click takes it back.
- Stats: the tabs are a menu on the left with icons; cards, buttons and charts got the same calm style.
- All themes and accent colours are still there (Graphite, Black, Midnight blue, Light). If you had picked one yourself, it stays.
- Nothing changes in your data, hotkeys or settings.

## 1.3.1
- **Profiles are now tags.** Solo, Duo, Trio, Squad and your own tags no longer keep separate stats: everything counts together and each saved game just carries the tag you had picked. Pick the tag in the left panel or the tray menu; the mini window can show it too.
- History shows the tag at every game, with one chip per tag (games and chests). Click a chip to see only those games. Change a game's tag in its 🎁 window.
- On the first start, the data of all old profiles is merged into one. Every game keeps its old profile as its tag and nothing is lost. A copy of the old files is saved to `update-backups\before-tags-…` first, and the old profile files are only renamed, not deleted.

## 1.3.0
- **Mini window, your way**: pick what it shows (today, total, game timer, pace, profile, token prediction, best hour) and how see-through it is (Settings → Mini window). It is more transparent by default and resizes itself to fit.
- **Token prediction** (Treasures tab, folded card): for every treasure, how many chests it takes on average and about how many days that is at your usual pace.
- **Best hour** (History tab, folded card): a 24-hour chart of your chests, with the hour where you get the most chests per game.

## 1.2.3
- The update pop-up now shows right after start, as soon as a new version is found (before, the installed app first downloaded the update in the background and only then asked). "Update" downloads it and restarts into the new version; "Later" downloads it quietly and installs it when you close the app (if automatic updates are on).

## 1.2.2
- **Update pop-up**: when a newer version exists, the app asks on start. The installed app downloads it and restarts into the new version; the zip version opens the download page.
- Updates never touch your data: it lives in `%APPDATA%\Fortnite Chest Counter`, which the installer and uninstaller leave alone. On top of that every profile is backed up to `update-backups` right before an update installs (the last 10 are kept).
- The data is always saved when the app closes, even right after a click.
- Updates are checked even with automatic downloads off; then the app asks first.

## 1.2.1
- The Windows notification for a token drop now says **MAX WIN**.

## 1.2.0
- **Profiles**: Solo, Duo, Trio and Squad out of the box, plus your own (e.g. a second account). Each has its own chests, games and records; switch in the left panel or the tray menu. A game logged in the wrong profile can be moved to another one (History → 🎁 at the game).
- **Game notes**: a note for the game you're playing (left panel) or any saved game (🎁 window), shown in the history; search the history by note or date.
- **Season comparison** in History: chests, games, chests per game and per day for every season (built in up to C7 S4; add newer seasons yourself).
- **Game timer**: how long the current game runs and chests per minute, in the left panel and the mini window.
- **Looks**: Dark, Black (OLED), Midnight blue and Light themes, seven accent colours, and thin scrollbars that match.
- **Custom sounds**: replace any built-in sound (+1, −1, treasure, rare treasure, record, vehicle, gold outfit, token) with your own mp3 / wav / ogg file. Plays on the stats page and in the OBS overlay.
- **Day summary to Discord** in one click through your own Discord webhook.
- The left panel can be folded into a thin strip (⟨ / ⟩) with +, − and save game.

## 1.1.0
- First public release of the desktop app, with every feature of the Stream Deck plugin 1.5.1.1.
- Keys on screen (left click adds, right click removes, hold the chest key to save the game), with **−, + and Save game** buttons above them.
- Stats page inside the app window; still available at `http://127.0.0.1:28999/` and the OBS overlay at `/overlay`.
- Global hotkeys, tray icon with the current game's chest count, *Start with Windows*.
- Optional always-on-top mini window, compact mode and Windows notifications.
- Daily backups to a chosen folder (last 30 days kept).
- Moving data from a running Stream Deck plugin.
- Installer with automatic updates, plus a portable .exe.
