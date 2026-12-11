import { spawn } from "child_process";
import { existsSync } from "fs";
import path from "path";
import { clipboard } from "electron";
import { logErr } from "./log";

// Windows keeps a clipboard history (Win+V) and can sync it to the user's
// Microsoft account. Text written with these extra formats is left out of
// both, and out of clipboard monitors (audit 2026-12-08, W1). Electron can't
// put them next to text, so a .NET DataObject is built in PowerShell. The text
// goes in through stdin (base64), never on the command line.
const WINDOWS_SCRIPT = [
    "$ErrorActionPreference = 'Stop'",
    "Add-Type -AssemblyName System.Windows.Forms",
    "$text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()))",
    "$data = New-Object System.Windows.Forms.DataObject",
    "$data.SetData([System.Windows.Forms.DataFormats]::UnicodeText, $text)",
    "foreach ($format in 'ExcludeClipboardContentFromMonitorProcessing', 'CanIncludeInClipboardHistory', 'CanUploadToCloudClipboard') {",
    "    $data.SetData($format, (New-Object System.IO.MemoryStream(,[byte[]](0, 0, 0, 0))))",
    "}",
    "[System.Windows.Forms.Clipboard]::SetDataObject($data, $true, 5, 50)"
].join("\n");

// Linux clipboard history managers (KDE Klipper, CopyQ, and others) skip a
// copy that also offers "x-kde-passwordManagerHint" = "secret", as copies from
// KeePassXC do. Electron can't add that format on Linux; on Wayland,
// wl-clipboard's "wl-copy --sensitive" does. X11 gets a plain copy for now.
const WL_COPY_PATHS = ["/usr/bin/wl-copy", "/bin/wl-copy", "/usr/local/bin/wl-copy"];
let wlCopySensitive: string | null | undefined;

const TIMEOUT = 10000;

/**
 * Full path to the system PowerShell. A bare "powershell.exe" may be looked
 * up in the working folder first (the user-writable install folder), which
 * would hand the copied password to a planted program (re-check R4).
 */
function getPowerShellPath(): string {
    const root = process.env.SystemRoot || process.env.windir || "C:\\Windows";
    const exe = path.win32.join(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
    if (!path.win32.isAbsolute(exe) || !existsSync(exe)) {
        throw new Error(`System PowerShell not found: ${exe}`);
    }
    return exe;
}

function writeWindowsExcluded(text: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const child = spawn(
            getPowerShellPath(),
            [
                "-NoProfile",
                "-NonInteractive",
                "-STA",
                "-ExecutionPolicy",
                "Bypass",
                "-EncodedCommand",
                Buffer.from(WINDOWS_SCRIPT, "utf16le").toString("base64")
            ],
            { windowsHide: true, stdio: ["pipe", "ignore", "pipe"] }
        );
        let stderr = "";
        const timer = setTimeout(() => {
            child.kill();
            reject(new Error("Clipboard helper timed out"));
        }, TIMEOUT);
        child.stderr.on("data", (chunk) => {
            stderr += chunk.toString();
        });
        child.on("error", (err) => {
            clearTimeout(timer);
            reject(err);
        });
        child.on("exit", (code) => {
            clearTimeout(timer);
            if (code === 0) resolve();
            else reject(new Error(`Clipboard helper failed (${code}): ${stderr.slice(0, 200)}`));
        });
        child.stdin.end(Buffer.from(text, "utf8").toString("base64"));
    });
}

/**
 * wl-copy from a fixed system folder (not looked up on PATH) whose version has
 * --sensitive, or null. Checked once.
 */
function getWlCopy(): Promise<string | null> {
    if (wlCopySensitive !== undefined) return Promise.resolve(wlCopySensitive);
    const exe = WL_COPY_PATHS.find((p) => existsSync(p));
    if (!exe) {
        wlCopySensitive = null;
        logErr("wl-copy not found: copied secrets may appear in clipboard history");
        return Promise.resolve(null);
    }
    return new Promise((resolve) => {
        const child = spawn(exe, ["--help"], {
            env: getHelperEnv(),
            stdio: ["ignore", "pipe", "pipe"]
        });
        let out = "";
        child.stdout.on("data", (chunk) => (out += chunk.toString()));
        child.stderr.on("data", (chunk) => (out += chunk.toString()));
        const done = () => {
            wlCopySensitive = out.includes("--sensitive") ? exe : null;
            if (!wlCopySensitive)
                logErr(
                    "wl-copy has no --sensitive: copied secrets may appear in clipboard history"
                );
            resolve(wlCopySensitive);
        };
        child.on("error", done);
        child.on("close", done);
    });
}

/** Only what wl-copy needs: no AppImage library paths or other app variables */
function getHelperEnv(): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = { PATH: "/usr/bin:/bin" };
    for (const key of ["WAYLAND_DISPLAY", "XDG_RUNTIME_DIR", "LANG"]) {
        if (process.env[key]) env[key] = process.env[key];
    }
    return env;
}

/** Run a wl-clipboard tool next to wl-copy; resolves with its stdout */
function runWl(exe: string, args: Array<string>, input?: string): Promise<string> {
    return new Promise((resolve, reject) => {
        const child = spawn(exe, args, {
            env: getHelperEnv(),
            stdio: [input === undefined ? "ignore" : "pipe", "pipe", "ignore"]
        });
        let out = "";
        const timer = setTimeout(() => {
            child.kill();
            reject(new Error(`${path.basename(exe)} timed out`));
        }, TIMEOUT);
        child.stdout.on("data", (chunk) => (out += chunk.toString()));
        child.on("error", (err) => {
            clearTimeout(timer);
            reject(err);
        });
        child.on("close", (code) => {
            clearTimeout(timer);
            if (code === 0) resolve(out);
            else reject(new Error(`${path.basename(exe)} failed (${code})`));
        });
        if (input !== undefined) child.stdin.end(input);
    });
}

/**
 * The app's window may run through XWayland, where Electron's clipboard can
 * lag behind the Wayland one: once a secret went through wl-copy, read and
 * clear it with wl-clipboard too.
 */
let usedWayland = false;

/**
 * The clipboard's text, or null when it can't be read (callers clearing a
 * secret must then clear anyway: security review 2026-12-11, finding 5).
 */
export async function readClipboardText(): Promise<string | null> {
    if (usedWayland && wlCopySensitive) {
        const wlPaste = path.join(path.dirname(wlCopySensitive), "wl-paste");
        if (!existsSync(wlPaste)) return null;
        try {
            return await runWl(wlPaste, ["--no-newline"]);
        } catch (err) {
            // An empty clipboard also lands here (wl-paste exits with an
            // error): clearing it again does no harm
            return null;
        }
    }
    return clipboard.readText();
}

export async function clearClipboard(): Promise<void> {
    if (usedWayland && wlCopySensitive) {
        try {
            await runWl(wlCopySensitive, ["--clear"]);
        } catch (err) {
            logErr("wl-copy --clear failed", err);
        }
    }
    clipboard.clear();
}

function writeWaylandSensitive(exe: string, text: string): Promise<void> {
    return new Promise((resolve, reject) => {
        // wl-copy reads the text from stdin, then stays in the background to
        // serve it until something else is copied (as the auto-clear does)
        const child = spawn(exe, ["--sensitive", "--type", "text/plain;charset=utf-8"], {
            env: getHelperEnv(),
            stdio: ["pipe", "ignore", "ignore"]
        });
        const timer = setTimeout(() => {
            child.kill();
            reject(new Error("wl-copy timed out"));
        }, TIMEOUT);
        child.on("error", (err) => {
            clearTimeout(timer);
            reject(err);
        });
        child.on("exit", (code) => {
            clearTimeout(timer);
            if (code === 0) resolve();
            else reject(new Error(`wl-copy failed (${code})`));
        });
        child.stdin.end(text);
    });
}

/** Copy text that may be secret (passwords, usernames, notes) */
export async function writeSecretToClipboard(text: string): Promise<void> {
    if (process.platform === "win32") {
        try {
            await writeWindowsExcluded(text);
            if ((await clipboard.readText()) === text) return;
            logErr("Clipboard helper wrote something else: using plain copy");
        } catch (err) {
            logErr("Clipboard helper failed: using plain copy", err);
        }
    } else if (process.platform === "linux" && process.env.WAYLAND_DISPLAY) {
        try {
            const exe = await getWlCopy();
            if (exe) {
                await writeWaylandSensitive(exe, text);
                usedWayland = true;
                if ((await readClipboardText()) === text) return;
                usedWayland = false;
                logErr("wl-copy wrote something else: using plain copy");
            }
        } catch (err) {
            logErr("wl-copy failed: using plain copy", err);
        }
    }
    clipboard.writeText(text);
}
