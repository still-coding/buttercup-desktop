import { ipcRenderer } from "./library/ipc";
import { VaultSourceID } from "buttercup";
import { VAULTS_STATE } from "./state/vaults";
import { showAddVaultMenu } from "./state/addVault";
import { showPreferences } from "./state/preferences";
import { showAbout } from "./state/about";
import { setSearchVisible } from "./state/search";
import { showRegistrationPrompt } from "./state/biometrics";
import { setBusy } from "./state/app";
import { fetchUpdatedFacade } from "./actions/facade";
import { unlockVaultSource } from "./actions/unlockVault";
import { logInfo, logWarn } from "./library/log";
import { updateVaultsBiometricsStates } from "./services/biometrics";
import { showError, showSuccess } from "./services/notifications";
import { VaultSourceDescription } from "./types";

ipcRenderer.on("add-vault", (evt) => {
    showAddVaultMenu(true);
});

ipcRenderer.on("notify-error", (_, message: string) => {
    showError(message);
});

ipcRenderer.on("notify-success", (_, message: string) => {
    showSuccess(message);
});

ipcRenderer.on("open-about", (evt) => {
    showAbout(true);
});

ipcRenderer.on("open-biometric-registration", () => {
    showRegistrationPrompt(true);
});

ipcRenderer.on("open-preferences", (evt) => {
    showPreferences(true);
});

ipcRenderer.on("open-search", (evt) => {
    const currentSourceID = VAULTS_STATE.currentVault;
    if (!currentSourceID) return;
    setSearchVisible(true);
});

ipcRenderer.on("open-source", (evt, sourceID: VaultSourceID) => {
    window.location.hash = `/source/${sourceID}`;
});

ipcRenderer.on("route", (_, newRoute) => {
    window.location.hash = newRoute;
});

ipcRenderer.on("set-busy", (_, busy: boolean) => {
    setBusy(busy);
});

ipcRenderer.on("source-updated", (evt, sourceID) => {
    const currentSourceID = VAULTS_STATE.currentVault;
    if (sourceID === currentSourceID) {
        fetchUpdatedFacade(sourceID);
    }
});

ipcRenderer.on("unlock-vault", async (evt, sourceID) => {
    // Show the vault being unlocked (as from the tray)
    window.location.hash = `/source/${sourceID}`;
    await unlockVaultSource(sourceID);
});

ipcRenderer.on("unlock-vault-open", async (evt, sourceID) => {
    window.location.hash = `/source/${sourceID}`;
    await unlockVaultSource(sourceID);
});

ipcRenderer.on("vaults-list", (evt, payload) => {
    const vaults = JSON.parse(payload) as Array<VaultSourceDescription>;
    logInfo(`Updated ${vaults.length} vaults from back-end`);
    VAULTS_STATE.vaultsList = vaults;
    VAULTS_STATE.vaultsListReceived = true;
    updateVaultsBiometricsStates(vaults);
    const currentSourceID = VAULTS_STATE.currentVault;
    if (currentSourceID && !vaults.find((vault) => vault.id === currentSourceID)) {
        logInfo("Resetting current vault as it no longer exists on back-end");
        VAULTS_STATE.currentVault = null;
    }
});
