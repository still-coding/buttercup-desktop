// Security review 2026-12-11, findings 5 and 6
const mockReadClipboardText = jest.fn();
const mockClearClipboard = jest.fn(async () => undefined);
jest.mock("../library/secureClipboard", () => ({
    readClipboardText: () => mockReadClipboardText(),
    clearClipboard: () => mockClearClipboard()
}));
jest.mock("../library/log", () => ({ logInfo: jest.fn(), logErr: jest.fn() }));
jest.mock("./config", () => ({
    getConfigValue: jest.fn(async () => ({ autoClearClipboard: 15 }))
}));

import { clearClipboardOnQuit, restartAutoClearClipboardTimer } from "./autoClearClipboard";

describe("auto clear clipboard", () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockReadClipboardText.mockReset();
        mockClearClipboard.mockClear();
    });
    afterEach(() => jest.useRealTimers());

    async function elapse() {
        await jest.advanceTimersByTimeAsync(15000);
    }

    it("clears when the clipboard still holds the secret", async () => {
        mockReadClipboardText.mockResolvedValue("secret");
        await restartAutoClearClipboardTimer("secret");
        await elapse();
        expect(mockClearClipboard).toHaveBeenCalledTimes(1);
    });

    it("keeps something else the user copied later", async () => {
        mockReadClipboardText.mockResolvedValue("other text");
        await restartAutoClearClipboardTimer("secret");
        await elapse();
        expect(mockClearClipboard).not.toHaveBeenCalled();
    });

    it("clears when the clipboard can't be read", async () => {
        mockReadClipboardText.mockResolvedValue(null);
        await restartAutoClearClipboardTimer("secret");
        await elapse();
        expect(mockClearClipboard).toHaveBeenCalledTimes(1);
    });

    it("clears a pending secret on quit, once", async () => {
        mockReadClipboardText.mockResolvedValue("secret");
        await restartAutoClearClipboardTimer("secret");
        await clearClipboardOnQuit();
        expect(mockClearClipboard).toHaveBeenCalledTimes(1);
        await elapse();
        await clearClipboardOnQuit();
        expect(mockClearClipboard).toHaveBeenCalledTimes(1);
    });
});
