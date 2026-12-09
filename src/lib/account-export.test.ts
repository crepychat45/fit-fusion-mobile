import { describe, expect, it } from "vitest";
import { csvCell, exportCsv, escapeHtml, removeIdentifiers } from "./account-export";
describe("safe real exports", () => {
  it("neutralizes spreadsheet formula cells and quotes text", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("ordinary, text")).toBe('"ordinary, text"');
  });
  it("exports the supplied rows, including columns from different categories", () => {
    expect(exportCsv({ body: [{ weight_kg: 76.4 }], sets: [{ reps: 5 }] })).toBe('"category","weight_kg","reps"\r\n"body","76.4",""\r\n"sets","","5"');
  });
  it("escapes HTML and removes identifiers recursively without inventing values", () => {
    expect(escapeHtml('<script>"a"</script>')).toBe('&lt;script&gt;&quot;a&quot;&lt;/script&gt;');
    expect(removeIdentifiers({ user_id: "secret", sets: [{ id: "row", reps: 5 }] })).toEqual({ sets: [{ reps: 5 }] });
  });
});
