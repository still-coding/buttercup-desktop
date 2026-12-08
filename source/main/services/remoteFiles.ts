import { randomBytes } from "crypto";
import { DropboxInterface, FileSystemInterface, WebDAVInterface } from "@buttercup/file-interface";
import { DropboxClient } from "@buttercup/dropbox-client";
import { AuthType, createClient as createWebDAVClient } from "webdav";
import { Layerr } from "layerr";
import { logInfo } from "../library/log";
import { isLocalNetworkHost } from "../library/localNetwork";
import { SourceType } from "../types";

// Remote file browsing for the add-vault dialog runs here, in the main
// process: the sandboxed renderer has no network access of its own
// (audit 2026-12-08, finding 3). The renderer holds only an opaque id.

export interface RemoteConnectionSettings {
    endpoint?: string;
    username?: string;
    password?: string;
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
    } else if (type === SourceType.WebDAV) {
        const url = new URL(settings?.endpoint ?? "");
        if (url.protocol !== "https:" && url.protocol !== "http:") {
            throw new Error(
                "WebDAV address must start with https:// (or http:// on a local network)"
            );
        }
        // Plain http would send the WebDAV password and the vault in the clear
        if (url.protocol === "http:" && !isLocalNetworkHost(url.hostname)) {
            throw new Error(
                "Use https:// for this WebDAV address: http:// is only allowed on a local network"
            );
        }
        const authenticated = !!(settings.username && settings.password);
        const client = authenticated
            ? createWebDAVClient(url.toString(), {
                  authType: AuthType.Auto,
                  username: settings.username,
                  password: settings.password
              })
            : createWebDAVClient(url.toString());
        logInfo(
            `Testing WebDAV connection: ${url.origin} (authenticated: ${authenticated ? "yes" : "no"})`
        );
        try {
            await client.getDirectoryContents("/");
        } catch (err) {
            throw new Layerr(err, "Failed connecting to WebDAV service");
        }
        fsInterface = new WebDAVInterface({ webdavClient: client });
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
