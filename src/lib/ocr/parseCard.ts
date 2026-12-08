// Turns the text read from a business card into contact fields.
// Pure function: no browser, no network — easy to test with made-up text.

export type CardLine = { text: string; confidence?: number; height?: number };

export type CardFields = {
  full_name: string;
  company: string;
  role: string;
  phones: string; // comma separated, like the contact form
  email: string;
  website: string;
  address: string;
  gstin: string;
};

export type CardResult = {
  fields: CardFields;
  /** Fields worth a second look (low OCR confidence or not found). */
  lowConfidence: (keyof CardFields)[];
};

const SURE = 75; // OCR line confidence (0–100) below this is "not sure"

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/i;
const WEBSITE_RE =
  /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:co\.in|com|in|org|net|io|co|biz|info|ai|tech|app|dev|store|shop)\b(?:\/[^\s,]*)?/i;
const GSTIN_RE = /\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]/;
const PIN_RE = /(?:^|[^\d])([1-9]\d{2}\s?\d{3})(?!\d)/;
const PHONE_CANDIDATE_RE = /\+?\(?\d[\d\s\-().]{6,}\d/g;
const COMPANY_RE =
  /\b(pvt\.?\s*ltd|private\s+limited|limited|ltd|llp|technologies|technology|solutions|labs|consulting|consultants|industries|enterprises|systems|ventures|studio|studios|traders|services)\b/i;
const ROLE_RE =
  /\b(co-?founder|founder|ceo|coo|cto|cfo|cmo|director|manager|engineer|head|lead|consultant|officer|partner|proprietor|president|vp|vice president|executive|designer|developer|analyst|architect|advisor|owner)\b/i;
const LABEL_RE = /^(?:mob(?:ile)?|ph(?:one)?|tel|cell|m|t|p|e|email|e-mail|w|web|website|off(?:ice)?|addr(?:ess)?|gst(?:in)?(?:\s*no\.?)?)\s*[:.\-]\s*/i;
const FREE_MAIL = /^(gmail|yahoo|ymail|hotmail|outlook|live|rediffmail|icloud|proton|protonmail|zoho)\./i;

function toLines(input: string | CardLine[]): CardLine[] {
  const list = typeof input === "string" ? input.split(/\r?\n/).map((text) => ({ text })) : input;
  return list.map((l) => ({ ...l, text: l.text.replace(/\s+/g, " ").trim() })).filter((l) => l.text.length > 0);
}

/** Classifies a run of digits as an Indian mobile or landline number. */
export function normalisePhone(raw: string, lineHasPhoneLabel = false): string | null {
  const digits = raw.replace(/\D/g, "");
  // "080 2345 6789" / "022-23456789": a 3–5 digit STD code starting with 0 → landline
  const firstGroup = raw.trim().replace(/^\+?91[\s-]*/, "").split(/[\s\-().]+/)[0] ?? "";
  if (digits.length === 11 && /^0\d{2,4}$/.test(firstGroup)) return digits;
  let local = digits;
  let hadPrefix = false;
  if (digits.length === 12 && digits.startsWith("91")) {
    local = digits.slice(2);
    hadPrefix = true;
  } else if (digits.length === 11 && digits.startsWith("0")) {
    local = digits.slice(1);
    hadPrefix = true;
  }
  if (local.length !== 10) return null;
  if (/^[6-9]/.test(local)) return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  // Landline: STD code + number, e.g. 080 2345 6789
  if (/^[1-5]/.test(local) && (hadPrefix || lineHasPhoneLabel)) return `0${local}`;
  return null;
}

function findPhones(text: string): string[] {
  const labelled = /\b(tel|ph|phone|off|office|landline|mob|mobile|cell)\b/i.test(text);
  const out: string[] = [];
  for (const match of text.matchAll(PHONE_CANDIDATE_RE)) {
    // A run like "98765 43210 / 98765 43211" can hold two numbers: split on "/" first
    for (const part of match[0].split(/\s*\/\s*/)) {
      const phone = normalisePhone(part, labelled);
      if (phone && !out.includes(phone)) out.push(phone);
    }
  }
  return out;
}

const stripLabel = (s: string) => s.replace(LABEL_RE, "").trim();
const lettersOnly = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

export function parseCard(input: string | CardLine[]): CardResult {
  const lines = toLines(input);
  const used = new Set<number>();
  const conf: Partial<Record<keyof CardFields, number>> = {};
  const fields: CardFields = {
    full_name: "",
    company: "",
    role: "",
    phones: "",
    email: "",
    website: "",
    address: "",
    gstin: "",
  };
  const lineConf = (i: number) => lines[i].confidence ?? 100;

  // Email
  lines.forEach((l, i) => {
    if (fields.email) return;
    const m = l.text.replace(/\s*@\s*/, "@").match(EMAIL_RE);
    if (m) {
      fields.email = m[0].toLowerCase();
      conf.email = lineConf(i);
      if (stripLabel(l.text.replace(m[0], "")).length < 3) used.add(i);
    }
  });
  const emailDomain = fields.email.split("@")[1] ?? "";

  // GSTIN
  lines.forEach((l, i) => {
    if (fields.gstin) return;
    const m = l.text.toUpperCase().replace(/\s/g, "").match(GSTIN_RE);
    if (m) {
      fields.gstin = m[0];
      conf.gstin = lineConf(i);
      used.add(i);
    }
  });

  // Website (ignoring the email address on the same line)
  lines.forEach((l, i) => {
    if (fields.website) return;
    const text = l.text.replace(/\s*@\s*/, "@").replace(EMAIL_RE, " ");
    const m = text.match(WEBSITE_RE);
    if (m) {
      fields.website = m[0].replace(/[.,;]+$/, "").toLowerCase();
      conf.website = lineConf(i);
      if (stripLabel(text.replace(m[0], "")).length < 3) used.add(i);
    }
  });

  // Phones
  const phones: string[] = [];
  lines.forEach((l, i) => {
    if (GSTIN_RE.test(l.text.toUpperCase().replace(/\s/g, ""))) return;
    const found = findPhones(l.text.replace(/\s*@\s*/, "@").replace(EMAIL_RE, " "));
    if (found.length) {
      for (const p of found) if (!phones.includes(p)) phones.push(p);
      conf.phones = Math.min(conf.phones ?? 100, lineConf(i));
      const rest = stripLabel(l.text.replace(PHONE_CANDIDATE_RE, "").replace(/[|/,]/g, " "));
      if (!/[a-z]{3}/i.test(rest)) used.add(i);
    }
  });
  fields.phones = phones.join(", ");

  // Address: the line with a 6-digit PIN code, plus the line above it
  lines.forEach((l, i) => {
    if (fields.address || used.has(i)) return;
    const m = l.text.match(PIN_RE);
    if (!m || findPhones(l.text).length) return;
    const parts = [stripLabel(l.text)];
    const prev = i - 1;
    if (prev >= 0 && !used.has(prev) && !EMAIL_RE.test(lines[prev].text) && !findPhones(lines[prev].text).length) {
      parts.unshift(stripLabel(lines[prev].text));
      used.add(prev);
      conf.address = Math.min(lineConf(prev), lineConf(i));
    } else {
      conf.address = lineConf(i);
    }
    fields.address = parts.join(", ").replace(/,\s*,/g, ",");
    used.add(i);
  });

  // Company: a line with "Pvt Ltd", "LLP", "Technologies"… or matching the email's domain
  const domainWord = FREE_MAIL.test(emailDomain) ? "" : lettersOnly(emailDomain.split(".")[0] ?? "");
  let companyIdx = lines.findIndex((l, i) => !used.has(i) && COMPANY_RE.test(l.text) && !ROLE_RE.test(l.text));
  if (companyIdx < 0 && domainWord.length >= 3) {
    companyIdx = lines.findIndex((l, i) => {
      if (used.has(i)) return false;
      const w = lettersOnly(l.text);
      return w.length >= 3 && (w.includes(domainWord) || domainWord.includes(w));
    });
  }
  if (companyIdx >= 0) {
    fields.company = stripLabel(lines[companyIdx].text);
    conf.company = lineConf(companyIdx);
    used.add(companyIdx);
  }

  // Role: Founder, CEO, Manager…
  const roleIdx = lines.findIndex((l, i) => !used.has(i) && ROLE_RE.test(l.text) && l.text.split(" ").length <= 7);
  if (roleIdx >= 0) {
    fields.role = stripLabel(lines[roleIdx].text);
    conf.role = lineConf(roleIdx);
    used.add(roleIdx);
  }

  // Name: the biggest remaining line of 2–4 words without digits
  let best = -1;
  lines.forEach((l, i) => {
    if (used.has(i)) return;
    const text = l.text.replace(/[|•·]/g, " ").replace(/\s+/g, " ").trim();
    const words = text.split(" ");
    if (words.length < 2 || words.length > 4) return;
    if (/\d|@/.test(text) || !/^[A-Za-z.'\- ]+$/.test(text)) return;
    if (best < 0 || (l.height ?? 0) > (lines[best].height ?? 0)) best = i;
  });
  if (best >= 0) {
    fields.full_name = lines[best].text.replace(/[|•·]/g, " ").replace(/\s+/g, " ").trim();
    conf.full_name = lineConf(best);
    used.add(best);
    // A role on the same line as the name, e.g. "Asha Rao | Founder", is handled above;
    // a role found inside the chosen name line is not expected.
  } else {
    // Fallback: a name sometimes shares a line with the role ("Asha Rao, Director")
    const shared = fields.role.split(/\s*[,|–-]\s*/);
    if (shared.length > 1 && !ROLE_RE.test(shared[0]) && !/\d/.test(shared[0])) {
      fields.full_name = shared[0];
      fields.role = shared.slice(1).join(", ");
      conf.full_name = 50; // guessed
    }
  }

  const lowConfidence = (Object.keys(fields) as (keyof CardFields)[]).filter((k) => {
    if (!fields[k]) return k === "full_name" || k === "phones";
    return (conf[k] ?? 100) < SURE;
  });

  return { fields, lowConfidence };
}
