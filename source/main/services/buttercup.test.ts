import os from "os";
import path from "path";
import fs from "fs";
import {
    Credentials,
    FileDatasource,
    MemoryStorageInterface,
    Vault,
    VaultFormatB,
    init
} from "buttercup";

const mockStorage = { vaults: null as any, cache: null as any };

jest.mock("electron", () => ({ BrowserWindow: { getAllWindows: () => [] } }));
jest.mock("@buttercup/exporter", () => ({}));
jest.mock("../library/sources", () => ({ describeSource: () => ({}) }));
jest.mock("../library/vaultCrypto", () => ({ mapVaultCryptoEnv: (x: any) => x }));
jest.mock("./windows", () => ({ notifyWindowsOfSourceUpdate: () => {} }));
jest.mock("./storage", () => ({
    getVaultStorage: () => mockStorage.vaults,
    getVaultCacheStorage: () => mockStorage.cache
}));
jest.mock("./search", () => ({ updateSearchCaches: async () => {} }));
jest.mock("./autoLock", () => ({ setAutoLockEnabled: () => {} }));
jest.mock("../library/log", () => ({ logErr: () => {}, logInfo: () => {} }));
jest.mock("./backup", () => ({ attachSourceEncryptedListeners: () => {} }));
jest.mock("../library/otp", () => ({ extractVaultOTPItems: () => [] }));

// eslint-disable-next-line import/first
import { addVault, getVaultManager } from "./buttercup";
// eslint-disable-next-line import/first
import { getVaultFacade } from "./facades";

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "bcup-add-vault-"));

beforeAll(async () => {
    init();
    mockStorage.vaults = new MemoryStorageInterface();
    mockStorage.cache = new MemoryStorageInterface();
});

afterAll(async () => {
    const manager: any = getVaultManager();
    manager._autoUpdateEnabled = false;
    await manager._stopAutoUpdateTimer();
    await Promise.all(manager.sources.map((source: any) => source.lock().catch(() => {})));
    fs.rmSync(tmpRoot, { recursive: true, force: true });
});

async function createVaultFile(name: string): Promise<string> {
    const filePath = path.join(tmpRoot, `${name}.bcup`);
    const vault = Vault.createWithDefaults(VaultFormatB);
    const fds = new FileDatasource(
        Credentials.fromDatasource({ type: "file", path: filePath }, "right")
    );
    await fds.save(vault.format.getHistory(), Credentials.fromPassword("right"));
    return filePath;
}

function addFileVault(filePath: string, password: string) {
    return addVault(
        "test",
        Credentials.fromDatasource({ type: "file", path: filePath }, password),
        Credentials.fromPassword(password),
        "file" as any
    );
}

test("a vault whose first unlock fails is not kept", async () => {
    const filePath = await createVaultFile("mistyped");
    await expect(addFileVault(filePath, "wrong")).rejects.toThrow();
    expect(getVaultManager().sources).toHaveLength(0);
    expect(await mockStorage.vaults.getAllKeys()).toHaveLength(0);
    // Adding again with the right password works
    const sourceID = await addFileVault(filePath, "right");
    expect(getVaultManager().getSourceForID(sourceID).status).toBe("unlocked");
});

test("shows changes made elsewhere after lock and unlock", async () => {
    const filePath = await createVaultFile("other-device");
    const sourceID = await addFileVault(filePath, "right");
    const titles = () =>
        getVaultFacade(sourceID)
            .entries.map((entry) => entry.fields.find((f) => f.property === "title")?.value)
            .sort();
    expect(titles()).toEqual([]);
    const source = getVaultManager().getSourceForID(sourceID);
    await source.lock();
    // Another device adds an entry to the file
    const fds = new FileDatasource(
        Credentials.fromDatasource({ type: "file", path: filePath }, "right")
    );
    const { Format, history } = await fds.load(Credentials.fromPassword("right"));
    const vault = Vault.createFromHistory(history, Format);
    vault.findGroupsByTitle("General")[0].createEntry("From phone");
    await fds.save(vault.format.getHistory(), Credentials.fromPassword("right"));
    await source.unlock(Credentials.fromPassword("right"));
    expect(titles()).toEqual(["From phone"]);
});
