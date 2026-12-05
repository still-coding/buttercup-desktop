import { EncryptionAlgorithm, createAdapter } from "iocane";

/**
 * PBKDF2-SHA256 iteration count used when *writing* legacy-format (iocane/2)
 * vault content. OWASP (2023+) recommends >= 600,000 for PBKDF2-HMAC-SHA256.
 * Decryption always uses the rounds recorded in the payload, so older vaults
 * keep opening and other Buttercup clients can still read what we write.
 */
export const VAULT_PBKDF2_ROUNDS = 600_000;

function encryptData(data: string | Buffer, password: string): Promise<string | Buffer> {
    return createAdapter()
        .setAlgorithm(EncryptionAlgorithm.GCM)
        .setDerivationRounds(VAULT_PBKDF2_ROUNDS)
        .encrypt(data, password) as Promise<string | Buffer>;
}

/**
 * App-environment mapper for buttercup's `init()`: replaces the default
 * encryption (AES-256-CBC + HMAC, 125k rounds) with AES-256-GCM at
 * VAULT_PBKDF2_ROUNDS. Decryption is left untouched (auto-detects method).
 */
export function mapVaultCryptoEnv<T extends Record<string, any>>(env: T): T {
    return {
        ...env,
        "crypto/v1/encryptText": encryptData,
        "crypto/v2/encryptBuffer": encryptData
    };
}
