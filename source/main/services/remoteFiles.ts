import { randomBytes } from "crypto";
import { DropboxInterface, FileSystemInterface } from "@buttercup/file-interface";
import { DropboxClient } from "@buttercup/dropbox-client";
import { SourceType } from "../types";

// Remote file browsing for the add-vault dialog runs here, in the main
// process: the sandboxed renderer has no network access of its own
// (audit 2026-12-08, finding 3). The renderer holds only an opaque id.

export interface RemoteConnectionSettings {
    token?: string;
}

const MAX_CONNECTIONS = 4;
const __connections = new Map<string, FileSystemInterface>();

export async function connectRemote(
    type: SourceType,
    settings: RemoteConnectionSettings
): Promise<string> {
    let fsInterface: FileSystemInterface;
    if (type === SourceType.Dropbox) {
        if (!settings?.token) throw new Error("Missing Dropbox token");
        fsInterface = new DropboxInterface({ dropboxClient: new DropboxClient(settings.token) });
    } else {
        throw new Error(`Unsupported remote type: ${type}`);
    }
    // Only the dialog's current connection matters: drop the oldest
    while (__connections.size >= MAX_CONNECTIONS) {
        __connections.delete(__connections.keys().next().value);
    }
    const id = randomBytes(16).toString("hex");
    __connections.set(id, fsInterface);
    return id;
}

export async function listRemoteDirectory(id: string, pathIdentifier: any) {
    const fsInterface = __connections.get(id);
    if (!fsInterface) throw new Error("Remote connection is closed");
    const items = await fsInterface.getDirectoryContents(pathIdentifier ?? undefined);
    // Plain data only across IPC
    return JSON.parse(JSON.stringify(items));
}

export function disconnectRemote(id: string): void {
    __connections.delete(id);
}
