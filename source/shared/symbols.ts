import { AppStartMode, Preferences, ThemeSource, VaultSettingsLocal } from "./types";

export const COLOURS = {
    DARK_SECONDARY: "#31353D",
    BRAND_PRIMARY: "#00B7AC",
    GRAY_DARK: "#777",
    BLACK_25: "rgba(0,0,0,.25)",
    WHITE_50: "rgba(255,255,255,.50)"
};

export const APP_ID = "pw.buttercup.desktop";
export const ATTACHMENTS_MAX_SIZE = 20 * 1024 * 1024;
export const DEFAULT_LANGUAGE = "en";
/**
 * This build's own Dropbox app (scoped, full Dropbox, PKCE): the app key is
 * public. Sign-in redirects to a one-shot listener on the loopback interface;
 * Dropbox accepts plain http only for "localhost" and needs the exact URI.
 */
export const DROPBOX_APP_KEY = "kmempefq846k0u3";
export const DROPBOX_REDIRECT_PORT = 53789;
export const DROPBOX_REDIRECT_URI = `http://localhost:${DROPBOX_REDIRECT_PORT}/dropbox`;
export const ICON_UPLOAD = "upload";

// Safer defaults for new installs (audit 2026-12-08, finding 11). Existing
// installs keep the values they already have.
export const PREFERENCES_DEFAULT: Preferences = {
    autoClearClipboard: 30, // seconds
    language: null,
    lockVaultsAfterTime: 600, // seconds
    lockVaultsOnWindowClose: true,
    protectFromScreenCapture: true,
    startMode: AppStartMode.None,
    startWithSession: false,
    uiTheme: ThemeSource.System
};

export const VAULT_SETTINGS_DEFAULT: VaultSettingsLocal = {
    localBackup: false,
    localBackupLocation: null,
    biometricForcePasswordMaxInterval: "",
    biometricForcePasswordCount: "",
    biometricLastManualUnlock: +Infinity,
    biometricUnlockCount: 0
};

/** Days a vault's weaker-format backups are kept after it moved to format C */
export const FORMAT_C_WEAK_BACKUP_DAYS = 7;
