import { VaultSourceID } from "buttercup";
import { createStateObject } from "obstate";
import { VaultSourceDescription } from "../types";

export const VAULTS_STATE = createStateObject<{
    currentVault: VaultSourceID | null;
    currentVaultAttachments: boolean;
    vaultsList: Array<VaultSourceDescription>;
    /** The back-end has sent the list at least once (until then, an empty list means "not known yet") */
    vaultsListReceived: boolean;
}>({
    currentVault: null,
    currentVaultAttachments: false,
    vaultsList: [],
    vaultsListReceived: false
});
