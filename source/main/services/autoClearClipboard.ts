import { Preferences } from "../../shared/types";
import { logInfo } from "../library/log";
import { clearClipboard, readClipboardText } from "../library/secureClipboard";
import { getConfigValue } from "./config";

let autoClipboardClearTimeout: NodeJS.Timeout | null = null;
let lastCopiedText = "";

/**
 * Clear the clipboard if it may still hold the copied secret: it does, or it
 * can't be read (security review 2026-12-11, finding 5). Then forget the
 * secret.
 */
async function clearIfStillCopied(reason: string): Promise<void> {
    if (!lastCopiedText) return;
    const current = await readClipboardText();
    if (current === null || current === lastCopiedText) {
        logInfo(`${reason}: auto clear clipboard${current === null ? " (could not read it)" : ""}`);
        await clearClipboard();
    }
    lastCopiedText = "";
}

export async function restartAutoClearClipboardTimer(text: string) {
    const { autoClearClipboard } = await getConfigValue("preferences");
    if (!autoClearClipboard) {
        lastCopiedText = "";
        return;
    }
    lastCopiedText = text;
    if (autoClipboardClearTimeout) {
        clearTimeout(autoClipboardClearTimeout);
    }
    autoClipboardClearTimeout = setTimeout(() => {
        autoClipboardClearTimeout = null;
        clearIfStillCopied("Timer elapsed");
    }, autoClearClipboard * 1000);
}

/**
 * On quit: a pending auto clear would be lost, and on Wayland wl-copy keeps
 * serving the secret after the app exits (security review 2026-12-11,
 * finding 6). Only when auto clear is on.
 */
export async function clearClipboardOnQuit(): Promise<void> {
    if (autoClipboardClearTimeout) {
        clearTimeout(autoClipboardClearTimeout);
        autoClipboardClearTimeout = null;
    }
    await clearIfStillCopied("Quitting");
}
