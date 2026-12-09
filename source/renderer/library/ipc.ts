import type { InvokeChannel, ReceiveChannel, SendChannel } from "../../shared/ipcChannels";

interface Bridge {
    invoke(channel: InvokeChannel, ...args: Array<any>): Promise<any>;
    send(channel: SendChannel, ...args: Array<any>): void;
    on(channel: ReceiveChannel, listener: (...args: Array<any>) => void): () => void;
    once(channel: ReceiveChannel, listener: (...args: Array<any>) => void): void;
}

declare global {
    interface Window {
        bcup: Bridge;
    }
}

// Drop-in for the parts of Electron's ipcRenderer this window uses, over the
// preload bridge. Listeners get a placeholder event as their first argument,
// as before.
const NO_EVENT = Object.freeze({});

export const ipcRenderer = {
    invoke: (channel: InvokeChannel, ...args: Array<any>): Promise<any> =>
        window.bcup.invoke(channel, ...args),
    send: (channel: SendChannel, ...args: Array<any>): void => window.bcup.send(channel, ...args),
    on: (channel: ReceiveChannel, listener: (event: object, ...args: Array<any>) => void) =>
        window.bcup.on(channel, (...args) => listener(NO_EVENT, ...args)),
    once: (channel: ReceiveChannel, listener: (event: object, ...args: Array<any>) => void) =>
        window.bcup.once(channel, (...args) => listener(NO_EVENT, ...args))
};
