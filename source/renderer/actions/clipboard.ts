import { ipcRenderer } from "../library/ipc";

export function userCopiedText(text: string) {
    ipcRenderer.invoke("copied-into-clipboard", text);
}
