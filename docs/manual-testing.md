# ButtercuPQ manual test plan

For release drafts before publishing. Current: desktop **v2.32.2**, mobile **v2.10.0-pq**.
About 45–60 minutes. Report failures with the test number, a screenshot and the log:

- Linux: `~/.local/state/Buttercup-nodejs/buttercup-desktop.log`
- Windows: `%LOCALAPPDATA%\Buttercup-nodejs\Log\buttercup-desktop.log`
- Android: the error text on screen

Most important: **1.0, 1.2, 2.1, 2.4, 3.1, 3.5, 3.7**.

## 0. Preparation

1. Back up every `.bcup` you use (local copies, and downloads of Dropbox vaults).
2. Make a test vault `test.bcup` with a few entries, one with an OTP code. Use it for anything risky (Format C upgrade, password change).
3. Download the drafts from GitHub.
4. Verify the desktop files (expect "Verification succeeded"):
   ```
   gh attestation verify ButtercuPQ-*.AppImage --repo still-coding/buttercupq-desktop
   gh attestation verify ButtercuPQ-*-installer.exe --repo still-coding/buttercupq-desktop
   ```
5. Check the APK: `sha256sum buttercupq-v2.10.0-pq.apk` matches `SHA256SUMS`.
6. Add an OTP code to the test vault (desktop), for 1.8, 3.8 and 3.11. Use this
   public test secret, never a real account's:
   `otpauth://totp/ButtercuPQ:test?secret=JBSWY3DPEHPK3PXP&issuer=ButtercuPQ`
   1. Unlock `test.bcup`, select an entry (or create one), click **Edit**.
   2. Click **Add Custom Field**. Name it `OTP`, paste the `otpauth://` line above as the value.
   3. Open the field's menu (the button next to the field) → **Change Type:** → **OTP**.
   4. Click **Save**. The entry now shows a 6-digit code with a countdown.
   5. Check the code is right: `oathtool --totp -b JBSWY3DPEHPK3PXP` (package `oath-toolkit`)
      shows the same 6 digits, or add the same secret to any authenticator app.

   For a real account later: in the site's 2FA setup choose "can't scan the QR code"
   / "enter key manually", and put the shown key in an `otpauth://totp/<site>:<you>?secret=<KEY>&issuer=<site>`
   line the same way.

## 1. Desktop, Linux (AppImage)

| # | Do | Expect |
|---|----|--------|
| 1.0 | Start the app (regression from 2.32.0) | Opens on your first vault, not "A Fresh Start". *Vaults → Unlock → vault* and the tray's unlock both show that vault and a dialog **with a password field** |
| 1.1 | Look at title, menu, About | Says **ButtercuPQ**; About credits Buttercup and shows core 9.0.1 |
| 1.2 | Vault list and preferences | All vaults and settings (theme, language, auto-lock) as before |
| 1.3 | Tray | New lattice-lock icon; menu works (open, lock all, quit) |
| 1.4 | Turn on start-with-login, restart the app | `~/.config/autostart/buttercup.desktop` has `Name=ButtercuPQ` and `Exec` pointing at the current AppImage |
| 1.5 | Log out and in | App starts (hidden if set) |
| 1.6 | Unlock a local and a Dropbox vault, edit, save, lock | Saves without errors; change is there after reopening |
| 1.7 | Copy a password, wait for auto-clear | Clipboard is cleared (Klipper may then put your previous entry back: fine) |
| 1.7a | Copy a password, open the clipboard history (Klipper: Meta+V, or the tray clipboard icon) | The password is **not** in the history (Wayland; needs `wl-clipboard`). On X11 it still is: turn history off there |
| 1.8 | Entry with the OTP code from 0.6 | Code and countdown refresh and match `oathtool`; copying works and the code is not in clipboard history |
| 1.9 | Test vault: Vault settings → Format → Upgrade | Text says Format C opens only in ButtercuPQ (2.9.0-pq or later) and Standard "also opens on phones"; upgrade works, backup path shown |
| 1.10 | Add vault | Only local file and Dropbox (no Google Drive, no WebDAV) |
| 1.11 | Add a Dropbox vault with a new sign-in | Browser page says "return to ButtercuPQ"; vault opens |

## 2. Desktop, Windows (installer)

| # | Do | Expect |
|---|----|--------|
| 2.1 | Install over the old Buttercup (SmartScreen: More info → Run anyway; unsigned) | **Upgrades in place**: Apps & features shows one entry, ButtercuPQ 2.32.1 |
| 2.2 | Start Menu / desktop shortcut | Named ButtercuPQ, new icon; old shortcut gone |
| 2.3 | Vault list and settings | As before |
| 2.4 | Copy a password (button and Ctrl+C), press **Win+V** | Password **not** in clipboard history; pasting still works |
| 2.5 | Screenshot (Win+Shift+S) of the vault window | Window is black/empty |
| 2.6 | Start-with-login on, reboot | App starts; Task Manager → Startup lists ButtercuPQ |
| 2.7 | Tray | New white lock icon |
| 2.8 | Repeat 1.0 | Same result as on Linux |

## 3. Android

| # | Do | Expect |
|---|----|--------|
| 3.1 | Install the APK over "Buttercup PQ" | **Updates** it (no second app); the original Buttercup app, if installed, stays separate |
| 3.2 | Launcher | Named ButtercuPQ, new icon (square and round launchers) |
| 3.3 | Open the app | Vaults listed, biometric unlock works, top bar says ButtercuPQ |
| 3.4 | About | Credits Buttercup; "ButtercuPQ on GitHub" opens the fork |
| 3.5 | Unlock a Dropbox vault, edit, save | Works (first device test of the token-in-header change) |
| 3.6 | Open the Format C test vault from 1.9 | Opens (Standard: slower, but works) |
| 3.7 | Vault settings → autofill → "Set as autofill service" | Opens autofill settings for **ButtercuPQ** (fixed in 2.10.0-pq) |
| 3.8 | Autofill a login in a browser or app | Shows "Continue with ButtercuPQ" and fills it |
| 3.9 | Copy a password | No preview in the clipboard popup (Android 13+); paste works |
| 3.10 | App switcher, screenshot inside a vault | Preview blank; screenshot blocked |
| 3.11 | Codes screen | OTP codes show and refresh |
| 3.12 | Walk all screens (home, vault, entry, edit, settings, about, back) | No crashes or broken navigation (first device run on navigation 7) |

## 4. Across devices

| # | Do | Expect |
|---|----|--------|
| 4.1 | Edit the Dropbox test vault on desktop, open on phone; then the reverse | Changes appear both ways; no "older vault version" warning |
| 4.2 | Change the test vault's password on desktop, open it on the phone | Phone asks for the new password. Autofill keeps the old one until you unlock on the phone once (known limitation) |

## Results

| Area | Pass / fail | Notes |
|------|-------------|-------|
| Linux | | |
| Windows | | |
| Android | | |
| Across devices | | |
