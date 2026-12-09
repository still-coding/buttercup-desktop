import { init } from "buttercup";
import { CSVImporter, LastPassImporter } from "@buttercup/importer";

beforeAll(() => {
    init();
});

describe("CSV import with csv-parse 7 (through the csv-parse/lib/sync shim)", () => {
    it("imports entries from a CSV file", async () => {
        const csv = "title,username,password,url\nBank,me,s3cret,https://bank.example\n";
        const vault = await new CSVImporter(csv, "Imported").export();
        const entry = vault.findEntriesByProperty("title", "Bank")[0];
        expect(entry.getProperty("username")).toBe("me");
        expect(entry.getProperty("password")).toBe("s3cret");
    });

    it("imports a LastPass export", async () => {
        const csv =
            "url,username,password,extra,name,grouping,fav\nhttps://a.example,alice,pw1,,A,Work,0\n";
        const vault = await new LastPassImporter(csv).export();
        expect(vault.findGroupsByTitle("Work")).toHaveLength(1);
        expect(vault.findEntriesByProperty("title", "A")[0].getProperty("password")).toBe("pw1");
    });

    it("does not let a crafted header touch object prototypes", async () => {
        const csv = "__proto__,title,password\npolluted,X,pw\n";
        await new CSVImporter(csv, "Imported").export().catch(() => null);
        expect(({} as any).polluted).toBeUndefined();
        expect((Object.prototype as any).polluted).toBeUndefined();
    });
});
