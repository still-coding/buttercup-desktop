import { PAIRING_CODE_CHARS, generatePairingCode, safeCompare } from "./pairing";

test("alphabet has no duplicate characters", () => {
    expect(new Set(PAIRING_CODE_CHARS).size).toBe(PAIRING_CODE_CHARS.length);
    expect(PAIRING_CODE_CHARS.length).toBe(36);
});

test("generates codes of the requested length from the alphabet", () => {
    for (let i = 0; i < 200; i += 1) {
        const code = generatePairingCode(12);
        expect(code).toHaveLength(12);
        expect(code).toMatch(/^[A-Z0-9]{12}$/);
    }
});

test("codes are not repeated", () => {
    const codes = new Set(Array.from({ length: 1000 }, () => generatePairingCode(12)));
    expect(codes.size).toBe(1000);
});

test("covers the whole alphabet", () => {
    const seen = new Set(Array.from({ length: 200 }, () => generatePairingCode(12)).join(""));
    expect(seen.size).toBe(36);
});

test("safeCompare", () => {
    expect(safeCompare("ABC123", "ABC123")).toBe(true);
    expect(safeCompare("ABC123", "ABC124")).toBe(false);
    expect(safeCompare("ABC123", "ABC12")).toBe(false);
    expect(safeCompare("ABC123", undefined)).toBe(false);
    expect(safeCompare("ABC123", 123456 as unknown)).toBe(false);
});
