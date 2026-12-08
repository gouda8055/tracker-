// Builds the project-wise Excel workbook in the browser with ExcelJS.
// Nothing is uploaded: the file is made on your device and downloaded.

import type { Workbook, Worksheet } from "exceljs";
import type { Category, Expense, Income, Project } from "@/lib/types";

/** ₹ with Indian grouping: ₹1,25,000.00 and ₹1,25,00,000.00 */
export const INR_FORMAT =
  '[>=10000000]"₹"##\\,##\\,##\\,##0.00;[>=100000]"₹"##\\,##\\,##0.00;"₹"#,##0.00';
const DATE_FORMAT = "DD-MMM-YYYY";

const FILL = {
  header: "FFEFE7DA",
  amber: "FFF6E3BF",
  red: "FFF2C9C2",
  total: "FFF7F2EA",
};

export type ExportInput = {
  projects: Pick<Project, "id" | "name" | "client_org" | "budget_inr">[];
  categories: Pick<Category, "id" | "name">[];
  events: { id: string; name: string }[];
  tagNames: (id: string) => string;
  expenses: Expense[];
  incomes: Income[] | null; // null = income not included
  expenseTags: Map<string, string[]>;
  warnPct: number;
};

const NO_PROJECT = { id: "__none__", name: "No project", client_org: null, budget_inr: null };

/** "YYYY-MM-DD" → a Date Excel shows as that same day. */
function excelDate(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** Excel sheet names: max 31 characters, no []:*?/\ and must be unique. */
function sheetName(name: string, used: Set<string>) {
  const base = name.replace(/[[\]:*?/\\]/g, " ").trim().slice(0, 28) || "Project";
  let candidate = base;
  for (let i = 2; used.has(candidate.toLowerCase()); i++) candidate = `${base.slice(0, 26)} ${i}`;
  used.add(candidate.toLowerCase());
  return candidate;
}

function styleHeader(sheet: Worksheet, rowNumber = 1) {
  const row = sheet.getRow(rowNumber);
  row.font = { bold: true };
  row.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: FILL.header } };
    cell.border = { bottom: { style: "thin", color: { argb: "FFE6DED1" } } };
  });
}

function fitColumns(sheet: Worksheet) {
  sheet.columns.forEach((column) => {
    let max = 8;
    column.eachCell?.({ includeEmpty: false }, (cell) => {
      const v = cell.value;
      const text =
        v instanceof Date ? "08-Dec-2026" : typeof v === "number" ? "₹12,34,567.00" : typeof v === "object" && v && "formula" in v ? "₹12,34,567.00" : String(v ?? "");
      max = Math.max(max, Math.min(text.length + 2, 60));
    });
    column.width = max;
  });
}

function totalRowStyle(sheet: Worksheet, rowNumber: number) {
  const row = sheet.getRow(rowNumber);
  row.font = { bold: true };
  row.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: FILL.total } };
    cell.border = { top: { style: "thin", color: { argb: "FF1F1B16" } } };
  });
}

export async function buildWorkbook(input: ExportInput): Promise<Workbook> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Tracker";
  wb.created = new Date();

  const categoryName = (id: string | null) => input.categories.find((c) => c.id === id)?.name ?? "";
  const eventName = (id: string | null) => input.events.find((e) => e.id === id)?.name ?? "";
  const tagsOf = (id: string) => (input.expenseTags.get(id) ?? []).map(input.tagNames).filter(Boolean).join(", ");

  // Which projects appear: chosen ones that have data or a budget, plus "No project" if needed
  const projects = [...input.projects];
  if (input.expenses.some((e) => !e.project_id) || input.incomes?.some((i) => !i.project_id)) {
    projects.push(NO_PROJECT);
  }
  const pid = (id: string | null) => id ?? NO_PROJECT.id;
  const expensesOf = (p: string) => input.expenses.filter((e) => pid(e.project_id) === p);
  const incomesOf = (p: string) => (input.incomes ?? []).filter((i) => pid(i.project_id) === p);
  const sum = (rows: { amount_inr: number }[]) => rows.reduce((t, r) => t + Number(r.amount_inr), 0);

  // ---------- Summary ----------
  const summary = wb.addWorksheet("Summary", { views: [{ state: "frozen", ySplit: 1 }] });
  summary.columns = [
    { header: "Project", key: "project" },
    { header: "Client", key: "client" },
    { header: "Budget", key: "budget", style: { numFmt: INR_FORMAT } },
    { header: "Spent", key: "spent", style: { numFmt: INR_FORMAT } },
    ...(input.incomes ? [{ header: "Income", key: "income", style: { numFmt: INR_FORMAT } }] : []),
    ...(input.incomes ? [{ header: "Net (income − spent)", key: "net", style: { numFmt: INR_FORMAT } }] : []),
    { header: "Remaining budget", key: "remaining", style: { numFmt: INR_FORMAT } },
    { header: "% of budget used", key: "pct", style: { numFmt: "0%" } },
    { header: "No. of expenses", key: "count" },
  ];
  for (const p of projects) {
    const spent = sum(expensesOf(p.id));
    const income = sum(incomesOf(p.id));
    const budget = p.budget_inr ? Number(p.budget_inr) : null;
    const row = summary.addRow({
      project: p.name,
      client: p.client_org ?? "",
      budget,
      spent,
      income,
      net: income - spent,
      remaining: budget !== null ? budget - spent : null,
      pct: budget ? spent / budget : null,
      count: expensesOf(p.id).length,
    });
    if (budget) {
      const pct = (spent / budget) * 100;
      const colour = pct >= 100 ? FILL.red : pct >= input.warnPct ? FILL.amber : null;
      if (colour) {
        row.getCell("pct").fill = { type: "pattern", pattern: "solid", fgColor: { argb: colour } };
        row.getCell("pct").note = pct >= 100 ? "Over budget" : "Near budget";
      }
    }
  }
  const lastDataRow = summary.rowCount;
  const total = summary.addRow({ project: "Grand total" });
  for (const key of ["budget", "spent", "income", "net", "remaining", "count"]) {
    if (!summary.columns.some((c) => c.key === key)) continue; // e.g. income not included
    const letter = summary.getColumn(key).letter;
    total.getCell(key).value = { formula: `SUM(${letter}2:${letter}${lastDataRow})` };
  }
  totalRowStyle(summary, total.number);
  styleHeader(summary);
  summary.autoFilter = { from: { row: 1, column: 1 }, to: { row: lastDataRow, column: summary.columns.length } };
  fitColumns(summary);

  // ---------- By category (category × project) ----------
  const byCat = wb.addWorksheet("By category", { views: [{ state: "frozen", ySplit: 1, xSplit: 1 }] });
  byCat.columns = [
    { header: "Category", key: "category" },
    ...projects.map((p, i) => ({ header: p.name, key: `p${i}`, style: { numFmt: INR_FORMAT } })),
    { header: "Total", key: "total", style: { numFmt: INR_FORMAT } },
  ];
  const catIds = [...input.categories.map((c) => c.id), null];
  for (const catId of catIds) {
    const inCat = input.expenses.filter((e) => e.category_id === catId);
    if (!inCat.length) continue;
    const values: Record<string, unknown> = { category: catId ? categoryName(catId) : "Uncategorised" };
    projects.forEach((p, i) => (values[`p${i}`] = sum(inCat.filter((e) => pid(e.project_id) === p.id))));
    values.total = sum(inCat);
    byCat.addRow(values);
  }
  const catLast = byCat.rowCount;
  const catTotal = byCat.addRow({ category: "Total" });
  for (let c = 2; c <= projects.length + 2; c++) {
    const letter = byCat.getColumn(c).letter;
    catTotal.getCell(c).value = { formula: `SUM(${letter}2:${letter}${Math.max(catLast, 2)})` };
  }
  totalRowStyle(byCat, catTotal.number);
  styleHeader(byCat);
  if (catLast > 1) byCat.autoFilter = { from: { row: 1, column: 1 }, to: { row: catLast, column: projects.length + 2 } };
  fitColumns(byCat);

  // ---------- One sheet per project ----------
  const expenseColumns = [
    { header: "Date", key: "date", style: { numFmt: DATE_FORMAT } },
    { header: "Amount", key: "amount", style: { numFmt: INR_FORMAT } },
    { header: "Vendor", key: "vendor" },
    { header: "Category", key: "category" },
    { header: "Payment method", key: "method" },
    { header: "Reimbursement", key: "reimb" },
    { header: "GST", key: "gst", style: { numFmt: INR_FORMAT } },
    { header: "GSTIN", key: "gstin" },
    { header: "Transaction ID", key: "txn" },
    { header: "UTR / UPI ref", key: "utr" },
    { header: "Event", key: "event" },
    { header: "Notes", key: "notes" },
    { header: "Tags", key: "tags" },
  ];
  const expenseRow = (e: Expense) => ({
    date: excelDate(e.date),
    amount: Number(e.amount_inr),
    vendor: e.vendor ?? "",
    category: categoryName(e.category_id),
    method: e.payment_method,
    reimb: e.reimbursement_status,
    gst: e.gst_amount !== null ? Number(e.gst_amount) : null,
    gstin: e.gstin ?? "",
    txn: e.txn_id ?? "",
    utr: e.upi_ref ?? "",
    event: eventName(e.event_id),
    notes: e.notes ?? "",
    tags: tagsOf(e.id),
  });

  const used = new Set(["summary", "by category", "all expenses"]);
  for (const p of projects) {
    const rows = expensesOf(p.id).sort((a, b) => a.date.localeCompare(b.date));
    const incomes = incomesOf(p.id).sort((a, b) => a.date.localeCompare(b.date));
    if (!rows.length && !incomes.length) continue;
    const sheet = wb.addWorksheet(sheetName(p.name, used), { views: [{ state: "frozen", ySplit: 1 }] });
    sheet.columns = expenseColumns;
    rows.forEach((e) => sheet.addRow(expenseRow(e)));
    const last = sheet.rowCount;
    const t = sheet.addRow({ date: "Total", amount: { formula: `SUM(B2:B${Math.max(last, 2)})` }, gst: { formula: `SUM(G2:G${Math.max(last, 2)})` } });
    totalRowStyle(sheet, t.number);
    styleHeader(sheet);
    if (rows.length) sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: last, column: expenseColumns.length } };

    if (input.incomes && incomes.length) {
      sheet.addRow([]);
      const head = sheet.addRow(["Income date", "Amount", "From", "Method", "Transaction ID", "UTR / UPI ref", "Notes"]);
      styleHeader(sheet, head.number);
      const first = head.number + 1;
      for (const i of incomes) {
        const r = sheet.addRow([excelDate(i.date), Number(i.amount_inr), i.from_name ?? "", i.method, i.txn_id ?? "", i.upi_ref ?? "", i.notes ?? ""]);
        r.getCell(1).numFmt = DATE_FORMAT;
        r.getCell(2).numFmt = INR_FORMAT;
      }
      const it = sheet.addRow(["Total income", { formula: `SUM(B${first}:B${sheet.rowCount})` }]);
      it.getCell(2).numFmt = INR_FORMAT;
      totalRowStyle(sheet, it.number);
    }
    fitColumns(sheet);
  }

  // ---------- All expenses ----------
  const all = wb.addWorksheet("All expenses", { views: [{ state: "frozen", ySplit: 1 }] });
  all.columns = [{ header: "Project", key: "project" }, ...expenseColumns];
  const projectName = (id: string | null) => projects.find((p) => p.id === pid(id))?.name ?? "";
  [...input.expenses]
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((e) => all.addRow({ project: projectName(e.project_id), ...expenseRow(e) }));
  const allLast = all.rowCount;
  const allTotal = all.addRow({ project: "Total", amount: { formula: `SUM(C2:C${Math.max(allLast, 2)})` } });
  totalRowStyle(all, allTotal.number);
  styleHeader(all);
  if (allLast > 1) all.autoFilter = { from: { row: 1, column: 1 }, to: { row: allLast, column: expenseColumns.length + 1 } };
  fitColumns(all);

  return wb;
}
