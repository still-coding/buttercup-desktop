import { ipcRenderer } from "../library/ipc";
import { VaultSourceID } from "buttercup";

export async function setSelectedSource(sourceID: VaultSourceID): Promise<void> {
    await ipcRenderer.invoke("set-selected-source", sourceID);
}
