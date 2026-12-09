import http from "http";
import { AddressInfo } from "net";
import { createDropboxAuthRequest, dropboxStateMatches, exchangeDropboxCode } from "buttercup";
import { openExternalSafely } from "../library/external";
import { logInfo, logWarn } from "../library/log";
import { DROPBOX_APP_KEY, DROPBOX_REDIRECT_PORT, DROPBOX_REDIRECT_URI } from "../../shared/symbols";

const AUTH_TIMEOUT = 5 * 60 * 1000;
const REDIRECT_PATH = new URL(DROPBOX_REDIRECT_URI).pathname;

export interface DropboxSignIn {
    token: string;
    refreshToken: string;
    appKey: string;
}

const PAGE = (message: string) =>
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>ButtercuPQ</title></head>` +
    `<body style="font-family:sans-serif;padding:3em"><p>${message}</p></body></html>`;

let __pending: Promise<DropboxSignIn | null> = null;
let __cancel: () => void = null;

/**
 * Dropbox sign-in (audit 2026-12-08, findings 4 and 10): PKCE in the system
 * browser, redirect to a one-shot listener on the loopback interface that
 * accepts a single request with the expected state, then closes. No client
 * secret, no token in a URL, nothing goes through a third-party domain.
 */
export function signInToDropbox(): Promise<DropboxSignIn | null> {
    if (!DROPBOX_APP_KEY) {
        return Promise.reject(new Error("This build has no Dropbox app key configured"));
    }
    // One attempt at a time: a second click joins the running one
    if (!__pending) {
        __pending = runSignIn().finally(() => {
            __pending = null;
        });
    }
    return __pending;
}

async function runSignIn(): Promise<DropboxSignIn | null> {
    const request = createDropboxAuthRequest({
        appKey: DROPBOX_APP_KEY,
        redirectUri: DROPBOX_REDIRECT_URI
    });
    const servers: http.Server[] = [];
    let finish: (code: string | null) => void;
    const codePromise = new Promise<string | null>((resolve) => {
        finish = resolve;
    });
    __cancel = () => finish(null);
    const handler = (req: http.IncomingMessage, res: http.ServerResponse) => {
        const url = new URL(req.url || "/", DROPBOX_REDIRECT_URI);
        if (req.method !== "GET" || url.pathname !== REDIRECT_PATH) {
            res.writeHead(404).end();
            return;
        }
        const state = url.searchParams.get("state");
        const code = url.searchParams.get("code");
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Referrer-Policy", "no-referrer");
        if (!dropboxStateMatches(request.state, state)) {
            // Not our sign-in: ignore it, keep waiting for the real one
            logWarn("Dropbox sign-in: ignored a callback with a wrong state");
            res.writeHead(400).end(PAGE("This sign-in link is not valid."));
            return;
        }
        if (!code) {
            res.writeHead(200).end(PAGE("Dropbox access was not granted. You can close this tab."));
            finish(null);
            return;
        }
        res.writeHead(200).end(
            PAGE("Signed in to Dropbox. You can close this tab and return to ButtercuPQ.")
        );
        finish(code);
    };
    // "localhost" may resolve to either loopback address: listen on both
    for (const host of ["127.0.0.1", "::1"]) {
        const server = http.createServer(handler);
        try {
            await new Promise<void>((resolve, reject) => {
                server.once("error", reject);
                server.listen(DROPBOX_REDIRECT_PORT, host, () => resolve());
            });
            const { address } = server.address() as AddressInfo;
            logInfo(`Dropbox sign-in: waiting on ${address}:${DROPBOX_REDIRECT_PORT}`);
            servers.push(server);
        } catch (err) {
            server.close();
            if (host === "127.0.0.1") {
                servers.forEach((s) => s.close());
                throw new Error(
                    `Dropbox sign-in needs local port ${DROPBOX_REDIRECT_PORT}, which is in use`
                );
            }
        }
    }
    const timer = setTimeout(() => finish(null), AUTH_TIMEOUT);
    try {
        await openExternalSafely(request.url);
        const code = await codePromise;
        if (!code) {
            logInfo("Dropbox sign-in: cancelled or timed out");
            return null;
        }
        const tokens = await exchangeDropboxCode({
            appKey: DROPBOX_APP_KEY,
            code,
            codeVerifier: request.codeVerifier,
            redirectUri: DROPBOX_REDIRECT_URI
        });
        if (!tokens.refreshToken) throw new Error("Dropbox did not return a refresh token");
        logInfo("Dropbox sign-in: complete");
        return {
            token: tokens.accessToken,
            refreshToken: tokens.refreshToken,
            appKey: DROPBOX_APP_KEY
        };
    } finally {
        __cancel = null;
        clearTimeout(timer);
        servers.forEach((server) => {
            server.close();
            server.closeAllConnections?.();
        });
    }
}

/** Cancel a running sign-in (e.g. the dialog was closed) */
export function cancelDropboxSignIn(): void {
    if (__cancel) __cancel();
}
