// Turning rows from a CSV/Excel file into expenses. Pure functions, unit-tested.

import { PAYMENT_METHODS, REIMBURSEMENT_STATUSES, type PaymentMethod, type ReimbursementStatus } from "@/lib/types";

export const IMPORT_FIELDS = [
  { key: "date", label: "Date", required: true, hints: ["date", "txn date", "transaction date", "paid on"] },
  { key: "amount", label: "Amount (₹)", required: true, hints: ["amount", "amount (inr)", "amount inr", "debit", "inr", "rs", "value", "total"] },
  { key: "vendor", label: "Vendor / paid to", required: false, hints: ["vendor", "paid to", "payee", "merchant", "to", "party", "description", "narration"] },
  { key: "category", label: "Category", required: false, hints: ["category", "type", "head"] },
  { key: "payment_method", label: "Payment method", required: false, hints: ["payment method", "method", "mode", "payment mode"] },
  { key: "project", label: "Project", required: false, hints: ["project", "client"] },
  { key: "notes", label: "Notes", required: false, hints: ["notes", "note", "remarks", "comment", "comments"] },
  { key: "gst_amount", label: "GST amount", required: false, hints: ["gst", "gst amount", "tax"] },
  { key: "gstin", label: "GSTIN", required: false, hints: ["gstin", "gst no", "gst number"] },
  { key: "upi_ref", label: "UTR / UPI ref", required: false, hints: ["utr", "upi ref", "upi reference", "ref no", "reference", "rrn"] },
  { key: "txn_id", label: "Transaction ID", required: false, hints: ["transaction id", "txn id", "order id"] },
  { key: "reimbursement_status", label: "Reimbursement", required: false, hints: ["reimbursement", "reimbursement status", "claim"] },
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number]["key"];
export type Mapping = Partial<Record<ImportField, string>>; // field → file column name

export const TEMPLATE_HEADERS = [
  "Date",
  "Amount",
  "Vendor",
  "Category",
  "Payment method",
  "Project",
  "Notes",
  "GST amount",
  "GSTIN",
  "UTR / UPI ref",
  "Transaction ID",
  "Reimbursement",
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Guesses which column of the file holds which field, from the header names. */
export function guessMapping(headers: string[]): Mapping {
  const map: Mapping = {};
  const taken = new Set<string>();
  for (const field of IMPORT_FIELDS) {
    const hints = [norm(field.label), ...field.hints.map(norm)];
    const exact = headers.find((h) => !taken.has(h) && hints.includes(norm(h)));
    const loose = exact ?? headers.find((h) => !taken.has(h) && hints.some((x) => x.length > 2 && norm(h).includes(x)));
    if (loose) {
      map[field.key] = loose;
      taken.add(loose);
    }
  }
  return map;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Accepts 08/12/2026, 08-12-2026, 2026-12-08, 08 Dec 2026, 8-Dec-26, or an Excel date. */
export function parseDate(value: unknown): string | null {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`;
  }
  if (typeof value === "number" && value > 20000 && value < 80000) {
    // Excel serial day number
    return parseDate(new Date(Date.UTC(1899, 11, 30) + value * 86400000));
  }
  const s = String(value ?? "").trim();
  if (!s) return null;
  const ok = (y: number, m: number, d: number) => {
    if (y < 100) y += 2000;
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d || y < 1990 || y > 2100) return null;
    return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  };
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return ok(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (m) return ok(+m[3], +m[2], +m[1]); // Indian order: day first
  m = s.match(/^(\d{1,2})[\s\-]([a-z]{3,9})[\s\-,]+(\d{2,4})$/i);
  if (m) {
    const month = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1;
    return month ? ok(+m[3], month, +m[1]) : null;
  }
  return null;
}

/** "₹1,25,000.50" / "Rs 500" / 1250 → number, or null. */
export function parseAmount(value: unknown): number | null {
  if (typeof value === "number") return value > 0 ? Math.round(value * 100) / 100 : null;
  const s = String(value ?? "").replace(/₹|rs\.?|inr|,|\s/gi, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

export function normaliseMethod(value: unknown): PaymentMethod {
  const s = String(value ?? "").toLowerCase();
  const exact = PAYMENT_METHODS.find((m) => m.toLowerCase() === s.trim());
  if (exact) return exact;
  if (/company/.test(s)) return "Company card";
  if (/upi|gpay|google pay|phonepe|paytm|bhim/.test(s)) return "UPI";
  if (/card|credit|debit|visa|master|rupay/.test(s)) return "Card";
  if (/neft|imps|rtgs|bank|transfer|net ?banking/.test(s)) return "Bank transfer";
  return "Cash";
}

export function normaliseReimbursement(value: unknown): ReimbursementStatus {
  const s = String(value ?? "").toLowerCase().trim();
  return REIMBURSEMENT_STATUSES.find((r) => r.toLowerCase() === s) ?? "Not claimable";
}

export type PreparedRow = {
  line: number; // row number in the file (header = 1)
  values: Record<string, unknown> | null; // ready to insert, or null if it has errors
  errors: string[];
  warnings: string[];
};

export function prepareRows(
  rows: Record<string, unknown>[],
  mapping: Mapping,
  ctx: {
    categories: { id: string; name: string }[];
    projects: { id: string; name: string }[];
    defaultProjectId: string;
  },
): PreparedRow[] {
  const get = (row: Record<string, unknown>, key: ImportField) => (mapping[key] ? row[mapping[key]!] : undefined);
  const text = (v: unknown) => {
    const s = v instanceof Date ? "" : String(v ?? "").trim();
    return s || null;
  };
  const byName = <T extends { id: string; name: string }>(list: T[], name: string | null) =>
    name ? list.find((x) => x.name.toLowerCase() === name.toLowerCase())?.id : undefined;
  const other = byName(ctx.categories, "Other") ?? null;

  return rows.map((row, i) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const date = parseDate(get(row, "date"));
    if (!date) errors.push(`Date “${text(get(row, "date")) ?? ""}” not understood (use DD/MM/YYYY)`);
    const amount = parseAmount(get(row, "amount"));
    if (amount === null) errors.push(`Amount “${text(get(row, "amount")) ?? ""}” is not a number above 0`);

    const categoryName = text(get(row, "category"));
    let category_id = byName(ctx.categories, categoryName) ?? null;
    if (categoryName && !category_id) {
      warnings.push(`Category “${categoryName}” not found → Other`);
      category_id = other;
    }

    const projectName = text(get(row, "project"));
    let project_id = byName(ctx.projects, projectName) ?? null;
    if (projectName && !project_id) warnings.push(`Project “${projectName}” not found`);
    project_id ??= ctx.defaultProjectId || null;

    const gstRaw = text(get(row, "gst_amount"));
    const gst_amount = gstRaw ? parseAmount(gstRaw) : null;
    if (gstRaw && gst_amount === null) warnings.push("GST amount ignored (not a number)");

    const gstin = text(get(row, "gstin"))?.toUpperCase().replace(/\s/g, "") ?? null;
    const notes = text(get(row, "notes"));
    // Never keep full bank account numbers
    const safeNotes = notes?.replace(/\b\d{9,18}\b/g, (n) => `XXXX${n.slice(-4)}`) ?? null;
    if (notes && safeNotes !== notes) warnings.push("Long number in notes shortened to last 4 digits");

    return {
      line: i + 2,
      errors,
      warnings,
      values: errors.length
        ? null
        : {
            date,
            amount_inr: amount,
            vendor: text(get(row, "vendor")),
            category_id,
            payment_method: normaliseMethod(get(row, "payment_method")),
            project_id,
            notes: safeNotes,
            gst_amount,
            gstin,
            upi_ref: text(get(row, "upi_ref")),
            txn_id: text(get(row, "txn_id")),
            reimbursement_status: normaliseReimbursement(get(row, "reimbursement_status")),
            source: "import",
          },
    };
  });
}
