import { shell } from "electron";
import { logErr } from "./log";

const ALLOWED_PROTOCOLS = new Set(["https:", "http:", "mailto:"]);

/**
 * Open a URL in the OS handler only if it uses a safe protocol.
 * Prevents renderer content from launching file:, smb:, or custom
 * protocol handlers via shell.openExternal.
 */
export async function openExternalSafely(target: string): Promise<void> {
    let url: URL;
    try {
        url = new URL(target);
    } catch (err) {
        logErr(`Refusing to open invalid external URL: ${target}`);
        return;
    }
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
        logErr(`Refusing to open external URL with protocol: ${url.protocol}`);
        return;
    }
    await shell.openExternal(url.toString());
}
