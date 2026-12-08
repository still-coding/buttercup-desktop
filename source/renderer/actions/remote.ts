import { ipcRenderer } from "../library/ipc";
import { SourceType } from "../types";

export interface DropboxSignIn {
    token: string;
    refreshToken: string;
    appKey: string;
}

/** Remote directory listing, as FileChooser expects from a file interface */
export interface RemoteFileBrowser {
    id: string;
    getDirectoryContents(pathIdentifier?: any): Promise<Array<any>>;
}

/** Sign in to Dropbox in the system browser (main process, PKCE) */
export async function signInToDropbox(): Promise<DropboxSignIn | null> {
    return ipcRenderer.invoke("dropbox-sign-in");
}

/** Resolves false if the sign-in was cancelled */
export async function reconnectDropboxVault(sourceID: string): Promise<boolean> {
    return ipcRenderer.invoke("dropbox-reconnect", sourceID);
}

export async function cancelDropboxSignIn(): Promise<void> {
    await ipcRenderer.invoke("dropbox-sign-in-cancel");
}

/**
 * Connect for browsing (WebDAV is tested on connect). Requests run in the
 * main process; this window only gets a handle.
 */
export async function connectRemote(
    type: SourceType,
    settings: { endpoint?: string; username?: string; password?: string; token?: string }
): Promise<RemoteFileBrowser> {
    const id: string = await ipcRenderer.invoke("remote-connect", type, settings);
    return {
        id,
        getDirectoryContents: (pathIdentifier?: any) =>
            ipcRenderer.invoke("remote-list", id, pathIdentifier ?? null)
    };
}

export async function disconnectRemote(browser: RemoteFileBrowser | null): Promise<void> {
    if (browser) await ipcRenderer.invoke("remote-disconnect", browser.id);
}
