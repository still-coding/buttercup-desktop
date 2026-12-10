# ButtercuPQ Desktop

**A post-quantum hardened, actively maintained fork of the [Buttercup](https://github.com/buttercup/buttercup-desktop) password manager, for Linux and Windows.**

[![Latest release](https://img.shields.io/github/v/release/still-coding/buttercupq-desktop?label=latest)](https://github.com/still-coding/buttercupq-desktop/releases) [![Tests](https://github.com/still-coding/buttercupq-desktop/actions/workflows/test.yml/badge.svg)](https://github.com/still-coding/buttercupq-desktop/actions/workflows/test.yml) ![Licence: GPL-3.0](https://img.shields.io/badge/licence-GPL--3.0-blue)

<img width="1406" alt="Desktop app screenshot (the interface is the original Buttercup one)" src="https://github.com/buttercup/buttercup-desktop/assets/3869469/1320b163-3e5c-4423-a4fd-8de7ffad2a0e">²

Part of ButtercuPQ: this desktop app, the [Android app](https://github.com/still-coding/buttercupq-mobile), the [core library](https://github.com/still-coding/buttercupq-core) and [iocane](https://github.com/still-coding/iocane), its encryption library.

## In honour of Buttercup

ButtercuPQ exists because of [Buttercup](https://github.com/buttercup), the free and open-source password manager created by [Perry Mitchell](https://github.com/perry-mitchell) and [Sallar Kaboli](https://github.com/sallar) and built over many years with its contributors, translators and backers. The interface, the vault model and most of the code in this repository are their work. The original project [has ended](https://gist.github.com/perry-mitchell/43ebfcec4d874b77a704be1d4f2262e6) and its repositories are archived; the name ButtercuPQ is meant as a tribute, with PQ for post-quantum.

ButtercuPQ is an **independent fork**. It is not affiliated with or endorsed by the original Buttercup authors, Vault Garden or MadDev Oy. Please don't send them questions about it: open an issue [here](https://github.com/still-coding/buttercupq-desktop/issues) instead.

## What's different from Buttercup

**Hardened**

* **Vault format C** (optional, per vault): Argon2id key derivation, XChaCha20-Poly1305 encryption, and post-quantum key slots (X-Wing: X25519 + ML-KEM-768) for device and recovery keys. Key changes are signed and linked, so an old or forged copy of a vault is detected instead of opened. Upgrade a vault in *Vault settings → Format*.
* **Security audits**, with every finding fixed or documented; vault data and Dropbox tokens stay out of logs, URLs and errors, and credentials are cleared from memory when a vault locks.
* **Linux**: on Wayland (with `wl-clipboard` installed), copied passwords are marked as secret, so clipboard history managers that respect the KDE password hint leave them out (KDE Klipper, CopyQ, and others). Xfce Clipman does not, and on X11 they aren't marked yet: turn clipboard history off there.
* **Windows**: copied passwords are left out of clipboard history (Win+V) and cloud clipboard sync. If that ever fails, ButtercuPQ falls back to a plain copy; to be sure, turn clipboard history off in *Settings → System → Clipboard*. Vault windows are hidden from screenshots, screen sharing and Recall (configurable in *Preferences*).
* **Smaller attack surface**: no Google Drive, WebDAV, browser extension, site-icon requests or auto-updater. Dependencies are current, with no deprecated or known-vulnerable packages in the shipped app.

**Maintained**: current Electron and Node.js, regular dependency updates, CI on Linux and Windows, and release builds made in CI with signed provenance.

## Compatibility with Buttercup

* Opens your existing Buttercup vaults (`.bcup`, formats A and B) as they are, and keeps them in that format unless you upgrade them.
* **Format C is one way**: an upgraded vault opens only in ButtercuPQ (this desktop app and the [Android app](https://github.com/still-coding/buttercupq-mobile) 2.9.0-pq or later), not in the original Buttercup apps.
* Installing ButtercuPQ over Buttercup keeps your vault list and settings: the data folders deliberately keep the `Buttercup` names (see [Configuration](#configuration)).
* **Dropbox** uses ButtercuPQ's own Dropbox app. Vaults added before 2.31 use the old Buttercup connection: open each one and choose *Vault settings → Dropbox → Reconnect Dropbox* once.
* **Google Drive and WebDAV** vaults can't be opened any more: download the vault file, then add it again from Dropbox or a local file.

## Install

Download the latest [release](https://github.com/still-coding/buttercupq-desktop/releases):

* **Linux (x64)**: `ButtercuPQ-linux-x86_64.AppImage`. Make it executable and run it; [AppImageLauncher](https://github.com/TheAssassin/AppImageLauncher#readme) gives it a menu entry and icon.
* **Windows 10/11 (x64)**: `ButtercuPQ-win-x64-<version>-installer.exe`.

There are no automatic updates: install new versions the same way. The builds aren't code-signed yet, so **verify a download before installing it**. Each file carries a signed build-provenance attestation tying it to this repository's release workflow:

```
gh attestation verify ButtercuPQ-*-installer.exe --repo still-coding/buttercupq-desktop
gh attestation verify ButtercuPQ-*.AppImage --repo still-coding/buttercupq-desktop
```

At the very least, compare the file with `SHA256SUMS` in the release.

macOS is not built or tested. Known issue for anyone who used the original app's Touch ID unlock on macOS: its stored master passwords stay in the Keychain (service `pw.buttercup.desktop`, one entry per vault ID). Delete them with Keychain Access, or `security delete-generic-password -s pw.buttercup.desktop -a <vault id>`.

## About

ButtercuPQ is a free, open-source **password manager** built on Electron and TypeScript. It encrypts your passwords and other secrets at rest in vault files (`.bcup`), which can be stored on the **local filesystem** or in **Dropbox**.

### Why you need a password manager

Password management is a crucial tool when you have _any_ online presence. It's vital that all of your accounts online use strong and unique passwords so that they're much more difficult to break in to. Even if one of your accounts are breached, having unique passwords means that the likelihood of the attacker gaining further access to your accounts portfolio is greatly reduced.

Without a password manager, such as ButtercuPQ, it would be very tedious to manage different passwords for each service. If you remember your passwords it's a good sign that they're not strong enough. Ideally you should memorise a primary password for your vault, and not know any of the account-specific passwords off the top of your head.

### Precautions

ButtercuPQ securely encrypts your data in protected files, but this security is only as strong as the weakest component - and this is very often the primary password used to lock and unlock your vault. Follow these basic guidelines to ensure that your vault is safe even if exposed:

 * Choose a **unique** password that is not used elsewhere
 * Use a highly-varied set of different characters - such as alpha-numeric, symbols and spaces
 * Use a long password - the longer the better
 * Don't include words or names in the password
 * Never share your password with anyone

_It is very important to note that no one associated with ButtercuPQ (or the original Buttercup project) will ever request your personal vault or its primary password. Do not share it or any of its related details with anyone. Developers working on ButtercuPQ may request **example** vaults created via your system to try and reproduce issues, but please ensure to never use your real password or store actual credentials within such vaults._

## Configuration

The app's folders keep their original `Buttercup` names, so an existing Buttercup installation's vault list and settings carry over.

### Command-line arguments

| Argument      | Description |
|---------------|-------------|
| `--autostart` | Passed when the app is launched automatically by the OS. |
| `--hidden`    | Don't open the main window on launch. |

### Locations

| What | Linux | Windows |
|------|-------|---------|
| App config (`desktop.config.json`) and per-vault settings | `~/.config/Buttercup-nodejs` | `%APPDATA%\Buttercup-nodejs\Config` |
| Connected vaults (`vaults.json`, not vault contents) and upgrade backups | `~/.local/share/Buttercup-nodejs` | `%LOCALAPPDATA%\Buttercup-nodejs\Data` |
| Offline vault cache | `~/.cache/Buttercup-nodejs` | `%LOCALAPPDATA%\Buttercup-nodejs\Cache` |
| Logs (`buttercup-desktop.log`) | `~/.local/state/Buttercup-nodejs` | `%LOCALAPPDATA%\Buttercup-nodejs\Log` |

On Linux the `XDG_*_HOME` variables are respected.

### Moving the folders

There is no portable Windows build, but these environment variables move the app's folders, for example onto a USB drive:

| Variable | Description |
|----------|-------------|
| `BUTTERCUP_HOME_DIR`   | Base folder for config, data, cache, logs and temporary files. |
| `BUTTERCUP_CONFIG_DIR` | Optional, only with `BUTTERCUP_HOME_DIR`: a separate folder for settings. |
| `BUTTERCUP_TEMP_DIR`   | Optional, only with `BUTTERCUP_HOME_DIR`: a separate folder for temporary files. |

## Development

You need Node.js 22 and npm. Clone the repository, run `npm install`, then `npm run start:build` in one terminal and `npm run start:main` in another. `npm test` builds the app and runs the tests and format check.

Translations live in `source/shared/i18n/translations/` (British English, `en.json`, is the base). To add a language, copy `en.json` to the language code (e.g. `fi.json`) and add it to `index.ts` in that folder. Many translations come from the original Buttercup translators; strings added by this fork are English until someone translates them.

Issues and pull requests are welcome [here](https://github.com/still-coding/buttercupq-desktop/issues). Report security problems privately: see [SECURITY.md](SECURITY.md).

## Credits and licence

* **Buttercup** by Perry Mitchell, Sallar Kaboli and [all its contributors](https://github.com/buttercup/buttercup-desktop/graphs/contributors), published by Vault Garden / MadDev Oy. Thank you.
* **Brand and identity** of the original Buttercup, on which the ButtercuPQ icon is based: Mohammad Amiri ([@pixelvisualize](https://twitter.com/pixelvisualize)) and Arash Asghari ([@\_arashasghari](https://twitter.com/_arashasghari)).
* **ButtercuPQ** fork, post-quantum work and maintenance: [still-coding](https://github.com/still-coding).

Licensed under the [GNU GPL v3](LICENSE), like the original.

² Neither ButtercuPQ nor the original Buttercup project is affiliated with any of the companies shown in screenshots or preview images.
