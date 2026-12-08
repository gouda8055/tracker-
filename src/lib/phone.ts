// Phone number helpers for Indian numbers.

/** Only the digits (and a leading +). */
export function cleanPhone(raw: string): string {
  const trimmed = raw.trim();
  const plus = trimmed.startsWith("+") ? "+" : "";
  return plus + trimmed.replace(/\D/g, "");
}

/** Number in the form WhatsApp links need: country code + number, digits only (e.g. 919876543210). */
export function whatsappNumber(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length >= 8) return digits; // other countries: assume it already has a code
  return null;
}

/** "9876543210, 080-2345 6789" → ["9876543210", "080-2345 6789"] */
export function splitPhones(text: string): string[] {
  return text
    .split(/[,;\n]/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Last 10 digits — used to spot the same number written differently. */
export function phoneKey(raw: string): string {
  return raw.replace(/\D/g, "").slice(-10);
}
