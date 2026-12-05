import type { BrowserWindow } from "electron";
import { Layerr } from "layerr";
import { getMainWindow, openMainWindow } from "../windows";
import { generatePairingCode, safeCompare } from "../../library/pairing";

const CODE_LENGTH = 12;

let __code: string | null = null;

export async function clearCode(): Promise<void> {
    __code = null;
    const window = getMainWindow();
    if (window) {
        window.webContents.send("browser-access-code-hide");
    }
}

export async function promptUserForBrowserAccess() {
    clearCode();
    let window: BrowserWindow;
    try {
        window = await openMainWindow();
    } catch (err) {
        throw new Layerr(err, "Failed opening window");
    }
    __code = generatePairingCode(CODE_LENGTH);
    window.webContents.send("browser-access-code", JSON.stringify({ code: __code }));
}

export async function validateEnteredCode(browserCode: string): Promise<boolean> {
    const valid = __code !== null && safeCompare(__code, browserCode);
    await clearCode();
    return valid;
}
