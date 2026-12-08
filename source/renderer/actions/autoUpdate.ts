import { ipcRenderer } from "../library/ipc";

export async function toggleAutoUpdate(enabled: boolean): Promise<void> {
    await ipcRenderer.invoke("toggle-auto-update", enabled);
}
