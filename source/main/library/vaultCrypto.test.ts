import { Credentials, TextDatasource, Vault, init } from "buttercup";
import { createAdapter } from "iocane";
import { VAULT_PBKDF2_ROUNDS, mapVaultCryptoEnv } from "./vaultCrypto";

const PASSWORD = "correct horse battery staple";

// iocane text payloads end with "$<rounds>$<method>"
function payloadParams(encrypted: string): { rounds: number; method: string } {
    const body = encrypted.replace(/^b~>buttercup\/[a-z]+/, "");
    const parts = body.split("$");
    return { rounds: parseInt(parts[parts.length - 2], 10), method: parts[parts.length - 1] };
}

beforeAll(() => {
    init(mapVaultCryptoEnv);
});

function makeVault(): Vault {
    const vault = Vault.createWithDefaults();
    const group = vault.createGroup("Test");
    group.createEntry("Login").setProperty("password", "s3cret");
    return vault;
}

test("saves vaults with AES-256-GCM and the hardened round count", async () => {
    const vault = makeVault();
    const ds = new TextDatasource(Credentials.fromPassword(PASSWORD));
    const encrypted = await ds.save(vault.format.getHistory(), Credentials.fromPassword(PASSWORD));
    const { rounds, method } = payloadParams(encrypted);
    expect(method).toBe("gcm");
    expect(rounds).toBe(VAULT_PBKDF2_ROUNDS);
}, 30000);

test("saved vaults reopen and keep their content", async () => {
    const vault = makeVault();
    const ds = new TextDatasource(Credentials.fromPassword(PASSWORD));
    const encrypted = await ds.save(vault.format.getHistory(), Credentials.fromPassword(PASSWORD));
    const ds2 = new TextDatasource(Credentials.fromPassword(PASSWORD));
    ds2.setContent(encrypted);
    const { Format, history } = await ds2.load(Credentials.fromPassword(PASSWORD));
    const reopened = Vault.createFromHistory(history, Format);
    const entry = reopened.findEntriesByProperty("title", "Login")[0];
    expect(entry.getProperty("password")).toBe("s3cret");
}, 30000);

test("wrong password is rejected", async () => {
    const vault = makeVault();
    const ds = new TextDatasource(Credentials.fromPassword(PASSWORD));
    const encrypted = await ds.save(vault.format.getHistory(), Credentials.fromPassword(PASSWORD));
    const ds2 = new TextDatasource(Credentials.fromPassword("wrong"));
    ds2.setContent(encrypted);
    await expect(ds2.load(Credentials.fromPassword("wrong"))).rejects.toThrow();
}, 30000);

test("legacy CBC payloads (old clients' default) still decrypt", async () => {
    const legacy = (await createAdapter()
        .setDerivationRounds(1000)
        .encrypt("hello", PASSWORD)) as string;
    expect(payloadParams(legacy).method).toBe("cbc");
    expect(await createAdapter().decrypt(legacy, PASSWORD)).toBe("hello");
});

test("vaults with a truncated GCM tag are rejected (forked iocane >= 5.3.0)", async () => {
    const vault = makeVault();
    const ds = new TextDatasource(Credentials.fromPassword(PASSWORD));
    const encrypted = await ds.save(vault.format.getHistory(), Credentials.fromPassword(PASSWORD));
    const parts = encrypted.split("$");
    parts[3] = parts[3].slice(0, 8); // 4-byte tag
    const ds2 = new TextDatasource(Credentials.fromPassword(PASSWORD));
    ds2.setContent(parts.join("$"));
    await expect(ds2.load(Credentials.fromPassword(PASSWORD))).rejects.toThrow();
}, 30000);
