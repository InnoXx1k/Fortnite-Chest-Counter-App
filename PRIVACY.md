# Privacy Policy

*Fortnite Chest Counter desktop app. Last updated: December 12, 2026 (added Discord, hotkeys, opening with Fortnite and the Stream Deck plugin link).*

Short version: the app collects nothing. Your data stays on your computer, and nothing is sent to the developer or to anyone else. The only network connections are update checks on GitHub, plus Twitch and Discord if you set them up yourself.

## What the app stores

The app stores the following on your computer, in `%APPDATA%\Fortnite Chest Counter\data.json`:

- your chest counts, games, days and records
- the treasures you logged and any odds you set
- your settings, such as language, sounds and keyboard hotkeys
- if you connect Twitch: your Twitch Client ID, channel name and sign-in token
- if you set up Discord: your Discord webhook URL (in `app.json` in the same folder)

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

Twitch's own privacy policy applies to your use of Twitch. You can disconnect in the app at any time, or remove access on Twitch under Settings → Connections.

## Discord (optional)

Discord is off until you paste your own Discord webhook URL in Settings. The app then sends a day summary (a picture of your stats and a short text) to that webhook **only when you click the button** to send it. Nothing is sent automatically, and nothing goes to the developer. Discord's own privacy policy applies to what you post there. Remove the webhook URL in Settings to turn it off.

## Keyboard hotkeys

Global hotkeys work while you play because the app asks Windows (`GetAsyncKeyState`) whether **the keys you chose** in Settings are held down. It checks only those keys, does not record or save any typing, and sends nothing anywhere. Hotkeys are off until you set them.

## Opening with Fortnite (optional)

If *Show the app when you start Fortnite* is on (Settings), the app checks every 10 seconds whether a program named `FortniteClient-Win64-Shipping.exe` is running, using the Windows `tasklist` command. That is the same list Task Manager shows. It only reads the program name: it never opens, reads or changes the game, its files or its memory, and sends nothing anywhere. Turn it off in Settings.

## Stream Deck plugin

When the Chest Counter Stream Deck plugin (1.6 or newer) runs too, the two talk to each other over the same local server (127.0.0.1 only): the plugin hands its data to the app and its key presses go to the app. Nothing leaves your computer.

## Updates

The installed app checks for updates on GitHub (`github.com/InnoXx1k/Fortnite-Chest-Counter-App`) and downloads new versions from there. This sends nothing about you or your data; GitHub sees only a normal download request. You can turn automatic updates off in Settings. The portable version does not check for updates.

## What the app does not do

- No analytics or telemetry
- No ads
- No accounts
- No crash reporting
- No third-party servers (other than GitHub for updates, and Twitch and Discord if you set them up)
- No selling or sharing of data

## Backups

Backups and CSV exports are files you save yourself. They contain your chest and treasure data, and never your Twitch sign-in.

## Children

The app collects no personal data from anyone, including children.

## Changes

If this policy changes, the new version will be published here with a new date.

## Contact

Questions? Email **innoxgamescz@gmail.com** or open an issue at <https://github.com/InnoXx1k/Fortnite-Chest-Counter-App/issues>.
