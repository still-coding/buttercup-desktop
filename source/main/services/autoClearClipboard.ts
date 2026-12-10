import { Preferences } from "../../shared/types";
import { logInfo } from "../library/log";
import { clearClipboard, readClipboardText } from "../library/secureClipboard";
import { getConfigValue } from "./config";

let autoClipboardClearTimeout: NodeJS.Timeout | null = null;
let lastCopiedText = "";

export async function restartAutoClearClipboardTimer(text: string) {
    lastCopiedText = text;
    const { autoClearClipboard } = await getConfigValue("preferences");
    if (!autoClearClipboard) {
        return;
    }
    if (autoClipboardClearTimeout) {
        clearTimeout(autoClipboardClearTimeout);
    }
    autoClipboardClearTimeout = setTimeout(async () => {
        if ((await readClipboardText()) === lastCopiedText) {
            logInfo("Timer elapsed. Auto clear clipboard");
            await clearClipboard();
        }
    }, autoClearClipboard * 1000);
}
