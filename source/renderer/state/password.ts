import { VaultSourceID } from "buttercup";
import { createStateObject } from "obstate";

export const PASSWORD_STATE = createStateObject<{
    passwordViaBiometricSource: VaultSourceID | null;
    /** The vault the prompt is for (null: the vault on screen) */
    promptSource: VaultSourceID | null;
    showPrompt: boolean;
}>({
    passwordViaBiometricSource: null,
    promptSource: null,
    showPrompt: false
});
