import { app } from "electron";
import "./ipc";
import { initialise } from "./services/init";
import { openMainWindow } from "./services/windows";
import { getConfigValue } from "./services/config";
import { shouldShowMainWindow, wasAutostarted } from "./services/arguments";
import { logErr, logInfo } from "./library/log";
import { LEGACY_PROTOCOL } from "./symbols";
import { AppStartMode } from "./types";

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
