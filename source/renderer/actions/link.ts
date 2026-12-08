import { ipcRenderer } from "../library/ipc";

export function openLinkExternally(link: string) {
    ipcRenderer.invoke("open-link", link);
}
