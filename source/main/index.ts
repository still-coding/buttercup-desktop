import path from "node:path";
import { app } from "electron";
import "./ipc";
import { initialise } from "./services/init";
import { openMainWindow } from "./services/windows";
import { getConfigValue } from "./services/config";
import { clearClipboardOnQuit } from "./services/autoClearClipboard";
import { shouldShowMainWindow, wasAutostarted } from "./services/arguments";
import { logErr, logInfo } from "./library/log";
import { LEGACY_PROTOCOL } from "./symbols";
import { AppStartMode } from "./types";

// The app is now named ButtercuPQ, which would move Electron's own storage
// (and the single-instance lock) to a new folder: keep using the old one.
// Our vaults and settings live in envPaths("Buttercup") and never moved.
// An explicit --user-data-dir still wins (tests, a second profile).
if (!app.commandLine.hasSwitch("user-data-dir")) {
    app.setPath("userData", path.join(app.getPath("appData"), "Buttercup"));
}

logInfo("Application starting");

// CI: the packaged app got this far (asar integrity passed): stop here
if (process.argv.includes("--smoke-test")) {
    app.whenReady().then(() => app.exit(0));
}

const lock = app.requestSingleInstanceLock();
if (!lock) {
    app.quit();
}

// app.on("window-all-closed", () => {
//   if (process.platform !== PLATFORM_MACOS) {
//       app.quit();
//   }
// });

app.on("window-all-closed", () => {
    // Subscribing prevents the default quit behaviour
});

// Clear a copied secret before exiting (security review 2026-12-11, finding 6)
let quitCleanupDone = false;
app.on("before-quit", (event) => {
    if (quitCleanupDone || !lock) return;
    quitCleanupDone = true;
    event.preventDefault();
    const giveUp = new Promise<void>((resolve) => setTimeout(resolve, 5000));
    Promise.race([clearClipboardOnQuit(), giveUp])
        .catch((err) => logErr("Failed clearing the clipboard on quit", err))
        .finally(() => app.quit());
});

app.on("activate", () => {
    openMainWindow();
});

app.on("second-instance", async () => {
    await openMainWindow();
});

// **
// ** Boot
// **

app.whenReady()
    .then(() => {
        logInfo("Application ready");
    })
    .then(() => initialise())
    .then(() => {
        // buttercup:// links only served the old Google sign-in (removed):
        // drop the registration earlier versions made
        if (app.isDefaultProtocolClient(LEGACY_PROTOCOL)) {
            logInfo(`Removing legacy protocol registration: ${LEGACY_PROTOCOL}`);
            app.removeAsDefaultProtocolClient(LEGACY_PROTOCOL);
        }
    })
    .then(async () => {
        const preferences = await getConfigValue("preferences");
        const autostarted = wasAutostarted();
        if (!shouldShowMainWindow() || preferences.startMode === AppStartMode.HiddenAlways) {
            logInfo("Not opening initial window: disabled by CL or preferences");
            return;
        } else if (autostarted && preferences.startMode === AppStartMode.HiddenOnBoot) {
            logInfo("Not opening initial window: disabled for autostart");
            return;
        }
        openMainWindow();
    })
    .catch((err) => {
        logErr(err);
        app.quit();
    });
