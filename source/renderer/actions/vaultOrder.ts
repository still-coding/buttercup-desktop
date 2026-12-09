import { VaultSourceID } from "buttercup";
import { ipcRenderer } from "../library/ipc";

export async function setVaultSourcesOrder(newOrders: Array<VaultSourceID>): Promise<void> {
    await ipcRenderer.invoke("set-sources-order", newOrders);
}
