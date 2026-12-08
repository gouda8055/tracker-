// Turns the text read from a UPI payment screenshot (PhonePe, Google Pay, Paytm,
// bank apps) into expense/income fields. Pure function — tested with made-up text.
// Bank account numbers are deliberately ignored and never returned.

export type PaymentDirection = "expense" | "income" | "unknown";
export type PaymentStatus = "success" | "failed" | "pending" | "unknown";

export type PaymentResult = {
  direction: PaymentDirection;
  status: PaymentStatus;
  amount: number | null;
  counterparty: string;
  upiId: string;
  txnId: string;
  utr: string;
  date: string; // YYYY-MM-DD or ""
  time: string; // HH:MM (24h) or ""
  app: string; // PhonePe / Google Pay / Paytm / a bank / Other
  /** Fields worth a second look. */
  lowConfidence: ("amount" | "counterparty" | "date" | "direction")[];
};

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

const BANKS: [RegExp, string][] = [
  [/state bank|\bsbi\b|yono/i, "SBI"],
  [/hdfc/i, "HDFC Bank"],
  [/icici|imobile/i, "ICICI Bank"],
  [/axis/i, "Axis Bank"],
  [/kotak/i, "Kotak Bank"],
  [/bank of baroda|\bbob\b/i, "Bank of Baroda"],
  [/canara/i, "Canara Bank"],
  [/punjab national|\bpnb\b/i, "PNB"],
  [/union bank/i, "Union Bank"],
  [/yes bank/i, "Yes Bank"],
  [/idfc/i, "IDFC First Bank"],
  [/indusind/i, "IndusInd Bank"],
];

/** Lines that mention a bank account: never mined for numbers. */
const ACCOUNT_LINE = /\b(a\/c|acct|account|ac no)\b|x{2,}\d{2,}|\*{2,}\d{2,}/i;

const pad = (n: number) => String(n).padStart(2, "0");

function toISO(day: number, month: number, year: number): string {
  if (year < 100) year += 2000;
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  return `${year}-${pad(month)}-${pad(day)}`;
}

function findDate(text: string): string {
  // 08 Dec 2026 / 8 December, 2026
  let m = text.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH},?\\s+(\\d{4}|\\d{2})\\b`, "i"));
  if (m) return toISO(+m[1], MONTHS[m[2].slice(0, 3).toLowerCase()] ?? MONTHS[m[2].slice(0, 4).toLowerCase()], +m[3]);
  // Dec 08, 2026
  m = text.match(new RegExp(`\\b${MONTH}\\s+(\\d{1,2}),?\\s+(\\d{4})\\b`, "i"));
  if (m) return toISO(+m[2], MONTHS[m[1].slice(0, 3).toLowerCase()], +m[3]);
  // 08/12/2026 or 08-12-2026 (Indian order: day first)
  m = text.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4}|\d{2})\b/);
  if (m) return toISO(+m[1], +m[2], +m[3]);
  return "";
}

function findTime(text: string): string {
  const m = text.match(/\b(\d{1,2})[:.](\d{2})(?::\d{2})?\s*(am|pm)?\b/i);
  if (!m) return "";
  let h = +m[1];
  const ampm = m[3]?.toLowerCase();
  if (ampm === "pm" && h < 12) h += 12;
  if (ampm === "am" && h === 12) h = 0;
  if (h > 23 || +m[2] > 59) return "";
  return `${pad(h)}:${m[2]}`;
}

const toAmount = (s: string) => Number(s.replace(/,/g, ""));

/** Name after a label such as "Paid to", on the same line or the next one. */
function nameAfter(lines: string[], label: RegExp): string {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(label);
    if (!m) continue;
    let rest = lines[i].slice((m.index ?? 0) + m[0].length);
    rest = rest.replace(/^[\s:\-–]+/, "").replace(/(₹|rs\.?|inr)\s*[\d,.]+.*$/i, "").trim();
    if (!rest && lines[i + 1]) rest = lines[i + 1].replace(/(₹|rs\.?|inr)\s*[\d,.]+.*$/i, "").trim();
    // A UPI id or phone on its own is not a name
    if (rest && !/^[\w.\-]+@\w+$/.test(rest) && !/^\+?\d[\d\s]+$/.test(rest)) return rest.replace(/[.,]$/, "");
  }
  return "";
}

export function parsePayment(text: string): PaymentResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const all = lines.join("\n");
  const low: PaymentResult["lowConfidence"] = [];

  // Which app
  let app = "Other";
  if (/phonepe|phone pe/i.test(all) || /\bT\d{15,}\b/.test(all)) app = "PhonePe";
  else if (/google pay|\bg ?pay\b|google transaction/i.test(all)) app = "Google Pay";
  else if (/paytm/i.test(all)) app = "Paytm";
  else for (const [re, name] of BANKS) if (re.test(all)) { app = name; break; }

  // Money in or out
  let direction: PaymentDirection = "unknown";
  if (/\b(paid to|sent to|payment to|transferred to|paid successfully to|you paid)\b/i.test(all)) direction = "expense";
  else if (/\b(received from|money received|payment received|you received|paid by)\b/i.test(all)) direction = "income";
  else if (/\bdebited\b/i.test(all)) direction = "expense";
  else if (/\bcredited\b/i.test(all)) direction = "income";
  if (direction === "unknown") low.push("direction");

  // Did it go through?
  let status: PaymentStatus = "unknown";
  if (/\b(failed|failure|declined|unsuccessful|cancelled|reversed)\b/i.test(all)) status = "failed";
  else if (/\b(pending|processing|in progress|awaiting)\b/i.test(all)) status = "pending";
  else if (/\b(successful|success|completed|paid successfully|received successfully)\b/i.test(all)) status = "success";

  // Amount: the largest value written after ₹ / Rs / INR
  let amount: number | null = null;
  const textForMoney = lines.filter((l) => !ACCOUNT_LINE.test(l)).join("\n");
  for (const m of textForMoney.matchAll(/(?:₹|\brs\.?|\binr)\s*([\d,]+(?:\.\d{1,2})?)/gi)) {
    const v = toAmount(m[1]);
    if (v > 0 && (amount === null || v > amount)) amount = v;
  }
  if (amount === null) {
    // OCR sometimes misses the ₹ sign: take a line that is only a money-like number
    const bare = lines.find((l) => /^[₹%?]?\s*\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?$/.test(l) || /^\d{1,7}(?:\.\d{1,2})?$/.test(l));
    if (bare) {
      const v = toAmount(bare.replace(/^[₹%?]\s*/, ""));
      if (v > 0 && v < 10_000_000) amount = v;
    }
    low.push("amount");
  }

  // Who
  const counterparty =
    direction === "income"
      ? nameAfter(lines, /\b(received from|paid by|from)\b:?/i)
      : nameAfter(lines, /\b(paid to|sent to|payment to|transferred to|to)\b:?/i);
  if (!counterparty) low.push("counterparty");

  // UPI id (name@bank — no dot after the @, unlike an email)
  const upiMatch = lines
    .filter((l) => !ACCOUNT_LINE.test(l))
    .join(" ")
    .match(/\b[a-z0-9][\w.\-]{1,}@[a-z][a-z0-9]{1,}\b(?![.\w])/i);
  const upiId = upiMatch ? upiMatch[0].toLowerCase() : "";

  // References
  let utr = "";
  let txnId = "";
  for (const l of lines) {
    if (ACCOUNT_LINE.test(l)) continue;
    const ref = l.match(/\b(utr|upi ref(?:erence)?(?: no\.?| number)?|upi transaction id|ref(?:erence)? no\.?|rrn)\b[:\s#.]*([0-9]{12})\b/i);
    if (ref && !utr) utr = ref[2];
    const t = l.match(/\b(T\d{15,25})\b/);
    if (t && !txnId) txnId = t[1];
    const g = l.match(/\b(?:google transaction id|transaction id|txn id|order id)\b[:\s#.]*([A-Za-z0-9]{8,})/i);
    if (g && !txnId && !/upi transaction id/i.test(l)) txnId = g[1];
  }
  // References are sometimes on the line below their label
  lines.forEach((l, i) => {
    const next = lines[i + 1] ?? "";
    if (!utr && /\b(utr|upi ref|upi transaction id|ref(?:erence)? no)\b/i.test(l) && /^\d{12}$/.test(next)) utr = next;
    if (!txnId && /\btransaction id\b/i.test(l) && !/upi/i.test(l) && /^[A-Za-z0-9]{8,}$/.test(next)) txnId = next;
  });
  if (!utr) {
    const loose = lines.filter((l) => !ACCOUNT_LINE.test(l)).join(" ").match(/(?<![\d])\d{12}(?![\d])/);
    if (loose && loose[0] !== txnId) utr = loose[0];
  }

  // When
  const date = findDate(all);
  if (!date) low.push("date");
  const timeLine = lines.find((l) => /\b\d{1,2}[:.]\d{2}\s*(am|pm)\b/i.test(l)) ?? lines.find((l) => findDate(l)) ?? "";
  const time = findTime(timeLine);

  return { direction, status, amount, counterparty, upiId, txnId, utr, date, time, app, lowConfidence: low };
}
