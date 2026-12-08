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
    }
    clipboard.writeText(text);
}
