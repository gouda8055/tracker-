import { describe, expect, it } from "vitest";
import { guessMapping, normaliseMethod, parseAmount, parseDate, prepareRows } from "./import-parse";

describe("import parsing", () => {
  it("reads Indian-style dates", () => {
    expect(parseDate("08/12/2026")).toBe("2026-12-08");
    expect(parseDate("8-12-26")).toBe("2026-12-08");
    expect(parseDate("2026-12-08")).toBe("2026-12-08");
    expect(parseDate("08 Dec 2026")).toBe("2026-12-08");
    expect(parseDate("8-Dec-26")).toBe("2026-12-08");
    expect(parseDate(new Date(Date.UTC(2026, 11, 8)))).toBe("2026-12-08");
    expect(parseDate(46364)).toBe("2026-12-08"); // Excel serial number
    expect(parseDate("31/02/2026")).toBeNull();
    expect(parseDate("yesterday")).toBeNull();
  });

  it("reads amounts", () => {
    expect(parseAmount("₹1,25,000.50")).toBe(125000.5);
    expect(parseAmount("Rs 500")).toBe(500);
    expect(parseAmount(1250)).toBe(1250);
    expect(parseAmount("-50")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
  });

  it("maps payment methods", () => {
    expect(normaliseMethod("PhonePe")).toBe("UPI");
    expect(normaliseMethod("credit card")).toBe("Card");
    expect(normaliseMethod("NEFT")).toBe("Bank transfer");
    expect(normaliseMethod("Company card")).toBe("Company card");
    expect(normaliseMethod("")).toBe("Cash");
  });

  it("guesses columns from headers", () => {
    const m = guessMapping(["Txn Date", "Paid To", "Amount (INR)", "Mode", "Remarks", "UTR"]);
    expect(m).toMatchObject({ date: "Txn Date", vendor: "Paid To", amount: "Amount (INR)", payment_method: "Mode", notes: "Remarks", upi_ref: "UTR" });
  });

  it("prepares rows with errors and warnings", () => {
    const rows = [
      { D: "08/12/2026", A: "500", C: "Food", P: "Sample Project", N: "paid from 123456789012" },
      { D: "bad", A: "x", C: "", P: "", N: "" },
      { D: "09/12/2026", A: "100", C: "Snacks", P: "Unknown", N: "" },
    ];
    const out = prepareRows(rows, { date: "D", amount: "A", category: "C", project: "P", notes: "N" }, {
      categories: [{ id: "c1", name: "Food" }, { id: "c9", name: "Other" }],
      projects: [{ id: "p1", name: "Sample Project" }],
      defaultProjectId: "p2",
    });
    expect(out[0].values).toMatchObject({ date: "2026-12-08", amount_inr: 500, category_id: "c1", project_id: "p1", notes: "paid from XXXX9012", source: "import" });
    expect(out[1].values).toBeNull();
    expect(out[1].errors).toHaveLength(2);
    expect(out[2].values).toMatchObject({ category_id: "c9", project_id: "p2" });
    expect(out[2].warnings).toHaveLength(2);
  });
});
