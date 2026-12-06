import { Vault, VaultFacade, VaultSourceID } from "buttercup";
import { getVaultFacadeBySource, getVaultManager } from "./buttercup";

interface CachedFacade {
    facade: VaultFacade;
    // The vault the facade was built from: unlocking loads a new vault
    // instance, so a facade from before a lock/unlock is never served
    vault: Vault;
}

const __cachedFacades: Record<VaultSourceID, CachedFacade> = {};

export function clearFacadeCache(sourceID: VaultSourceID): void {
    delete __cachedFacades[sourceID];
}

export function getVaultFacade(sourceID: VaultSourceID): VaultFacade {
    const vault = getVaultManager().getSourceForID(sourceID)?.vault ?? null;
    const cached = __cachedFacades[sourceID];
    if (cached && vault && cached.vault === vault) {
        return cached.facade;
    }
    const facade = getVaultFacadeBySource(sourceID);
    __cachedFacades[sourceID] = { facade, vault };
    return facade;
}
