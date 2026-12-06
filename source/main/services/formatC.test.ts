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
    }
}));
jest.mock("./storage", () => ({
    get VAULTS_BACKUP_PATH() {
        return require("path").join(mockTmpRoot, "backup");
    }
}));
jest.mock("./windows", () => ({ getMainWindow: () => null }));
jest.mock("./buttercup", () => ({ getVaultManager: () => mockManager }));
jest.mock("../library/log", () => ({ logErr: () => {}, logInfo: () => {}, logWarn: () => {} }));
jest.mock("../../shared/i18n/trans", () => ({
    t: (key: string, opts?: Record<string, any>) => (opts ? `${key} ${JSON.stringify(opts)}` : key)
}));

// eslint-disable-next-line import/first
import { initialiseFormatC, installFastArgon2, upgradeVaultToFormatC } from "./formatC";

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
    expect(mockConfig.formatCRecords[info.fileId]).toEqual({ seq: 0, kdf: TEST_KDF });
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
    const fileId = Object.keys(mockConfig.formatCRecords).find(
        (id) => mockConfig.formatCRecords[id].seq === 1
    );
    mockConfig.formatCRecords[fileId].kdf = { m: 19456, t: 2, p: 1 };
    const container = v3.inspectContainer(
        new Uint8Array(Buffer.from(v0.slice(SIGNATURE_C.length), "base64"))
    );
    expect(container.fileId).toBe(fileId);
    mockConfig.formatCRecords[fileId].kdf = { m: 19456, t: 1, p: 1 }; // pretend it used to be cheaper
    dialog.showMessageBox.mockClear();
    mockDialogResponses.push(0);
    await expect(source.unlock(Credentials.fromPassword("test"))).rejects.toThrow();
    expect(dialog.showMessageBox.mock.calls[0][0].title).toBe("format-c.kdf-title");
    mockDialogResponses.push(1);
    await source.unlock(Credentials.fromPassword("test"));
    expect(source.status).toBe("unlocked");
});
