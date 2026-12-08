import { AppStartMode, Preferences, ThemeSource, VaultSettingsLocal } from "./types";

export const COLOURS = {
    DARK_PRIMARY: "#292C33",
    DARK_SECONDARY: "#31353D",
    BRAND_PRIMARY: "#00B7AC",
    BRAND_PRIMARY_DARKER: "#179E94",
    GRAY_LIGHT: "#F5F7FA",
    GRAY_LIGHT_DARKER: "#E4E9F2",
    GRAY_DARK: "#777",
    GRAY: "#E4E9F2",
    RED: "#EB5767",
    RED_DARKER: "#E84054",
    BLACK_5: "rgba(0,0,0,.05)",
    BLACK_10: "rgba(0,0,0,.10)",
    BLACK_20: "rgba(0,0,0,.20)",
    BLACK_25: "rgba(0,0,0,.25)",
    BLACK_35: "rgba(0,0,0,.35)",
    WHITE_50: "rgba(255,255,255,.50)",
    LEVEL_4: "#5CAB7D",
    LEVEL_3: "#8FBC94",
    LEVEL_2: "#FFBC42",
    LEVEL_1: "#E71D36",
    LEVEL_0: "#E71D36"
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
    prereleaseUpdates: false,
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
