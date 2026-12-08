import fs from "fs";
import path from "path";
import rotate from "log-rotate";
import pify from "pify";
import { LOG_FILENAME, LOG_PATH } from "./storage";
import { getPortableExeDir, isPortable } from "../library/portability";

const appendFile = pify(fs.appendFile);
const mkdir = pify(fs.mkdir);

const LOG_RETENTION = 10;

export function getLogPath(): string {
    return isPortable() ? path.join(getPortableExeDir(), LOG_FILENAME) : LOG_PATH;
}

export async function initialise() {
    const logPath = getLogPath();
    await mkdir(path.dirname(logPath), { recursive: true, mode: 0o700 });
    if (process.platform !== "win32") {
        // Folders made by earlier versions were readable by everyone
        await fs.promises.chmod(path.dirname(logPath), 0o700).catch(() => {});
    }
    await new Promise<void>((resolve, reject) => {
        rotate(logPath, { count: LOG_RETENTION, compress: false }, (error) => {
            if (error) return reject(error);
            resolve();
        });
    });
}

export async function writeLines(lines: Array<string>): Promise<void> {
    const logPath = getLogPath();
    // Owner-only: logs name vaults, paths and servers (audit 2026-12-08, 11)
    await appendFile(logPath, `${lines.join("\n")}\n`, { mode: 0o600 });
}
