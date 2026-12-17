import { describe, expect, it } from "vitest";
import { csvCell, parseContactsCsv, spreadsheetSafe } from "../src/marketing/csv.js";

describe("CSV safety", () => {
  it("handles quotes and rejects malformed CSV and excessive rows", () => {
    expect(parseContactsCsv('phone,name\n+919876543210,"Asha, Patel"').rows[0].name).toBe("Asha, Patel");
    expect(() => parseContactsCsv('phone,name\n+919876543210,"broken')).toThrow();
    expect(() => parseContactsCsv(`phone\n${"+919876543210\n".repeat(5001)}`)).toThrow();
  });
  it("neutralises spreadsheet formulas and quotes exported cells", () => {
    for (const value of ["=1+1", "+SUM(A1)", "-1", "@cmd", "  =HYPERLINK(1)"]) expect(spreadsheetSafe(value)).toBe(`'${value}`);
    expect(csvCell('=1+"2"')).toBe('"\'=1+""2"""');
  });
});
