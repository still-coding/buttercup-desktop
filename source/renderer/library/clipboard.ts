import { ipcRenderer } from "./ipc";

// Audit W1: on Windows, a plain copy puts passwords into clipboard history and
// the cloud clipboard. Every copy in this window therefore goes through the
// main process, which writes with the exclusion formats (secureClipboard.ts).
// The UI library copies with document.execCommand("copy"), and users copy
// with Ctrl+C: both fire a "copy" event, which is taken over here.

function getCopiedText(): string {
    const active = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null;
    if (
        active &&
        (active.tagName === "TEXTAREA" || active.tagName === "INPUT") &&
        typeof active.selectionStart === "number" &&
        typeof active.selectionEnd === "number" &&
        active.selectionEnd > active.selectionStart
    ) {
        return active.value.substring(active.selectionStart, active.selectionEnd);
    }
    return document.getSelection()?.toString() ?? "";
}

let __installed = false;

export function installSecureCopy(): void {
    if (__installed) return;
    __installed = true;
    document.addEventListener(
        "copy",
        (event: ClipboardEvent) => {
            const text = getCopiedText();
            if (!text) return;
            event.preventDefault();
            ipcRenderer.invoke("write-clipboard", text);
        },
        true
    );
}

export function copyToClipboard(str: string): void {
    ipcRenderer.invoke("write-clipboard", str);
}
