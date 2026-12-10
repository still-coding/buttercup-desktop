import { useEffect } from "react";
import { useHistory } from "react-router-dom";
import { useSingleState } from "react-obstate";
import { sortVaults } from "../../library/vault";
import { logInfo } from "../../library/log";
import { VAULTS_STATE } from "../../state/vaults";

export function AutoNav() {
    const history = useHistory();
    const [currentVault, setCurrentVault] = useSingleState(VAULTS_STATE, "currentVault");
    const [vaults] = useSingleState(VAULTS_STATE, "vaultsList");
    const [vaultsListReceived] = useSingleState(VAULTS_STATE, "vaultsListReceived");
    useEffect(() => {
        // Wait for the back-end's list: navigating on the initial empty list
        // sent the window to "add vault" and unmounted this component, so it
        // never saw the real list (seen when the list arrived just after render)
        if (!vaultsListReceived || !VAULTS_STATE.vaultsListReceived) return;
        if (currentVault) {
            logInfo(`Auto-nav: Current vault available: ${currentVault}`);
            history.push(`/source/${currentVault}`);
            setCurrentVault(currentVault);
            return;
        }
        // The live list, not this render's copy, which can be a step behind
        const sortedVaults = sortVaults(VAULTS_STATE.vaultsList);
        if (sortedVaults.length > 0) {
            logInfo(`Auto-nav: First vault in order: ${sortedVaults[0].id}`);
            history.push(`/source/${sortedVaults[0].id}`);
            setCurrentVault(sortedVaults[0].id);
            return;
        }
        logInfo("Auto-nav: No vaults, new-vault page");
        history.push("/add-vault");
    }, [history, currentVault, setCurrentVault, vaults, vaultsListReceived]);
    return null;
}
