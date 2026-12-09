// Small safety helpers for text typed by people (or read from scans/files).

/** Makes % and _ in a search term match themselves, not "anything". */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Wraps a value for a Supabase `.or()` filter string, so commas, dots and
 * brackets in what someone typed can't change the filter itself.
 */
export function filterValue(text: string): string {
  return `"${text.replace(/["\\]/g, (c) => `\\${c}`)}"`;
}

/** Only real web addresses (http/https) may become clickable links. */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  const text = raw?.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Stops spreadsheet "formula injection": text starting with = + - @ (or a tab/CR)
 * would run as a formula in Excel. Prefixing ' keeps it as plain text.
 * Numbers are left alone.
 */
export function spreadsheetSafe<T>(value: T): T | string {
  if (typeof value !== "string") return value;
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}
