import path from "path";
import { BrowserWindow, BrowserWindowConstructorOptions } from "electron";
import { VaultSourceID } from "buttercup";
import debounce from "debounce";
import { getConfigValue, setConfigValue } from "./config";
import { getIconPath } from "../library/tray";
import { lockAllSources } from "./buttercup";
import { setLastSourceID } from "./lastVault";
import { logErr, logInfo } from "../library/log";
import { openExternalSafely } from "../library/external";
import { Preferences } from "../types";
import { getRootProjectPath } from "../library/paths";
import { sleep } from "../../shared/library/promise";

export async function closeAndReopenMainWindow(): Promise<BrowserWindow> {
    await closeWindows();
    await sleep(500);
    return openMainWindow();
}

export async function closeWindows(): Promise<void> {
    const windows = BrowserWindow.getAllWindows();
    windows.forEach((win) => {
        win.close();
    });
}

async function createVaultWindow() {
    const width = await getConfigValue("windowWidth");
    const height = await getConfigValue("windowHeight");
    const x = await getConfigValue("windowX");
    const y = await getConfigValue("windowY");
    const isMaximised = await getConfigValue("isMaximised");
    const config: BrowserWindowConstructorOptions = {
        width,
        height,
        icon: getIconPath(),
        // Audit 2026-12-08, finding 3: no Node or Electron in the page; the
        // preload exposes a fixed set of IPC channels (shared/ipcChannels.ts)
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            nodeIntegrationInSubFrames: false,
            sandbox: true,
            webSecurity: true,
            webviewTag: false,
            preload: path.join(getRootProjectPath(), "build/preload/index.js"),
            spellcheck: false
        }
    };
    if (typeof x === "number" && typeof y === "number" && !isNaN(x) && !isNaN(y)) {
        config.x = x;
        config.y = y;
    }
    const win = new BrowserWindow(config);
    const preferences: Preferences = await getConfigValue("preferences");
    // Audit 2026-12-08, W2: out of screenshots, sharing and Recall
    win.setContentProtection(preferences?.protectFromScreenCapture !== false);
    if (isMaximised) {
        win.maximize();
    }
    guardWebContents(win);
    win.on("closed", () => {
        win.removeAllListeners();
        handleWindowClosed();
    });
    win.on(
        "resize",
        debounce(() => handleWindowBoundsUpdate(win), 750, false)
    );

    win.on("maximize", async () => {
        await setConfigValue("isMaximised", win.isMaximized());
    });

    win.on("unmaximize", async () => {
        await setConfigValue("isMaximised", win.isMaximized());
    });

    win.on(
        "move",
        debounce(() => handleWindowBoundsUpdate(win), 750, false)
    );
    win.webContents.setWindowOpenHandler((details) => {
        logInfo(`Request to open external URL: ${details.url}`);
        openExternalSafely(details.url);
        return { action: "deny" };
    });
    const loadedPromise = new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(
            () => reject(new Error("Timed-out waiting for window to load")),
            10000
        );
        win.webContents.once("did-finish-load", () => {
            clearTimeout(timeout);
            resolve();
        });
    });
    const root = getRootProjectPath();
    win.loadFile(path.join(root, "build/renderer/index.html"));
    await loadedPromise;
}

/**
 * The vault window only ever shows the bundled page: no navigation, no
 * webviews, no permission grants (camera, notifications, ...)
 */
function guardWebContents(win: BrowserWindow) {
    const contents = win.webContents;
    contents.on("will-navigate", (event, url) => {
        event.preventDefault();
        // A plain link: show it in the browser instead (http/https/mailto only)
        logInfo(`Blocked navigation of the vault window, opening externally: ${url}`);
        openExternalSafely(url);
    });
    contents.on("will-redirect", (event, url) => {
        event.preventDefault();
        logErr(`Blocked redirect of the vault window to: ${url}`);
    });
    contents.on("will-attach-webview", (event) => {
        event.preventDefault();
        logErr("Blocked a webview in the vault window");
    });
    contents.session.setPermissionRequestHandler((_contents, _permission, callback) =>
        callback(false)
    );
    contents.session.setPermissionCheckHandler(() => false);
}

export function applyScreenCaptureProtection(preferences: Preferences) {
    const enabled = preferences?.protectFromScreenCapture !== false;
    BrowserWindow.getAllWindows().forEach((win) => win.setContentProtection(enabled));
}

export function getMainWindow(): BrowserWindow {
    const [win = null] = BrowserWindow.getAllWindows();
    return win;
}

async function handleWindowBoundsUpdate(win: BrowserWindow) {
    const { x, y, width, height } = win.getBounds();
    await setConfigValue("windowWidth", width);
    await setConfigValue("windowHeight", height);
    await setConfigValue("windowX", x);
    await setConfigValue("windowY", y);
}

async function handleWindowClosed() {
    const preferences: Preferences = await getConfigValue("preferences");
    if (preferences.lockVaultsOnWindowClose) {
        logInfo("Locking vaults on window close");
        try {
            await lockAllSources();
        } catch (err) {
            logErr("Failed locking vaults on window close", err);
        }
    }
    setLastSourceID(null);
}

export function notifyWindowsOfSourceUpdate(sourceID: VaultSourceID) {
    BrowserWindow.getAllWindows().forEach((win) => {
        win.webContents.send("source-updated", sourceID);
    });
}

export async function openAndRepositionMainWindow(): Promise<BrowserWindow> {
    const win = await openMainWindow();
    win.setBounds({
        x: 50,
        y: 50
    });
    return win;
}

export async function openMainWindow(targetRoute: string = null): Promise<BrowserWindow> {
    let windows = BrowserWindow.getAllWindows();
    if (windows.length === 0) {
        await createVaultWindow();
        windows = BrowserWindow.getAllWindows();
    } else {
        windows[0].show();
        windows[0].focus();
    }
    if (targetRoute) {
        windows[0].webContents.send("route", targetRoute);
    }
    return windows[0];
}
