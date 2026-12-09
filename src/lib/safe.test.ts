import { describe, expect, it } from "vitest";
import { escapeLike, filterValue, safeHttpUrl, spreadsheetSafe } from "./safe";

describe("safety helpers", () => {
  it("escapes LIKE wildcards", () => {
    expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\");
  });

  it("quotes .or() filter values so they can't add conditions", () => {
    expect(filterValue("a,user_id.neq.x)")).toBe('"a,user_id.neq.x)"');
    expect(filterValue('say "hi"')).toBe('"say \\"hi\\""');
  });

  it("only allows http(s) links", () => {
    expect(safeHttpUrl("example.com")).toBe("https://example.com/");
    expect(safeHttpUrl("http://example.com/a")).toBe("http://example.com/a");
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("JaVaScRiPt:alert(1)")).toBeNull();
    expect(safeHttpUrl("data:text/html,<b>x</b>")).toBeNull();
    expect(safeHttpUrl("")).toBeNull();
  });

  it("neutralises spreadsheet formulas", () => {
    expect(spreadsheetSafe("=HYPERLINK(\"http://evil\")")).toBe("'=HYPERLINK(\"http://evil\")");
    expect(spreadsheetSafe("+91 98765 43210")).toBe("'+91 98765 43210");
    expect(spreadsheetSafe("Normal text")).toBe("Normal text");
    expect(spreadsheetSafe(-50)).toBe(-50);
  });
});
