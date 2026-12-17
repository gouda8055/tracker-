// Plain date and list logic for the Reminders section (no database calls here,
// so it can be unit tested). All dates are "YYYY-MM-DD" in India time.

import type { Repeat } from "@/lib/types";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Whole days from `today` to `date` (negative = in the past). */
export function daysUntil(date: string, today: string): number {
  const [y1, m1, d1] = date.split("-").map(Number);
  const [y2, m2, d2] = today.split("-").map(Number);
  return Math.round((Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / 86_400_000);
}

export type DueState = "overdue" | "today" | "soon" | "later";

/** Is something overdue, due today, due within `soonDays`, or later? */
export function dueState(due: string, today: string, soonDays: number): DueState {
  const days = daysUntil(due, today);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  if (days <= soonDays) return "soon";
  return "later";
}

/** True when the item should be shown as needing attention. */
export function needsAttention(due: string, today: string, soonDays: number) {
  return dueState(due, today, soonDays) !== "later";
}

/** A day in a month, capped at the month's last day (31 → 28 Feb). */
export function dayInMonth(y: number, m: number, day: number): string {
  return iso(y, m, Math.min(day, lastDay(y, m)));
}

/** Same rule as the database's next_due_date(): the next date of a repeating reminder. */
export function nextDueDate(due: string, repeat: Repeat, day?: number | null): string | null {
  if (repeat === "none") return null;
  const step = { monthly: 1, quarterly: 3, "half-yearly": 6, yearly: 12 }[repeat];
  const [y, m, d] = due.split("-").map(Number);
  const total = y * 12 + (m - 1) + step;
  return dayInMonth(Math.floor(total / 12), (total % 12) + 1, day ?? d);
}

/** The first date on or after `today` that falls on `day` of a month in `months` (1–12). */
export function nextDateOn(months: number[], day: number, today: string): string {
  const [y, m] = today.split("-").map(Number);
  for (let i = 0; i < 24; i++) {
    const total = y * 12 + (m - 1) + i;
    const yy = Math.floor(total / 12);
    const mm = (total % 12) + 1;
    if (!months.includes(mm)) continue;
    const date = dayInMonth(yy, mm, day);
    if (date >= today) return date;
  }
  throw new Error("No date found");
}

const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// ---------- Standard Indian tax dates ----------

export type TaxPreset = {
  key: string;
  label: string;
  hint: string;
  /** The reminders it adds. */
  items: (today: string) => { title: string; subtype: string; due_date: string; repeat: Repeat; repeat_day: number; notes?: string }[];
};

/** Standard due dates as of December 2026 (the government sometimes extends them). */
export const TAX_PRESETS: TaxPreset[] = [
  {
    key: "gstr1",
    label: "GSTR-1 every month (11th)",
    hint: "Sales return for the month before. For monthly GST filers.",
    items: (today) => [
      { title: "GSTR-1 (last month's sales)", subtype: "GST", due_date: nextDateOn(ALL_MONTHS, 11, today), repeat: "monthly", repeat_day: 11 },
    ],
  },
  {
    key: "gstr3b",
    label: "GSTR-3B and GST payment every month (20th)",
    hint: "Summary return and tax payment for the month before.",
    items: (today) => [
      { title: "GSTR-3B + GST payment", subtype: "GST", due_date: nextDateOn(ALL_MONTHS, 20, today), repeat: "monthly", repeat_day: 20 },
    ],
  },
  {
    key: "tds",
    label: "TDS / TCS deposit every month (7th)",
    hint: "Tax deducted in the month before. March's is due on 30 April.",
    items: (today) => [
      {
        title: "TDS / TCS deposit",
        subtype: "TDS",
        due_date: nextDateOn(ALL_MONTHS, 7, today),
        repeat: "monthly",
        repeat_day: 7,
        notes: "Tax deducted in March is due on 30 April instead.",
      },
    ],
  },
  {
    key: "tds-returns",
    label: "Quarterly TDS returns (31 Jul, 31 Oct, 31 Jan, 31 May)",
    hint: "One reminder for each quarter, repeating every year.",
    items: (today) =>
      [
        { q: "Apr–Jun", month: 7 },
        { q: "Jul–Sep", month: 10 },
        { q: "Oct–Dec", month: 1 },
        { q: "Jan–Mar", month: 5 },
      ].map(({ q, month }) => ({
        title: `TDS return (${q} quarter)`,
        subtype: "TDS",
        due_date: nextDateOn([month], 31, today),
        repeat: "yearly" as const,
        repeat_day: 31,
      })),
  },
  {
    key: "advance-tax",
    label: "Advance tax (15 Jun, 15 Sep, 15 Dec, 15 Mar)",
    hint: "Pay 15%, 45%, 75% and 100% of the year's tax by these dates.",
    items: (today) => [
      { title: "Advance tax instalment", subtype: "Advance tax", due_date: nextDateOn([3, 6, 9, 12], 15, today), repeat: "quarterly", repeat_day: 15 },
    ],
  },
];

export const ITR_OPTIONS = [
  { key: "itr-jul", label: "31 July — salary, pension or other income (ITR-1 / ITR-2)", month: 7, day: 31 },
  { key: "itr-aug", label: "31 August — business or profession, no audit (ITR-3 / ITR-4)", month: 8, day: 31 },
  { key: "itr-oct", label: "31 October — accounts need an audit", month: 10, day: 31 },
] as const;

export function itrReminder(option: (typeof ITR_OPTIONS)[number], today: string) {
  return {
    title: "Income tax return (ITR) filing",
    subtype: "Income tax",
    due_date: nextDateOn([option.month], option.day, today),
    repeat: "yearly" as Repeat,
    repeat_day: option.day,
  };
}

// ---------- Bills suggested from your expenses ----------

export type ExpenseLite = { vendor: string | null; amount_inr: number; date: string; category_id: string | null };
export type BillSuggestion = { vendor: string; amount: number; day: number; months: number; category_id: string | null };

/**
 * Vendors you paid in at least `minMonths` different months look like regular bills.
 * `skip` = names already set up as bills (compared without capitals or spaces).
 */
export function suggestBills(expenses: ExpenseLite[], skip: string[], minMonths = 2): BillSuggestion[] {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const skipSet = new Set(skip.map(norm));
  const groups = new Map<string, ExpenseLite[]>();
  for (const e of expenses) {
    if (!e.vendor?.trim()) continue;
    const key = norm(e.vendor);
    if (skipSet.has(key)) continue;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  const out: BillSuggestion[] = [];
  for (const rows of groups.values()) {
    const months = new Set(rows.map((r) => r.date.slice(0, 7)));
    if (months.size < minMonths) continue;
    const latest = [...rows].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    out.push({
      vendor: latest.vendor!.trim(),
      amount: Number(latest.amount_inr),
      day: Number(latest.date.slice(8, 10)),
      months: months.size,
      category_id: latest.category_id,
    });
  }
  return out.sort((a, b) => b.months - a.months || a.vendor.localeCompare(b.vendor));
}

// ---------- Contacts you haven't been in touch with ----------

export type QuietContactInput = {
  id: string;
  created_at: string;
  follow_up_status: string;
  next_follow_up_date: string | null;
};

/**
 * Contacts with no logged contact (call, meeting…) for at least `days` days.
 * Contacts marked Done / Not relevant, or with a follow-up date already planned
 * from today on, are left out. Returns ids with the last contact date (or null).
 */
export function quietContacts(
  contacts: QuietContactInput[],
  interactions: { contact_id: string; date: string }[],
  today: string,
  days: number,
): { id: string; last: string | null; since: string }[] {
  const last = new Map<string, string>();
  for (const i of interactions) {
    const prev = last.get(i.contact_id);
    if (!prev || i.date > prev) last.set(i.contact_id, i.date);
  }
  const out: { id: string; last: string | null; since: string }[] = [];
  for (const c of contacts) {
    if (c.follow_up_status === "Done" || c.follow_up_status === "Not relevant") continue;
    if (c.next_follow_up_date && c.next_follow_up_date >= today) continue;
    const lastDate = last.get(c.id) ?? null;
    const since = lastDate ?? c.created_at.slice(0, 10);
    if (daysUntil(today, since) >= days) out.push({ id: c.id, last: lastDate, since });
  }
  return out.sort((a, b) => (a.since < b.since ? -1 : 1));
}

// ---------- Words ----------

export const REPEAT_LABEL: Record<Repeat, string> = {
  none: "One time",
  monthly: "Every month",
  quarterly: "Every 3 months",
  "half-yearly": "Every 6 months",
  yearly: "Every year",
};

/** "1st", "2nd", "31st" */
export function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${s}`;
}
