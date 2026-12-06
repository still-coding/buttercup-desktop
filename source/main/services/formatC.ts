import path from "path";
import fs from "fs/promises";
import zlib from "zlib";
import { dialog } from "electron";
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
import { getConfigValue, setConfigValue } from "./config";
import { VAULTS_BACKUP_PATH } from "./storage";
import { getMainWindow } from "./windows";
import { getVaultManager } from "./buttercup";
import { logErr, logInfo, logWarn } from "../library/log";
import { naiveClone } from "../../shared/library/clone";
import { t } from "../../shared/i18n/trans";

export type FormatCProfile = "standard" | "mobile";

const FORMAT_C_SIGNATURE = "b~>buttercup/c";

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
        onRollback: warnRollback
    };
}

export function initialiseFormatC(): void {
    setFormatCHooks(buildHooks());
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
    await fs.mkdir(backupDir, { recursive: true });
    await fs.writeFile(backupPath, legacyContent);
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
    } catch (err) {
        logErr(`Format C upgrade: verification failed for ${sourceID}`, err);
        throw new Error(t("format-c.error.verify-failed", { backup: backupPath }));
    }
    logInfo(`Format C upgrade complete: ${sourceID} (${profile})`);
    return { backupPath };
}
