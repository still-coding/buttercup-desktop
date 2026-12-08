import { VaultSourceID, VaultSourceStatus, getSharedAppEnv } from "buttercup";
import { getVaultManager } from "../services/buttercup";
import { signInToDropbox } from "../services/dropboxAuth";
import { logInfo } from "../library/log";
import { SourceType } from "../types";

/**
 * Move an unlocked Dropbox vault to this build's Dropbox app (audit
 * 2026-12-08, findings 4 and 10): sign in again, check the new token can read
 * the vault file, then swap the tokens. The path stays; the source record is
 * resealed and stored through the datasource's "updated" event.
 * Resolves false if the sign-in was cancelled.
 */
export async function reconnectDropboxSource(sourceID: VaultSourceID): Promise<boolean> {
    const source = getVaultManager().getSourceForID(sourceID);
    if (!source) throw new Error("No vault with this ID");
    if (source.type !== SourceType.Dropbox) throw new Error("Not a Dropbox vault");
    if (source.status !== VaultSourceStatus.Unlocked) throw new Error("Unlock the vault first");
    const datasource = source._datasource as any;
    const signIn = await signInToDropbox();
    if (!signIn) return false;
    // The new app must reach the same file before the old token is dropped
    const createClient = getSharedAppEnv().getProperty("net/dropbox/v1/newClient");
    try {
        await createClient(signIn.token).getFileContents(datasource.path);
    } catch (err) {
        throw new Error(
            "Signed in, but this Dropbox account can't open the vault file. Use the account the vault is stored in."
        );
    }
    datasource.updateTokens(signIn.token, signIn.refreshToken, signIn.appKey);
    logInfo(`Dropbox vault reconnected: ${sourceID}`);
    return true;
}
