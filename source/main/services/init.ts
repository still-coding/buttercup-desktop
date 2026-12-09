import { session } from "electron";
import { attachVaultManagerWatchers, loadVaultsFromDisk, onSourcesUpdated } from "./buttercup";
import { initialiseFormatC, installFastArgon2 } from "./formatC";
import { initialise as initialiseLogging } from "./log";
import { logErr, logInfo } from "../library/log";
import { applyCurrentTheme } from "./theme";
import { updateTrayIcon } from "../actions/tray";
import { updateAppMenu } from "../actions/appMenu";
import { getConfigValue, initialise as initialiseConfig } from "./config";
import {
    getConfigPath,
    getVaultSettingsPath,
    getVaultStoragePath,
    removeLegacyVaultCache
} from "./storage";
import { getOSLocale } from "./locale";
import { isPortable } from "../library/portability";
import { getLogPath } from "./log";
import { processLaunchConfiguration } from "./arguments";
import { supportsBiometricUnlock } from "./biometrics";
import { startAutoVaultLockTimer } from "./autoLock";
import { initialise as initialiseI18n, onLanguageChanged } from "../../shared/i18n/trans";
import { getLanguage } from "../../shared/library/i18n";
import { closeAndReopenMainWindow } from "./windows";
import { setStartWithSession } from "./launch";

export async function initialise() {
    processLaunchConfiguration();
    await initialiseLogging();
    logInfo("Application session started:", new Date());
    logInfo(`Logs location: ${getLogPath()}`);
    logInfo(`Config location: ${getConfigPath()}`);
    logInfo(`Vault config storage location: ${getVaultStoragePath()}`);
    logInfo(`Vault-specific settings path: ${getVaultSettingsPath("<ID>")}`);
    await initialiseConfig();
    await removeLegacyVaultCache();
    const preferences = await getConfigValue("preferences");
    const locale = await getOSLocale();
    logInfo(`System locale detected: ${locale}`);
    const language = getLanguage(preferences, locale);
    logInfo(`Starting with language: ${language}`);
    await initialiseI18n(language);
    initialiseFormatC();
    await installFastArgon2();
    attachVaultManagerWatchers();
    await loadVaultsFromDisk();
    session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
        details.requestHeaders["Origin"] = "https://desktop.buttercup.pw/v2";
        callback({ cancel: false, requestHeaders: details.requestHeaders });
    });
    await updateTrayIcon();
    await updateAppMenu();
    onSourcesUpdated(async () => {
        await updateAppMenu();
        await updateTrayIcon();
    });
    onLanguageChanged(async () => {
        await updateTrayIcon();
        await updateAppMenu();
        await closeAndReopenMainWindow();
    });
    await applyCurrentTheme();
    logInfo(`Portable mode: ${isPortable() ? "yes" : "no"}`);
    logInfo(`Biometrics: ${supportsBiometricUnlock() ? "yes" : "no"}`);
    logInfo(
        `Auto-lock: ${
            preferences.lockVaultsAfterTime ? preferences.lockVaultsAfterTime + "s" : "no"
        }`
    );
    startAutoVaultLockTimer();
    if (preferences.startWithSession) {
        // Refresh the login entry so it follows the current executable
        await setStartWithSession(true).catch((err) =>
            logErr("Failed refreshing start-with-session entry", err)
        );
    }
    logInfo("Initialisation completed");
}
