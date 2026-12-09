import { logInfo } from "./log";
import { Theme } from "../types";

// The main process sets nativeTheme.themeSource from the preferences; Electron
// reflects it in prefers-color-scheme, so no remote access is needed here.
const DARK_QUERY = "(prefers-color-scheme: dark)";

let __listening = false;

function darkQuery(): MediaQueryList {
    return window.matchMedia(DARK_QUERY);
}

export function onThemeChanged(callback: () => void): () => void {
    const query = darkQuery();
    query.addEventListener("change", callback);
    return () => query.removeEventListener("change", callback);
}

export function attachUpdatedListener() {
    if (__listening) return;
    __listening = true;
    onThemeChanged(() => {
        const theme = getThemeType();
        logInfo(`Theme updated: ${theme}`);
        updateBodyTheme(theme);
    });
}

export function getThemeType(): Theme {
    return darkQuery().matches ? Theme.Dark : Theme.Light;
}

export function updateBodyTheme(theme: Theme) {
    logInfo(`Setting body theme: ${theme}`);
    if (theme === Theme.Dark) {
        window.document.body.classList.add("bp4-dark");
    } else {
        window.document.body.classList.remove("bp4-dark");
    }
}
