import { randomInt, timingSafeEqual } from "node:crypto";

export const PAIRING_CODE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/**
 * Generate a pairing code using a CSPRNG (uniform over the alphabet).
 * 12 chars over 36 symbols ~= 62 bits.
 */
export function generatePairingCode(length: number): string {
    let code = "";
    while (code.length < length) {
        code = `${code}${PAIRING_CODE_CHARS[randomInt(PAIRING_CODE_CHARS.length)]}`;
    }
    return code;
}

/**
 * Constant-time string comparison (length is not hidden).
 */
export function safeCompare(expected: string, actual: unknown): boolean {
    if (typeof actual !== "string") return false;
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(actual, "utf8");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
}
