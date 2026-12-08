import os from "os";
import path from "path";
import fs from "fs";
import {
    Credentials,
    FileDatasource,
    Vault,
    VaultFormatB,
    VaultFormatC,
    VaultFormatID,
    VaultManager,
    VaultSource,
    init
} from "buttercup";
import { v3 } from "iocane";

const mockTmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "bcup-format-c-"));
const mockConfig: Record<string, any> = {};
const mockDialogResponses: number[] = [];
let mockManager: VaultManager;

jest.mock("electron", () => ({
    dialog: {
        showMessageBox: jest.fn(async () => ({ response: mockDialogResponses.shift() ?? 0 }))
    }
}));
jest.mock("./config", () => ({
    getConfigValue: async (key: string) => mockConfig[key] ?? null,
    setConfigValue: async (key: string, value: any) => {
        mockConfig[key] = value;
    },
    getVaultSettings: async () => ({})
}));
const mockCacheValues: Record<string, string> = {};
jest.mock("./storage", () => ({
    get VAULTS_BACKUP_PATH() {
        return require("path").join(mockTmpRoot, "backup");
    },
    getVaultCacheStorage: () => ({
        setValue: async (key: string, value: string) => {
            mockCacheValues[key] = value;
        }
    })
}));
jest.mock("./windows", () => ({ getMainWindow: () => null }));
jest.mock("./buttercup", () => ({ getVaultManager: () => mockManager }));
jest.mock("../library/log", () => ({ logErr: () => {}, logInfo: () => {}, logWarn: () => {} }));
jest.mock("../../shared/i18n/trans", () => ({
    t: (key: string, opts?: Record<string, any>) => (opts ? `${key} ${JSON.stringify(opts)}` : key)
}));

// eslint-disable-next-line import/first
import {
    cleanupWeakBackups,
    describeFormatCError,
    initialiseFormatC,
    installFastArgon2,
    upgradeVaultToFormatC
} from "./formatC";
// eslint-disable-next-line import/first
import { Layerr } from "layerr";

jest.setTimeout(120000);

const SIGNATURE_C = "b~>buttercup/c";
const TEST_KDF = { m: 19456, t: 2, p: 1 };

async function createFormatBSource(
    name: string
): Promise<{ source: VaultSource; filePath: string }> {
    const filePath = path.join(mockTmpRoot, `${name}.bcup`);
    const vault = Vault.createWithDefaults(VaultFormatB);
    vault.findGroupsByTitle("General")[0].createEntry("Login").setProperty("password", "s3cret");
    const fds = new FileDatasource(
        Credentials.fromDatasource({ type: "file", path: filePath }, "test")
    );
    await fds.save(vault.format.getHistory(), Credentials.fromPassword("test"));
    const creds = Credentials.fromDatasource({ type: "file", path: filePath }, "test");
    const source = new VaultSource(name, "file", await creds.toSecureString());
    await mockManager.addSource(source);
    await source.unlock(Credentials.fromPassword("test"));
    return { source, filePath };
}

beforeAll(async () => {
    init();
    await installFastArgon2();
    mockManager = new VaultManager({ autoUpdate: false });
    initialiseFormatC();
});

afterAll(() => {
    fs.rmSync(mockTmpRoot, { recursive: true, force: true });
});

beforeEach(() => {
    // keep the suite fast: the "mobile" profile is 64 MiB
    (v3.ARGON2_PROFILES as any).mobile = TEST_KDF;
});

test("upgrades a format B vault: backup, convert, verify, records", async () => {
    const { source, filePath } = await createFormatBSource("upgrade");
    const before = fs.readFileSync(filePath, "utf8");
    const { backupPath } = await upgradeVaultToFormatC(source.id, "test", "mobile");
    const after = fs.readFileSync(filePath, "utf8");
    expect(after.startsWith(SIGNATURE_C)).toBe(true);
    // the offline copy is replaced with the new file (audit 2026-12-08, finding 9)
    expect(mockCacheValues[`bcup_archivecache_${source.id}`]).toBe(after);
    const info = v3.inspectContainer(
        new Uint8Array(Buffer.from(after.slice(SIGNATURE_C.length), "base64"))
    );
    expect(info.kdf).toEqual(TEST_KDF);
    expect(source.vault.format.getFormat()).toBe(VaultFormatC);
    // backup is the previous format, opens with the same password
    const backup = fs.readFileSync(backupPath, "utf8");
    expect(backup.startsWith("b~>buttercup/b")).toBe(true);
    expect(before.startsWith("b~>buttercup/b")).toBe(true);
    const bds = new FileDatasource(
        Credentials.fromDatasource({ type: "file", path: backupPath }, "test")
    );
    const restored = await bds.load(Credentials.fromPassword("test"));
    expect(restored.Format).toBe(VaultFormatB);
    // a fresh unlock reads format C and records the save counter
    await source.lock();
    await source.unlock(Credentials.fromPassword("test"));
    expect(source.vault.findEntriesByProperty("title", "Login")[0].getProperty("password")).toBe(
        "s3cret"
    );
    expect(mockConfig.formatCRecords[info.fileId]).toMatchObject({
        seq: 0,
        kdf: TEST_KDF,
        retiredEpochs: []
    });
    expect(mockConfig.formatCRecords[info.fileId].epoch).toEqual(expect.any(String));
    // the vault is pinned to format C
    expect(mockConfig.formatCPins[source.id].fileId).toBe(info.fileId);
    // later saves stay format C and use the profile chosen at upgrade
    source.vault.findGroupsByTitle("General")[0].createEntry("Another");
    await source.save();
    const saved = fs.readFileSync(filePath, "utf8");
    const savedInfo = v3.inspectContainer(
        new Uint8Array(Buffer.from(saved.slice(SIGNATURE_C.length), "base64"))
    );
    expect(savedInfo.fileId).toBe(info.fileId);
    expect(savedInfo.seq).toBe(1);
    expect(savedInfo.kdf).toEqual(TEST_KDF);
});

test("refuses a wrong password without touching the vault", async () => {
    const { source, filePath } = await createFormatBSource("wrong-password");
    const before = fs.readFileSync(filePath, "utf8");
    await expect(upgradeVaultToFormatC(source.id, "nope", "mobile")).rejects.toThrow(
        "format-c.error.wrong-password"
    );
    expect(fs.readFileSync(filePath, "utf8")).toBe(before);
    expect(source.vault.format.getFormat().getFormatID()).toBe(VaultFormatID.B);
});

test("refuses vaults already in format C and invalid profiles", async () => {
    const { source } = await createFormatBSource("twice");
    await expect(upgradeVaultToFormatC(source.id, "test", "turbo" as any)).rejects.toThrow(
        "Invalid Argon2 profile"
    );
    await upgradeVaultToFormatC(source.id, "test", "mobile");
    await expect(upgradeVaultToFormatC(source.id, "test", "mobile")).rejects.toThrow(
        "format-c.error.already-c"
    );
});

test("asks before running Argon2 above the device limit, and warns on rollback", async () => {
    const { source, filePath } = await createFormatBSource("hooks");
    await upgradeVaultToFormatC(source.id, "test", "mobile");
    const v0 = fs.readFileSync(filePath, "utf8");
    source.vault.findGroupsByTitle("General")[0].createEntry("Second");
    await source.save();
    await source.lock();
    await source.unlock(Credentials.fromPassword("test")); // records seq 1
    await source.lock();
    // Serve the older copy: opens, but the user is warned
    const { dialog } = jest.requireMock("electron");
    dialog.showMessageBox.mockClear();
    fs.writeFileSync(filePath, v0);
    await source.unlock(Credentials.fromPassword("test"));
    expect(dialog.showMessageBox).toHaveBeenCalledTimes(1);
    expect(dialog.showMessageBox.mock.calls[0][0].title).toBe("format-c.rollback-title");
    await source.lock();
    // Parameters above the remembered ones: the user is asked; "Cancel" refuses
    const { fileId } = v3.inspectContainer(
        new Uint8Array(Buffer.from(v0.slice(SIGNATURE_C.length), "base64"))
    );
    expect(mockConfig.formatCRecords[fileId].seq).toBe(1);
    mockConfig.formatCRecords[fileId].kdf = { m: 19456, t: 1, p: 1 }; // pretend it used to be cheaper
    // The sealed source record already holds a key that fits the file, so
    // opening it costs no Argon2 at all and nothing is asked
    dialog.showMessageBox.mockClear();
    await source.unlock(Credentials.fromPassword("test"));
    expect(dialog.showMessageBox).not.toHaveBeenCalled();
    await source.lock();
    // A source record from before 2.31 holds no key: the file's Argon2 runs,
    // so the user is asked
    expect(String(source._credentials).startsWith("v3\n")).toBe(true);
    const legacyRecord = Credentials.fromDatasource({ type: "file", path: filePath }, "test");
    source._credentials = await legacyRecord.toSecureString();
    mockConfig.formatCRecords[fileId].kdf = { m: 19456, t: 1, p: 1 };
    dialog.showMessageBox.mockClear();
    mockDialogResponses.push(0);
    await expect(source.unlock(Credentials.fromPassword("test"))).rejects.toThrow();
    expect(dialog.showMessageBox.mock.calls[0][0].title).toBe("format-c.kdf-title");
    mockDialogResponses.push(1);
    await source.unlock(Credentials.fromPassword("test"));
    expect(source.status).toBe("unlocked");
});

test("refuses a format C vault that now reads as format B (audit finding 3)", async () => {
    const { source, filePath } = await createFormatBSource("downgrade");
    await upgradeVaultToFormatC(source.id, "test", "mobile");
    await source.lock();
    // An old client (or an old copy) puts a format-B file in its place
    const fds = new FileDatasource(
        Credentials.fromDatasource({ type: "file", path: filePath }, "test")
    );
    await fds.save(
        Vault.createWithDefaults(VaultFormatB).format.getHistory(),
        Credentials.fromPassword("test")
    );
    const downgraded = fs.readFileSync(filePath, "utf8");
    await expect(source.unlock(Credentials.fromPassword("test"))).rejects.toThrow(
        "format-c.error.downgraded"
    );
    expect(source.status).toBe("locked");
    expect(fs.readFileSync(filePath, "utf8")).toBe(downgraded);
});

test("asks before opening a different format C file in a vault's place", async () => {
    const { source, filePath } = await createFormatBSource("replaced");
    await upgradeVaultToFormatC(source.id, "test", "mobile");
    await source.lock();
    // A different format-C file (other file id), same password
    const other = await createFormatBSource("replaced-other");
    await upgradeVaultToFormatC(other.source.id, "test", "mobile");
    fs.copyFileSync(other.filePath, filePath);
    const { dialog } = jest.requireMock("electron");
    dialog.showMessageBox.mockClear();
    mockDialogResponses.push(0);
    await expect(source.unlock(Credentials.fromPassword("test"))).rejects.toThrow(
        "format-c.error.replaced"
    );
    expect(dialog.showMessageBox.mock.calls[0][0].title).toBe("format-c.pin-title");
    mockDialogResponses.push(1);
    await source.unlock(Credentials.fromPassword("test"));
    expect(source.status).toBe("unlocked");
    // Accepted: remembered, no second question
    await source.lock();
    dialog.showMessageBox.mockClear();
    await source.unlock(Credentials.fromPassword("test"));
    expect(dialog.showMessageBox).not.toHaveBeenCalled();
});

test("keeps the pre-upgrade backup owner-only and deletes it after the grace period (finding 4)", async () => {
    const { source } = await createFormatBSource("backup-lifetime");
    const { backupPath } = await upgradeVaultToFormatC(source.id, "test", "mobile");
    if (process.platform !== "win32") {
        expect(fs.statSync(backupPath).mode & 0o777).toBe(0o600);
    }
    const day = 24 * 60 * 60 * 1000;
    await cleanupWeakBackups(Date.now() + 1 * day);
    expect(fs.existsSync(backupPath)).toBe(true);
    // A format-C backup next to it is kept
    const strongBackup = path.join(path.dirname(backupPath), "save_strong.bcup");
    fs.writeFileSync(strongBackup, "b~>buttercup/cAAAA");
    await cleanupWeakBackups(Date.now() + 8 * day);
    expect(fs.existsSync(backupPath)).toBe(false);
    expect(fs.existsSync(strongBackup)).toBe(true);
});

test("explains format C refusals in plain words", () => {
    const wrapped = new Layerr(
        new Layerr({ info: { code: "KEY_EPOCH_REPLAYED" } }, "inner"),
        "Failed unlocking source"
    );
    expect(describeFormatCError(wrapped)).toBe("format-c.error.epoch-replayed");
    expect(describeFormatCError(new Error("other"))).toBeNull();
});

test("a password change links the new key epoch (format version 2, re-check R3)", async () => {
    const { source, filePath } = await createFormatBSource("links");
    await upgradeVaultToFormatC(source.id, "test", "mobile");
    const data = () =>
        new Uint8Array(
            Buffer.from(fs.readFileSync(filePath, "utf8").slice(SIGNATURE_C.length), "base64")
        );
    const before = await v3.openContainer(data(), { type: "password", password: "test" });
    await source.changeMasterPassword("test", "n3w-password");
    expect(data()[4]).toBe(2);
    const after = await v3.openContainer(data(), { type: "password", password: "n3w-password" });
    expect(after.linkedKeyIds).toEqual([before.linkKeyId, after.linkKeyId]);
});
