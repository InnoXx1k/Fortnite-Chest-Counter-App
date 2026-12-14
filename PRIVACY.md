# Privacy Policy

*Fortnite Chest Counter desktop app. Last updated: December 14, 2026 (friends' challenges, end of play).*

Short version: the app collects nothing. Your data stays on your computer, and nothing is sent to the developer or to anyone else. The only network connections are update checks on GitHub and the season list from GitHub, plus Twitch, Discord and friends' leaderboards if you turn them on yourself.

## What the app stores

The app stores the following on your computer, in `%APPDATA%\Fortnite Chest Counter\data.json`:

- your chest counts, games, days and records
- the treasures you logged and any odds you set
- your settings, such as language, sounds and keyboard hotkeys
- if you connect Twitch: your Twitch Client ID, channel name and sign-in token, and who may use moderator commands
- your profile look: the initials and colour of your avatar and the records you showcase
- in `app.json`: the last 50 entries of the notification center (records, milestones, rare treasures, winner of the week, evening summaries, moderator actions) and your quiet hours
- if you set up Discord: your Discord webhook URL (in `app.json` in the same folder)
- if you join a friends' group: your nickname, your groups' codes and names, and the random id of your anonymous leaderboard account with its sign-in token (encrypted by Windows, in `app.json`)

If you turn on daily backups, copies of this data (without your Twitch sign-in) are saved in the folder you choose. This data never leaves your computer, except as described under Twitch below. Uninstalling the app keeps your data, so you don't lose it on a reinstall; delete the folder above to remove it.

## The local server

The stats page and the OBS overlay are served by a small web server inside the app. It listens only on `127.0.0.1` (your own computer), so other devices on your network or the internet cannot reach it. It also rejects requests from other websites. The stats page and overlay load nothing from the internet.

## Twitch (optional)

Twitch is off until you connect it. When you connect:

- You create your own Twitch app and use your own Client ID. The developer has no access to it.
- The app talks directly to Twitch, with no server in between:
  - `id.twitch.tv` to sign in (Device Code flow) and to check the token
  - `irc-ws.chat.twitch.tv` to read and send chat messages in your channel
- It asks only for the `chat:read` and `chat:edit` permissions.
- Your token is stored only on your computer and is never included in backups or exports.
- It reads chat messages only to answer the app's commands (such as `!chests` and `!tip`). It does not save chat messages. Viewer names are kept in memory only for the current guessing game.
- Moderator commands (app 1.7.5, such as `!chest +1` or `!save`): to decide who may use them, the app reads the badges Twitch sends with each chat message (streamer, moderator, VIP). The log of moderator actions with its Undo buttons (name, time and what they did, last 30) is kept in memory only, and a short entry goes to the notification center on your computer.

Twitch's own privacy policy applies to your use of Twitch. You can disconnect in the app at any time, or remove access on Twitch under Settings → Connections.

## Discord (optional)

Discord is off until you paste your own Discord webhook URL in Settings. The app then sends a day summary (a picture of your stats and a short text; if you are in a friends' group, also its challenge results with your friends' nicknames: last week's winner, the race to 100, the group goal and finished duels) to that webhook **only when you click the button** to send it. Nothing is sent automatically, and nothing goes to the developer. Discord's own privacy policy applies to what you post there. Remove the webhook URL in Settings to turn it off.

## Bug reports (optional)

**Settings → General → Report a bug** saves a text file in the app's `logs` folder. It holds the app version, your Windows version, a list of plain settings (such as theme, language and which windows are on) and the last lines of the app's log. Your games, your Discord webhook URL, your Twitch sign-in and your leaderboard sign-in and group codes are not in it, and your Windows user folder is replaced with `~`. The app sends nothing by itself: it only shows you the file and opens GitHub or your e-mail app, and you decide whether to send it. You can open the file and read it first.

## Friends' leaderboards (optional)

Leaderboards are off until you create or join a group in *Friends leaderboard*. Only then does the app send anything, and only this:

- the **nickname** you type (it does not have to be your real name)
- these **totals**: chests overall, today and this week, number of saved games, most chests in one game and in one day, tokens, treasures logged, and your level
- the date of "today" and of the current week, so friends see today's number only on the same day
- since app 1.7, for the **challenges** (first to 100 chests, Gizmo hunt, best weekend game, group goal, duels, winner of the week): how many of each treasure you have logged; for this week and last week, your chests per day, your best game and best weekend game, the time your saved games reached 100 chests and the time each treasure first dropped; whether a game is running right now (its chest count) and tonight's chests; and the badges you have won
- **duels** you start: who challenged whom, and the day
- since app 1.7.5: the **initials and colour** of your avatar (if you set them), and the start day of the current season with your chests since then (for the season leaderboard)

Single games, game notes, drop spots, tags, hotkeys, Twitch or Discord details and anything else stay on your computer. In *Stream mode* (Settings), the leaderboard on your screen shows "Player 2, 3…" instead of your friends' nicknames and hides the group code; this changes only what your screen shows.

How it works:

- The data is stored in Google **Firebase** (Cloud Firestore, servers in the EU, `eur3`), in a project run by the developer on Firebase's free plan. The app connects to `identitytoolkit.googleapis.com`, `securetoken.googleapis.com` and `firestore.googleapis.com`.
- You get an **anonymous account**: a random id, no e-mail, no password, no name. Its sign-in token is kept in `app.json`, encrypted by Windows.
- A group can be opened only with its **8-character code**. Groups cannot be listed or searched. Only members of a group can see its leaderboard, and everyone can change only their own numbers. The group's creator can remove members.
- Your numbers are sent about 20 seconds after they change and are shown to the members of your groups. The developer can technically see the stored nicknames and numbers in the Firebase console, but does not use them for anything else.
- The Stream Deck plugin uses the same groups and shares the same data in the same way.
- Badges are counted on your computer from the group's numbers and then shared like your other numbers. Duels can be called off by either player or the group's creator; duels from before last week are deleted automatically by the players' apps.
- **Leave a group** to delete your numbers from it. *Turn sharing off* leaves all your groups and deletes your numbers from each of them. To delete the anonymous account too, email the address below.

Google's privacy terms for Firebase apply to the storage (<https://firebase.google.com/support/privacy>).

## Your rights under the GDPR (friends' leaderboards)

Everything except the friends' leaderboards stays on your computer, so the developer never receives it. For the leaderboards, this is the information required by the EU General Data Protection Regulation (GDPR):

- **Controller:** the developer, InnoXx1k, a private individual in the Czech Republic. Contact: **innoxgamescz@gmail.com**.
- **What and why:** your nickname, the totals and weekly challenge numbers listed above, your duels, the random id of your anonymous account and the groups you are in, used only to show the leaderboards of your groups. When the app or plugin connects, Google also sees your IP address, as with any internet connection.
- **Legal basis:** Art. 6(1)(b) GDPR: the data is needed to provide the leaderboard you chose to join. Nothing is shared until you join a group, and you don't have to: without it, you just can't use the leaderboards.
- **Who receives it:** the members of your groups (nickname and numbers), and Google as the developer's processor (Firebase, under Google's Data Processing and Security Terms for Firebase).
- **Outside the EU:** the leaderboard data is stored in the EU (`eur3`), but Google may process data in other countries, and Firebase Authentication runs in data centres in the USA. Google is certified under the EU-U.S. Data Privacy Framework.
- **How long:** your numbers stay in a group until you leave it, turn sharing off or the group's creator removes you. The anonymous account stays until you ask for it to be deleted. According to Google, Firebase Authentication keeps IP address logs for a few weeks.
- **Your rights:** you can ask for access to your data, correction, deletion, restriction, a copy (portability) or object to the processing. Email the address above and you get an answer within one month. You can change your nickname and delete your numbers yourself in the app.
- **Complaints:** you can complain to the Czech data protection authority, Úřad pro ochranu osobních údajů (<https://uoou.gov.cz>), or to the authority where you live.
- There is no automated decision-making or profiling.

## Keyboard hotkeys

Global hotkeys work while you play because the app asks Windows (`GetAsyncKeyState`) whether **the keys you chose** in Settings are held down. It checks only those keys, does not record or save any typing, and sends nothing anywhere. Hotkeys are off until you set them.

## Opening with Fortnite (optional)

If *Show the app when you start Fortnite* or *Summary when you close Fortnite* is on (Settings), the app checks every 10 seconds whether a program named `FortniteClient-Win64-Shipping.exe` is running, using the Windows `tasklist` command. That is the same list Task Manager shows. It only reads the program name: it never opens, reads or changes the game, its files or its memory, and sends nothing anywhere. When the game closes, the summary only uses your own saved games on this computer. Turn both off in Settings.

## Stream Deck plugin

When the Chest Counter Stream Deck plugin (1.6 or newer) runs too, the two talk to each other over the same local server (127.0.0.1 only): the plugin hands its data to the app and its key presses go to the app. Nothing leaves your computer.

## Season list (1.7.5)

Once a day the app downloads `seasons.json` from the app's public GitHub repository (`raw.githubusercontent.com`), so new Fortnite seasons show up without an update. It sends nothing about you; GitHub sees a normal download request (like for updates).

## Moving to a new PC (1.7.5)

Settings → Data → Save everything to a file writes one `.ccmove` file with your data, settings, hotkeys and own sounds, wherever you choose. It contains no Discord webhook, no Twitch sign-in and no friends' leaderboard sign-in. Keep it private like a backup.

## Updates

The installed app checks for updates on GitHub (`github.com/InnoXx1k/Fortnite-Chest-Counter-App`) and downloads new versions from there. This sends nothing about you or your data; GitHub sees only a normal download request. You can turn automatic updates off in Settings. The portable version does not check for updates.

## What the app does not do

- No analytics or telemetry
- No ads
- No accounts (the leaderboards use an anonymous account with no e-mail or name, only if you join a group)
- No crash reporting
- No third-party servers (other than GitHub for updates, and Twitch, Discord and Firebase for leaderboards if you turn them on)
- No selling or sharing of data

## Backups

Backups and CSV exports are files you save yourself. They contain your chest and treasure data, and never your Twitch sign-in.

## Children

Apart from the optional leaderboards, the app collects no personal data from anyone, including children. Leaderboards share only a nickname of your choice, totals and weekly challenge numbers, and only with people who have your group's code.

## Changes

If this policy changes, the new version will be published here with a new date.

## Contact

Questions? Email **innoxgamescz@gmail.com** or open an issue at <https://github.com/InnoXx1k/Fortnite-Chest-Counter-App/issues>.
