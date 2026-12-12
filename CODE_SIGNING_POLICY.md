# Code signing policy

*Fortnite Chest Counter (desktop app for Windows)*

Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

> **Status:** the project has applied to the SignPath Foundation open-source program. Until the application is approved and signing is turned on, Windows releases stay unsigned, and no release is described as signed before it really is.

## What is signed

Only files built by this project from the source code in this repository:

- `Fortnite Chest Counter.exe` (the app itself, inside the installer and the portable version)
- `FortniteChestCounter-Setup-<version>.exe` (the installer)
- `FortniteChestCounter-<version>-portable.exe` (the portable version)

Third-party files that ship with the app, such as the Electron and Chromium libraries and the [koffi](https://koffi.dev) library, are not signed by this project. They keep their own upstream signatures or stay unsigned.

## How releases are built and signed

- Source code: <https://github.com/InnoXx1k/Fortnite-Chest-Counter-App>
- Releases: <https://github.com/InnoXx1k/Fortnite-Chest-Counter-App/releases>
- Every release is built from a tag `app-v<version>` on GitHub-hosted runners by the public workflow [`.github/workflows/app.yml`](.github/workflows/app.yml). Nothing is built or signed on a personal computer.
- The workflow sends the unsigned files to SignPath.io, which checks that they come from this repository's build, and signs them.
- Every signing request is approved by hand by an approver (see below) before anything is signed.
- The SignPath artifact configurations used for signing are kept in [`.signpath/`](.signpath/).

## Team roles

The project has one maintainer, who holds all roles:

| Role | Members |
|---|---|
| Committers and reviewers | [InnoXx1k](https://github.com/InnoXx1k) |
| Approvers | [InnoXx1k](https://github.com/InnoXx1k) |

- **Committers** may change the source code directly.
- **Reviewers** review every change from anyone else (pull requests) before it is merged.
- **Approvers** approve every signing request.

All team members use multi-factor authentication for both GitHub and SignPath.

## Privacy

The app collects no data and has no analytics or telemetry. It connects to other systems only for the update check on GitHub (which can be turned off) and for the features you turn on yourself (Twitch, a Discord webhook). Full details: [Privacy policy](PRIVACY.md).

## Reporting a problem

If you think a signed file was not built from this repository, or you find a security problem, please follow [SECURITY.md](SECURITY.md) or email **innoxgamescz@gmail.com**. If a release, the build workflow or a maintainer account is ever compromised, signing stops, SignPath Foundation is told, and the affected signatures are revoked if needed.
