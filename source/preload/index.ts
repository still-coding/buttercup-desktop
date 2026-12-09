import { contextBridge, ipcRenderer, IpcRendererEvent } from "electron";
import { INVOKE_CHANNELS, RECEIVE_CHANNELS, SEND_CHANNELS } from "../shared/ipcChannels";

// The only bridge between the sandboxed vault window and the main process
// (contextIsolation, no Node). Channels are fixed allow-lists; listeners never
// see the Electron event object (it carries `sender`, i.e. ipcRenderer).

const invokeChannels = new Set<string>(INVOKE_CHANNELS);
const sendChannels = new Set<string>(SEND_CHANNELS);
const receiveChannels = new Set<string>(RECEIVE_CHANNELS);

function check(allowed: Set<string>, channel: unknown): string {
    if (typeof channel !== "string" || !allowed.has(channel)) {
        throw new Error(`IPC channel not allowed: ${String(channel)}`);
    }
    return channel;
}

type Listener = (...args: Array<unknown>) => void;

contextBridge.exposeInMainWorld("bcup", {
    invoke: (channel: string, ...args: Array<unknown>) =>
        ipcRenderer.invoke(check(invokeChannels, channel), ...args),
    send: (channel: string, ...args: Array<unknown>) => {
        ipcRenderer.send(check(sendChannels, channel), ...args);
    },
    /** Returns a function that removes the listener */
    on: (channel: string, listener: Listener) => {
        const name = check(receiveChannels, channel);
        if (typeof listener !== "function") throw new Error("Listener must be a function");
        const wrapped = (_event: IpcRendererEvent, ...args: Array<unknown>) => listener(...args);
        ipcRenderer.on(name, wrapped);
        return () => {
            ipcRenderer.removeListener(name, wrapped);
        };
    },
    once: (channel: string, listener: Listener) => {
        const name = check(receiveChannels, channel);
        if (typeof listener !== "function") throw new Error("Listener must be a function");
        ipcRenderer.once(name, (_event: IpcRendererEvent, ...args: Array<unknown>) =>
            listener(...args)
        );
    }
});
