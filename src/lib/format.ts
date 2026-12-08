// All money and date formatting in the app goes through this file,
// so the look stays the same everywhere.

const TIME_ZONE = "Asia/Kolkata";

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** 125000 -> "₹1,25,000"   1250.5 -> "₹1,250.5" */
export function formatINR(amount: number | string | null | undefined): string {
  const value = Number(amount ?? 0);
  return inr.format(Number.isFinite(value) ? value : 0);
}

/** Splits a date into its day / month / year as seen in India. */
function indiaParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "numeric",
    year: "numeric",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { day: get("day"), month: Number(get("month")), year: get("year") };
}

/** "2026-12-08" or a Date -> "08 Dec 2026" */
export function formatDate(input: Date | string | null | undefined): string {
  if (!input) return "";
  // A plain "YYYY-MM-DD" date has no time zone, so read it as-is.
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [y, m, d] = input.split("-");
    return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
  }
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "";
  const { day, month, year } = indiaParts(date);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** Today's date in India as "YYYY-MM-DD" (handy for form defaults). */
export function todayISO(): string {
  const { day, month, year } = indiaParts(new Date());
  return `${year}-${String(month).padStart(2, "0")}-${day}`;
}
