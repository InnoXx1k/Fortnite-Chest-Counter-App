# Privacy Policy

*Fortnite Chest Counter desktop app. Last updated: December 12, 2026.*

Short version: the app collects nothing. Your data stays on your computer, and nothing is sent to the developer or to anyone else. The only network connections are update checks on GitHub and Twitch, if you connect it yourself.

## What the app stores

The app stores the following on your computer, in `%APPDATA%\Fortnite Chest Counter\data.json`:

- your chest counts, games, days and records
- the treasures you logged and any odds you set
- your settings, such as language, sounds and keyboard hotkeys
- if you connect Twitch: your Twitch Client ID, channel name and sign-in token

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

## Updates

The installed app checks for updates on GitHub (`github.com/InnoXx1k/Fortnite-Chest-Counter-App`) and downloads new versions from there. This sends nothing about you or your data; GitHub sees only a normal download request. You can turn automatic updates off in Settings. The portable version does not check for updates.

## What the app does not do

- No analytics or telemetry
- No ads
- No accounts
- No crash reporting
- No third-party servers (other than GitHub for updates and Twitch if you connect it)
- No selling or sharing of data

## Backups

Backups and CSV exports are files you save yourself. They contain your chest and treasure data, and never your Twitch sign-in.

## Children

The app collects no personal data from anyone, including children.

## Changes

If this policy changes, the new version will be published here with a new date.

## Contact

Questions? Email **innoxgamescz@gmail.com** or open an issue at <https://github.com/InnoXx1k/Fortnite-Chest-Counter-App/issues>.
