import path from "path";
import fs from "fs/promises";
import zlib from "zlib";
import { dialog } from "electron";
import { Layerr } from "layerr";
import { argon2id } from "hash-wasm";
import { v3 } from "iocane";
import {
    Credentials,
    FormatCHooks,
    FormatCKdfParams,
    FormatCVaultRecord,
    VaultFormatID,
    VaultSourceID,
    VaultSourceStatus,
    setFormatCHooks
} from "buttercup";
import { getConfigValue, getVaultSettings, setConfigValue } from "./config";
import { VAULTS_BACKUP_PATH, getVaultCacheStorage } from "./storage";
import { getMainWindow } from "./windows";
import { getVaultManager } from "./buttercup";
import { logErr, logInfo, logWarn } from "../library/log";
import { naiveClone } from "../../shared/library/clone";
import { t } from "../../shared/i18n/trans";
import { FORMAT_C_WEAK_BACKUP_DAYS } from "../../shared/symbols";

export type FormatCProfile = "standard" | "mobile";

const FORMAT_C_SIGNATURE = "b~>buttercup/c";

const WEAK_BACKUP_DAYS = FORMAT_C_WEAK_BACKUP_DAYS;
const DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------- Argon2

/**
 * Use hash-wasm for Argon2id in the main process (several times faster than
 * the pure-JS default at 256 MiB). iocane runs known-answer self-tests before
 * accepting it, and keeps the default on failure.
 */
export async function installFastArgon2(): Promise<void> {
    try {
        await v3.setArgon2idImplementation((password, salt, { m, t: passes, p }) =>
            argon2id({
                password,
                salt,
                iterations: passes,
                memorySize: m,
                parallelism: p,
                hashLength: 32,
                outputType: "binary"
            })
        );
        logInfo("Argon2id: using hash-wasm backend");
    } catch (err) {
        logErr("Argon2id: hash-wasm backend failed its self-test, using default", err);
    }
}

// ----------------------------------------------------------------- hooks

const __warnedRollbacks = new Set<string>();
let __kdfProfileOverride: FormatCKdfParams | null = null;

async function getRecords(): Promise<Record<string, FormatCVaultRecord>> {
    return naiveClone((await getConfigValue("formatCRecords")) || {});
}

function describeKdf(kdf: FormatCKdfParams): string {
    return t("format-c.kdf-summary", {
        memory: Math.round(kdf.m / 1024),
        passes: kdf.t,
        lanes: kdf.p
    });
}

async function confirmKdf({
    kdf,
    reason,
    previous
}: {
    kdf: FormatCKdfParams;
    reason: "device-limit" | "increased";
    previous: FormatCKdfParams | null;
}): Promise<boolean> {
    const detail =
        reason === "increased" && previous
            ? t("format-c.kdf-increased-detail", {
                  current: describeKdf(kdf),
                  previous: describeKdf(previous)
              })
            : t("format-c.kdf-limit-detail", { current: describeKdf(kdf) });
    const options = {
        type: "warning" as const,
        buttons: [t("format-c.kdf-cancel"), t("format-c.kdf-continue")],
        defaultId: 0,
        cancelId: 0,
        title: t("format-c.kdf-title"),
        message: t("format-c.kdf-title"),
        detail
    };
    const win = getMainWindow();
    const { response } = win
        ? await dialog.showMessageBox(win, options)
        : await dialog.showMessageBox(options);
    const accepted = response === 1;
    logWarn(
        `Format C: unusual KDF parameters (${reason}) ${accepted ? "accepted" : "refused"} by user`
    );
    return accepted;
}

async function warnRollback({
    fileId,
    seq,
    lastSeq
}: {
    fileId: string;
    seq: number;
    lastSeq: number;
}) {
    logWarn(`Format C: vault ${fileId} rolled back (save ${seq}, previously saw ${lastSeq})`);
    const key = `${fileId}:${seq}`;
    if (__warnedRollbacks.has(key)) return;
    __warnedRollbacks.add(key);
    const options = {
        type: "warning" as const,
        buttons: [t("format-c.rollback-ok")],
        title: t("format-c.rollback-title"),
        message: t("format-c.rollback-title"),
        detail: t("format-c.rollback-detail", { seq, lastSeq })
    };
    const win = getMainWindow();
    // Not awaited: warn without blocking the open (decision: "warn on rollback")
    (win ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options)).catch((err) =>
        logErr("Failed showing rollback warning", err)
    );
}

// ------------------------------------------------------------ format pins

type FormatCPins = Record<string, { fileId: string; pinnedAt: number }>;

async function getPins(): Promise<FormatCPins> {
    return naiveClone((await getConfigValue("formatCPins")) || {});
}

async function setPin(sourceID: VaultSourceID, fileId: string): Promise<void> {
    const pins = await getPins();
    pins[sourceID] = { fileId, pinnedAt: pins[sourceID]?.pinnedAt ?? Date.now() };
    await setConfigValue("formatCPins", pins);
}

export async function removeFormatCPin(sourceID: VaultSourceID): Promise<void> {
    const pins = await getPins();
    if (!pins[sourceID]) return;
    delete pins[sourceID];
    await setConfigValue("formatCPins", pins);
}

async function confirmReplacedFile(): Promise<boolean> {
    const options = {
        type: "warning" as const,
        buttons: [t("format-c.pin-cancel"), t("format-c.pin-continue")],
        defaultId: 0,
        cancelId: 0,
        title: t("format-c.pin-title"),
        message: t("format-c.pin-title"),
        detail: t("format-c.pin-detail")
    };
    const win = getMainWindow();
    const { response } = win
        ? await dialog.showMessageBox(win, options)
        : await dialog.showMessageBox(options);
    return response === 1;
}

/**
 * A vault seen in format C stays format C: refuse it if its file now reads
 * as an older format (an old client saved over it, or an old copy was
 * restored), and ask if it became a different format-C file.
 */
async function checkLoadedVault({
    sourceID,
    formatID,
    fileId
}: {
    sourceID: string;
    formatID: VaultFormatID;
    fileId: string | null;
}): Promise<void> {
    const pin = (await getPins())[sourceID];
    if (formatID !== VaultFormatID.C) {
        if (pin) {
            logWarn(`Format C: vault ${sourceID} now reads as format ${formatID}: refused`);
            throw new Layerr(
                { info: { code: "FORMAT_DOWNGRADE" } },
                t("format-c.error.downgraded")
            );
        }
        return;
    }
    if (pin && fileId && pin.fileId !== fileId) {
        logWarn(`Format C: vault ${sourceID} has a different file id`);
        if (!(await confirmReplacedFile())) {
            throw new Layerr({ info: { code: "FORMAT_C_REPLACED" } }, t("format-c.error.replaced"));
        }
    }
    if (fileId && (!pin || pin.fileId !== fileId)) {
        await setPin(sourceID, fileId);
    }
}

/**
 * Translate format-C errors from an unlock/save for the user (they come
 * wrapped by core). Returns null for other errors.
 */
export function describeFormatCError(err: Error): string | null {
    const { code } = Layerr.info(err) as { code?: string };
    switch (code) {
        case "KEY_EPOCH_REPLAYED":
            return t("format-c.error.epoch-replayed");
        case "FORMAT_DOWNGRADE":
            return t("format-c.error.downgraded");
        case "FORMAT_C_REPLACED":
            return t("format-c.error.replaced");
        case "FORMAT_C_NO_SESSION":
            return t("format-c.error.no-session");
        default:
            return null;
    }
}

// --------------------------------------------------------- weak backups

function isWeakVaultBackup(content: string): boolean {
    return content.indexOf(FORMAT_C_SIGNATURE) !== 0;
}

async function backupDirsFor(sourceID: VaultSourceID): Promise<string[]> {
    const dirs = [path.join(VAULTS_BACKUP_PATH, sourceID)];
    try {
        const settings = await getVaultSettings(sourceID);
        if (typeof settings?.localBackupLocation === "string" && settings.localBackupLocation) {
            dirs.push(
                path.resolve(VAULTS_BACKUP_PATH, path.join(settings.localBackupLocation, sourceID))
            );
        }
    } catch (err) {
        // no settings: default location only
    }
    return [...new Set(dirs)];
}

/**
 * Delete backups in an older (weaker) format of vaults that moved to format C
 * more than WEAK_BACKUP_DAYS ago: they can be attacked offline with the old,
 * cheaper KDF. Format-C backups are kept.
 */
export async function cleanupWeakBackups(now: number = Date.now()): Promise<number> {
    const pins = await getPins();
    let removed = 0;
    for (const [sourceID, pin] of Object.entries(pins)) {
        if (now - pin.pinnedAt < WEAK_BACKUP_DAYS * DAY_MS) continue;
        for (const dir of await backupDirsFor(sourceID)) {
            let names: string[] = [];
            try {
                names = await fs.readdir(dir);
            } catch (err) {
                continue;
            }
            for (const name of names.filter((n) => /\.bcup$/i.test(n))) {
                const file = path.join(dir, name);
                try {
                    const head = (await fs.readFile(file, "utf8")).slice(0, 32);
                    if (!isWeakVaultBackup(head)) continue;
                    await fs.rm(file);
                    removed += 1;
                    logInfo(`Format C: removed weaker-format backup ${file}`);
                } catch (err) {
                    logErr(`Format C: failed removing backup ${file}`, err);
                }
            }
        }
    }
    return removed;
}

function buildHooks(): FormatCHooks {
    return {
        kdfProfile: __kdfProfileOverride || v3.ARGON2_PROFILES.standard,
        maxKdf: v3.DEVICE_KDF_LIMITS.desktop,
        getVaultRecord: async (fileId: string) => (await getRecords())[fileId] || null,
        setVaultRecord: async (fileId: string, record: FormatCVaultRecord) => {
            const records = await getRecords();
            records[fileId] = record;
            await setConfigValue("formatCRecords", records);
        },
        confirmKdf,
        onRollback: warnRollback,
        checkLoadedVault,
        // Each rekey links to the previous key epoch (iocane/3 format v2), so a
        // replayed epoch this device skipped is refused (audit finding 6, R3).
        // Only desktop 2.30+ and mobile 2.8.0-pq+ open a vault after that.
        writeEpochLinks: true
    };
}

export function initialiseFormatC(): void {
    setFormatCHooks(buildHooks());
    cleanupWeakBackups().catch((err) => logErr("Format C: backup cleanup failed", err));
}

// --------------------------------------------------------------- upgrade

function backupFilename(): string {
    const date = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `pre-format-c_${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(
        date.getHours()
    )}-${pad(date.getMinutes())}-${pad(date.getSeconds())}_${date.getTime()}.bcup`;
}

/**
 * Upgrade an unlocked vault to format C (iocane/3). One way. Steps:
 * 1. check the password against the stored vault (nothing changes if wrong)
 * 2. pull remote changes
 * 3. back up the vault in its current format (same password opens it)
 * 4. convert and write with the chosen Argon2 profile
 * 5. re-open the written file with the password (full Argon2 path) and
 *    check it holds this vault
 */
export async function upgradeVaultToFormatC(
    sourceID: VaultSourceID,
    password: string,
    profile: FormatCProfile
): Promise<{ backupPath: string }> {
    const source = getVaultManager().getSourceForID(sourceID);
    if (!source || source.status !== VaultSourceStatus.Unlocked) {
        throw new Error(t("format-c.error.not-unlocked"));
    }
    const Format = source.vault.format.getFormat();
    if (Format.getFormatID() === VaultFormatID.C) {
        throw new Error(t("format-c.error.already-c"));
    }
    if (profile !== "standard" && profile !== "mobile") {
        throw new Error("Invalid Argon2 profile");
    }
    // 1. Password check against what is stored
    try {
        await source._datasource.load(Credentials.fromPassword(password));
    } catch (err) {
        logWarn(`Format C upgrade: password check failed for ${sourceID}`);
        throw new Error(t("format-c.error.wrong-password"));
    }
    // 2. Pull remote changes so the write doesn't drop them
    await source.update();
    // 3. Backup in the current format
    const backupDir = path.join(VAULTS_BACKUP_PATH, sourceID);
    const backupPath = path.join(backupDir, backupFilename());
    const legacyContent: string = await Format.encodeRaw(
        source.vault.format.history,
        source._credentials as Credentials
    );
    // Owner-only: it is as weak as the old format; removed after WEAK_BACKUP_DAYS
    await fs.mkdir(backupDir, { recursive: true, mode: 0o700 });
    await fs.writeFile(backupPath, legacyContent, { mode: 0o600 });
    logInfo(`Format C upgrade: backup written: ${backupPath}`);
    // 4. Convert + write, capturing the written content
    let written: string | null = null;
    const captureContent = ({ content }: { content: string }) => {
        written = content;
    };
    source._datasource.on("encryptedContent", captureContent);
    __kdfProfileOverride = v3.ARGON2_PROFILES[profile];
    setFormatCHooks(buildHooks());
    try {
        await source.convert(VaultFormatID.C);
        await source.write();
    } catch (err) {
        logErr(`Format C upgrade: write failed for ${sourceID}`, err);
        // Drop the converted in-memory vault: re-reads the (unchanged) file on unlock
        await source.lock().catch(() => {});
        throw new Error(t("format-c.error.write-failed", { backup: backupPath }));
    } finally {
        source._datasource.off("encryptedContent", captureContent);
        __kdfProfileOverride = null;
        setFormatCHooks(buildHooks());
    }
    // 5. Verify with the password (independent of the cached session)
    try {
        if (typeof written !== "string" || written.indexOf(FORMAT_C_SIGNATURE) !== 0) {
            throw new Error("Written content is not a format C vault");
        }
        const container = new Uint8Array(
            Buffer.from(written.slice(FORMAT_C_SIGNATURE.length), "base64")
        );
        const opened = await v3.openContainer(
            container,
            { type: "password", password },
            { maxKdf: v3.DEVICE_KDF_LIMITS.desktop, expectedContentType: "buttercup-vault" }
        );
        const history = zlib.gunzipSync(Buffer.from(opened.plaintext)).toString("utf8");
        const vaultID = JSON.parse(history.split("\n")[0]).id;
        if (vaultID !== source.vault.id) {
            throw new Error("Written vault has a different ID");
        }
        // From now on this vault must stay format C
        await setPin(sourceID, opened.fileId);
        // Replace the offline copy (still the old format) with the new file
        // (core's storeSourceOfflineCopy key)
        await getVaultCacheStorage().setValue(`bcup_archivecache_${sourceID}`, written);
    } catch (err) {
        logErr(`Format C upgrade: verification failed for ${sourceID}`, err);
        throw new Error(t("format-c.error.verify-failed", { backup: backupPath }));
    }
    logInfo(`Format C upgrade complete: ${sourceID} (${profile})`);
    return { backupPath };
}
