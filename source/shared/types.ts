import {
    SearchResult as CoreSearchResult,
    EntryFacade,
    VaultFormatID,
    VaultSourceID,
    VaultSourceStatus
} from "buttercup";

export interface AddVaultPayload {
    createNew: boolean;
    datasourceConfig: DatasourceConfig;
    masterPassword: string;
    fileNameOverride?: string;
}

export interface AppEnvironmentFlags {
    portable: boolean;
}

export enum AppStartMode {
    HiddenOnBoot = "hiddenOnBoot",
    HiddenAlways = "hiddenAlways",
    None = "none"
}

export interface Config {
    browserClients: Record<
        string,
        {
            publicKey: string;
        }
    >;
    /** safeStorage-encrypted (base64) master passwords for biometric unlock, by source ID */
    biometricPasswords: Record<string, string>;
    browserPrivateKey: string | null;
    browserPublicKey: string | null;
    fileHostKey: null | string;
    /** Format-C (iocane/3) vaults seen, by file ID: highest save counter + last KDF (rollback detection) */
    /** Vaults that use format C: refuse to open them as an older format */
    formatCPins: Record<string, { fileId: string; pinnedAt: number }>;
    formatCRecords: Record<
        string,
        {
            seq: number;
            kdf: { m: number; t: number; p: number };
            epoch?: string;
            retiredEpochs?: string[];
        }
    >;
    isMaximised: boolean;
    preferences: Preferences;
    selectedSource: null | string;
    windowHeight: number;
    windowWidth: number;
    windowX: null | number;
    windowY: null | number;
}

export interface DatasourceConfig {
    type: SourceType | null;
    [key: string]: string | null;
}

export interface Language {
    name: string;
    slug: string | null;
}

export enum LogLevel {
    Error = "error",
    Info = "info",
    Warning = "warning"
}

export interface Preferences {
    autoClearClipboard: false | number;
    fileHostEnabled: boolean;
    language: null | string;
    lockVaultsAfterTime: false | number;
    lockVaultsOnWindowClose: boolean;
    prereleaseUpdates: boolean;
    startMode: AppStartMode;
    startWithSession: boolean;
    uiTheme: ThemeSource;
}

export interface SearchResult {
    type: "entry";
    result: CoreSearchResult;
}

export enum SourceType {
    Dropbox = "dropbox",
    File = "file",
    GoogleDrive = "googledrive",
    WebDAV = "webdav"
}

export enum ThemeSource {
    System = "system",
    Dark = "dark",
    Light = "light"
}

export interface UpdatedEntryFacade extends EntryFacade {
    isNew?: boolean;
}

export interface UpdateProgressInfo {
    bytesPerSecond: number;
    percent: number;
    total: number;
    transferred: number;
}

export interface VaultSettingsLocal {
    biometricForcePasswordCount: string;
    biometricForcePasswordMaxInterval: string;
    biometricLastManualUnlock: number | null;
    biometricUnlockCount: number;
    localBackup: boolean;
    localBackupLocation: null | string;
}

export interface VaultSourceDescription {
    id: VaultSourceID;
    name: string;
    state: VaultSourceStatus;
    type: SourceType;
    order: number;
    format?: VaultFormatID;
}
