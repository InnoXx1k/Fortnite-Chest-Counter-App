# Contributing and maintenance

- Repository: https://github.com/InnoXx1k/Fortnite-Chest-Counter-App
- Stream Deck plugin (separate repository): https://github.com/InnoXx1k/Fortnite-Chest-Counter-Stream-Deck-Plugin
- Maintainer (GitHub): InnoXx1k
- Bug reports and ideas: https://github.com/InnoXx1k/Fortnite-Chest-Counter-App/issues
- Support email: innoxgamescz@gmail.com

## Releasing an app update

The app has its own versions (from 1.1.0), separate from the Stream Deck plugin (1.5.x).

1. Set `version` in `app/package.json` and add the changes to the top of `CHANGELOG.md` (in English).
2. Commit and push.
3. Push a tag `app-v<version>`, for example `git tag app-v1.1.1 && git push origin app-v1.1.1`.

GitHub Actions (`.github/workflows/app.yml`) then builds the installer and the portable .exe on Windows, creates the release "Desktop app <version>" and refreshes the `app-latest` release, which installed apps check for updates. The repository must stay public, or updates stop working.

### Code signing (SignPath)

When the repository variable `SIGNPATH_ENABLED` is `true`, the release workflow signs the app through SignPath Foundation (see [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md)). Each release then sends **two signing requests** (first the app .exe, then the installer and portable). Approve both in SignPath within an hour, or the build fails (just run it again). Set `SIGNPATH_ENABLED` to `false` to release unsigned. The SignPath artifact configurations are in `.signpath/`; after changing one there, paste it into SignPath too.

Fixes to the shared code in `src/` should also go to the plugin repository.

Use the GitHub username `InnoXx1k` everywhere (LICENSE, README, links) and the support email innoxgamescz@gmail.com. Never commit a Twitch Client ID, token or other secret: each streamer creates their own Client ID.
