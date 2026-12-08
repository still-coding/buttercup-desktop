import fs from "fs";
import path from "path";
import { StorageInterface } from "buttercup";
import { ChannelQueue } from "@buttercup/channel-queue";
import pify from "pify";
import { naiveClone } from "../../shared/library/clone";

const mkdir = pify(fs.mkdir);
const readFile = pify(fs.readFile);
const rename = pify(fs.rename);
const unlink = pify(fs.unlink);
const writeFile = pify(fs.writeFile);

export class FileStorage extends StorageInterface {
    _queue: ChannelQueue = null;
    _path: string;

    constructor(filePath: string) {
        super();
        this._path = filePath;
        this._queue = new ChannelQueue();
    }

    async getAllKeys(): Promise<Array<string>> {
        const data = await this._getContents();
        return Object.keys(data);
    }

    async getValue(name: string): Promise<any | null> {
        const data = await this._getContents();
        return typeof data[name] !== "undefined" ? data[name] : null;
    }

    async getValues(properties?: Array<string>): Promise<Record<string, unknown>> {
        const data = await this._getContents();
        if (!Array.isArray(properties)) {
            return { ...data };
        }
        const result = properties.reduce(
            (output, key) => ({
                ...output,
                [key]: data[key]
            }),
            {}
        );
        return naiveClone(result);
    }

    async removeKey(name: string): Promise<void> {
        return this._queue.channel("update").enqueue(async () => {
            const data = await this._getContents();
            delete data[name];
            await this._putContents(data);
        });
    }

    async setValue(name: string, value: any): Promise<void> {
        return this._queue.channel("update").enqueue(async () => {
            const data = await this._getContents();
            data[name] = value;
            await this._putContents(data);
        });
    }

    async setValues(values: Record<string, any>): Promise<void> {
        return this._queue.channel("update").enqueue(async () => {
            const data = await this._getContents();
            for (const key in values) {
                data[key] = values[key];
            }
            await this._putContents(data);
        });
    }

    async _getContents(): Promise<Object> {
        return this._queue.channel("io").enqueue(
            async () => {
                try {
                    const data = await readFile(this._path);
                    return JSON.parse(data);
                } catch (err) {
                    if (err.code === "ENOENT") {
                        // No file
                        return {};
                    }
                    // Other error
                    throw err;
                }
            },
            undefined,
            "read"
        );
    }

    async _putContents(data: Object): Promise<void> {
        return this._queue.channel("io").enqueue(async () => {
            // Owner-only, and never a half-written file: write a temporary
            // file next to it, then rename over (audit 2026-12-08, finding 11)
            await mkdir(path.dirname(this._path), { recursive: true, mode: 0o700 });
            const temporary = `${this._path}.${process.pid}.${Date.now()}.tmp`;
            await writeFile(temporary, JSON.stringify(data), { mode: 0o600, flag: "wx" });
            try {
                await rename(temporary, this._path);
            } catch (err) {
                await unlink(temporary).catch(() => {});
                if (err.code !== "EPERM" && err.code !== "EACCES") throw err;
                // Windows: the target is briefly locked (e.g. by a scanner)
                await writeFile(this._path, JSON.stringify(data), { mode: 0o600 });
            }
            // Tighten files created by earlier versions
            if (process.platform !== "win32") {
                await pify(fs.chmod)(this._path, 0o600).catch(() => {});
            }
        });
    }
}
