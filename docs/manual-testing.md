# ButtercuPQ manual test plan

For release drafts before publishing. Current: desktop **v2.32.3**, mobile **v2.10.0-pq**; next mobile: **React Native 0.89 build** from
mobile `master` (to be tagged v2.11.0-pq after this test).
About 45–60 minutes. Report failures with the test number, a screenshot and the log:

- Linux: `~/.local/state/Buttercup-nodejs/buttercup-desktop.log`
- Windows: `%LOCALAPPDATA%\Buttercup-nodejs\Log\buttercup-desktop.log`
- Android: the error text on screen

Most important: **1.0, 1.2, 2.1, 2.4, 3.1, 3.5, 3.7, 3.13, 3.15, 3.17**.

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
   For the React Native 0.89 build before it is tagged, take the APK of the latest
   green `master` run (`gh run list -R still-coding/buttercupq-mobile -b master`,
   then `gh run download <id> -R still-coding/buttercupq-mobile -n buttercupq-apk`).
   CI prints its signer: SHA-256 `5d2e09fe…e8f3`, as for the releases.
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
| 1.12 | Linux, auto clear on (Settings): copy a password, quit ButtercuPQ at once (tray → Quit) | After quitting, pasting gives nothing: the password does not outlive the app |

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

### 3a. React Native 0.89 build (first device run)

Mobile moved from React Native 0.72 to 0.89: New Architecture, React 19, Android 15+
edge-to-edge, BouncyCastle 1.87 from Maven (SpongyCastle removed), new versions of every
native library. Run 3.1–3.12 with this build too, then:

| # | Do | Expect |
|---|----|--------|
| 3.13 | Install over the current Buttercup PQ, open the app | Same vaults, settings and biometric unlock as before (nothing to re-add) |
| 3.14 | Unlock a Format B vault with the password, edit an entry, save, lock, unlock again | Works; the change is kept (crypto now on BouncyCastle 1.87) |
| 3.15 | Status bar and navigation bar on every screen, light and dark theme | Nothing under the bars: top bar below the status bar, bottom tabs above the navigation bar (gesture and 3-button navigation if you can switch) |
| 3.16 | Type in: add vault, edit entry, password prompt, search, password generator | The field you type in stays visible above the keyboard |
| 3.17 | Autofill (3.8) with the app **closed**, then with a vault **unlocked** in the app, then after the app sat in the background | Fills each time; returns to the site/app after choosing. Note whether it asks to unlock when the app already has the vault unlocked (autofill now runs inside the app's single React instance) |
| 3.18 | Open and close prompts, menus, the password generator; swipe back | Animations and gestures smooth, no freezes (Reanimated 4, gesture-handler 2.33) |
| 3.19 | Turn the phone sideways on a vault and an entry | Content not cut off by the camera cutout |
| 3.20 | Add a new local vault (file) and a new Dropbox vault | Both work (file access moved to @dr.pogodin/react-native-fs) |
| 3.21 | Autofill a login page in Chrome or Firefox | The logins screen says "<browser> (package) asks for <site>" and lists that site's logins |
| 3.22 | Autofill a login in a non-browser app | It says the app (with its package name) asks, matches no site, and you search for the login; filling works |
| 3.23 | Autofill, then leave the phone until the app's auto-lock time passes; open ButtercuPQ | The vault is locked: using autofill in between doesn't keep it unlocked |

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
