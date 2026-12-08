// Every IPC channel the vault window may use. The preload script exposes only
// these (audit 2026-12-08, finding 3): a script running in the page cannot
// reach other channels, Node or Electron.

/** Renderer -> main, with a reply (ipcRenderer.invoke / ipcMain.handle) */
export const INVOKE_CHANNELS = [
    "attachment-add",
    "attachment-delete",
    "attachment-download",
    "attachment-get-data",
    "check-source-biometrics",
    "convert-vault-format",
    "copied-into-clipboard",
    "dropbox-reconnect",
    "dropbox-sign-in",
    "dropbox-sign-in-cancel",
    "get-app-environment",
    "get-biometric-source-password",
    "get-current-update",
    "get-existing-vault-filename",
    "get-locale",
    "get-new-vault-filename",
    "get-ready-update",
    "get-selected-source",
    "get-vault-description",
    "get-vault-facade",
    "get-vault-settings",
    "install-update",
    "mute-current-update",
    "open-link",
    "register-biometric-unlock",
    "remote-connect",
    "remote-disconnect",
    "remote-list",
    "save-source",
    "save-vault-facade",
    "search-single-vault",
    "set-selected-source",
    "set-source-order",
    "set-sources-order",
    "set-vault-settings",
    "start-current-update",
    "toggle-auto-update",
    "trigger-user-presence",
    "unlock-source",
    "upgrade-vault-format-c",
    "write-clipboard"
] as const;

/** Renderer -> main, no reply (ipcRenderer.send / ipcMain.on) */
export const SEND_CHANNELS = [
    "add-vault-config",
    "get-preferences",
    "lock-source",
    "log",
    "remove-source",
    "update-vault-windows",
    "write-preferences"
] as const;

/** Main -> renderer (webContents.send / ipcRenderer.on, once) */
export const RECEIVE_CHANNELS = [
    "add-vault",
    "add-vault-config:reply",
    "get-preferences:reply",
    "lock-source:reply",
    "notify-error",
    "notify-success",
    "open-about",
    "open-biometric-registration",
    "open-preferences",
    "open-search",
    "open-source",
    "route",
    "set-busy",
    "source-updated",
    "unlock-vault",
    "unlock-vault-open",
    "update-available",
    "update-downloaded",
    "update-error",
    "update-progress",
    "vaults-list"
] as const;

export type InvokeChannel = (typeof INVOKE_CHANNELS)[number];
export type SendChannel = (typeof SEND_CHANNELS)[number];
export type ReceiveChannel = (typeof RECEIVE_CHANNELS)[number];
