// Date ranges used by filters and exports. All dates are "YYYY-MM-DD" in India time.

import { todayISO } from "./format";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export type Range = { from: string; to: string; label: string };

function parts(today = todayISO()) {
  const [y, m, d] = today.split("-").map(Number);
  return { y, m, d };
}

export function thisMonth(today?: string): Range {
  const { y, m } = parts(today);
  return { from: iso(y, m, 1), to: iso(y, m, lastDay(y, m)), label: "This month" };
}

export function lastMonth(today?: string): Range {
  const { y, m } = parts(today);
  const ly = m === 1 ? y - 1 : y;
  const lm = m === 1 ? 12 : m - 1;
  return { from: iso(ly, lm, 1), to: iso(ly, lm, lastDay(ly, lm)), label: "Last month" };
}

/** Indian financial year: 1 April to 31 March. */
export function thisFinancialYear(today?: string): Range {
  const { y, m } = parts(today);
  const start = m >= 4 ? y : y - 1;
  return { from: iso(start, 4, 1), to: iso(start + 1, 3, 31), label: `FY ${start}-${String(start + 1).slice(2)}` };
}

export function lastFinancialYear(today?: string): Range {
  const { y, m } = parts(today);
  const start = (m >= 4 ? y : y - 1) - 1;
  return { from: iso(start, 4, 1), to: iso(start + 1, 3, 31), label: `FY ${start}-${String(start + 1).slice(2)}` };
}

/** Adds days to a "YYYY-MM-DD" date. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** Monday–Sunday week containing the date. */
export function weekRange(today = todayISO()): { from: string; to: string } {
  const [y, m, d] = today.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  const fromMonday = (dow + 6) % 7;
  const from = addDays(today, -fromMonday);
  return { from, to: addDays(from, 6) };
}
