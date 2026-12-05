import { safeStorage, systemPreferences } from "electron";
import { VaultSourceID } from "buttercup";
import { Layerr } from "layerr";
import { getSourceDescription, testSourceMasterPassword } from "./buttercup";
import { getConfigValue, setConfigValue } from "./config";
import { APP_ID } from "../../shared/symbols";
import { updateAppMenu } from "../actions/appMenu";
import { logInfo, logWarn } from "../library/log";
import { t } from "../../shared/i18n/trans";
import { isOSX } from "../../shared/library/platform";

export async function disableSourceBiometricUnlock(sourceID: VaultSourceID): Promise<void> {
    logInfo(`Removing stored source password (${sourceID}) for app: ${APP_ID}`);
    const deleted = await deletePassword(sourceID);
    if (!deleted) {
        logWarn(
            `System reported that it did not successfully delete biometric registration for source: ${sourceID}`
        );
    }
    await updateAppMenu();
}

export async function enableSourceBiometricUnlock(
    sourceID: VaultSourceID,
    password: string
): Promise<void> {
    const passwordMatches = await testSourceMasterPassword(sourceID, password);
    if (!passwordMatches) {
        throw new Layerr(
            {
                info: {
                    i18n: "error.biometric-invalid-password"
                }
            },
            `Failed storing source biometric details: Invalid password provided for source: ${sourceID}`
        );
    }
    await storePassword(sourceID, password);
    await updateAppMenu();
}

export async function getSourcePasswordViaBiometrics(sourceID: VaultSourceID): Promise<string> {
    const { name } = getSourceDescription(sourceID);
    try {
        await systemPreferences.promptTouchID(t("biometrics.prompt.unlock-vault", { name }));
        return getPassword(sourceID);
    } catch (err) {
        if (/Canceled by user/i.test(err.message)) {
            logInfo(`Touch unlock cancelled by user for source: ${sourceID}`);
            return null;
        }
        logWarn("Touch ID failed", err);
        throw new Layerr(
            {
                cause: err,
                info: {
                    i18n: "error.biometric-unlock-failed"
                }
            },
            `Validating biometric details failed for unlocking source: ${sourceID}`
        );
    }
}

export async function sourceEnabledForBiometricUnlock(sourceID: VaultSourceID): Promise<boolean> {
    try {
        const passwords = await getConfigValue("biometricPasswords");
        return !!passwords?.[sourceID];
    } catch (e) {
        logWarn("Reading biometric registration failed", e);
    }
    return false;
}

export async function supportsBiometricUnlock(): Promise<boolean> {
    if (!isOSX()) return false;
    return systemPreferences.canPromptTouchID();
}

async function storePassword(sourceID: VaultSourceID, password: string): Promise<void> {
    const { name } = getSourceDescription(sourceID);
    try {
        await systemPreferences.promptTouchID(t("biometrics.prompt.store", { name }));
    } catch (err) {
        logWarn("Touch ID failed", err);
        throw new Layerr(
            {
                cause: err,
                info: {
                    i18n: "error.biometric-store-failed"
                }
            },
            `Storing biometric details failed for source: ${sourceID}`
        );
    }
    logInfo(`Storing encrypted source password (${sourceID}) for app: ${APP_ID}`);
    await setPassword(sourceID, password);
}

// Passwords are encrypted with Electron safeStorage (OS keychain-backed key:
// macOS Keychain / Windows DPAPI / libsecret or kwallet) and only the
// ciphertext is persisted in the app config.

async function deletePassword(sourceID: VaultSourceID): Promise<boolean> {
    const passwords = { ...((await getConfigValue("biometricPasswords")) ?? {}) };
    if (!passwords[sourceID]) return false;
    delete passwords[sourceID];
    await setConfigValue("biometricPasswords", passwords);
    return true;
}

async function getPassword(sourceID: VaultSourceID): Promise<string | null> {
    const passwords = (await getConfigValue("biometricPasswords")) ?? {};
    const encrypted = passwords[sourceID];
    if (!encrypted) return null;
    return safeStorage.decryptString(Buffer.from(encrypted, "base64"));
}

async function setPassword(sourceID: VaultSourceID, password: string): Promise<void> {
    if (!safeStorage.isEncryptionAvailable()) {
        throw new Layerr(
            {
                info: {
                    i18n: "error.biometric-store-failed"
                }
            },
            "Secure storage encryption is not available on this system"
        );
    }
    const passwords = { ...((await getConfigValue("biometricPasswords")) ?? {}) };
    passwords[sourceID] = safeStorage.encryptString(password).toString("base64");
    await setConfigValue("biometricPasswords", passwords);
}
