import { ipcRenderer } from "../library/ipc";
import { VaultFormatID, VaultSourceID } from "buttercup";
import { setBusy } from "../state/app";
import { showError, showSuccess, showWarning } from "../services/notifications";
import { t } from "../../shared/i18n/trans";
import { FORMAT_C_WEAK_BACKUP_DAYS } from "../../shared/symbols";
import { logErr, logInfo, logWarn } from "../library/log";

export async function convertVaultToFormat(
    sourceID: VaultSourceID,
    format: VaultFormatID
): Promise<void> {
    setBusy(true);
    try {
        const converted = await ipcRenderer.invoke("convert-vault-format", sourceID, format);
        if (!converted) {
            logWarn(`Unable to convert vault forrmat: ${sourceID} (${format})`);
            showWarning(t("notification.error.vault-format-upgrade-failed"));
            return;
        }
    } catch (err) {
        showError(
            `${t("notification.error.vault-format-upgrade-failed")}: ${
                err?.message ?? t("notification.error.unknown-error")
            }`
        );
        logErr("Failed converting vault format:", err);
        return;
    } finally {
        setBusy(false);
    }
    logInfo(`Converted vault format: ${sourceID} (${format})`);
}

export async function upgradeVaultToFormatC(
    sourceID: VaultSourceID,
    password: string,
    profile: "standard" | "mobile"
): Promise<boolean> {
    setBusy(true);
    try {
        const { backupPath } = await ipcRenderer.invoke(
            "upgrade-vault-format-c",
            sourceID,
            password,
            profile
        );
        logInfo(`Upgraded vault to format C: ${sourceID} (${profile}), backup: ${backupPath}`);
        showSuccess(
            t("format-c.upgrade-success", { backup: backupPath, days: FORMAT_C_WEAK_BACKUP_DAYS })
        );
        return true;
    } catch (err) {
        // ipcRenderer prefixes remote errors: keep only our message
        const message = String(err?.message ?? "").replace(
            /^Error invoking remote method '[^']+': (Error: )?/,
            ""
        );
        showError(
            `${t("notification.error.vault-format-upgrade-failed")}: ${message || t("notification.error.unknown-error")}`
        );
        logErr("Failed upgrading vault to format C:", err);
        return false;
    } finally {
        setBusy(false);
    }
}
