// Invite-only access: shared values for the sign-in notice, Request access, Terms and Privacy.

/** Change this date whenever the Terms or Privacy policy change; new requests record it. */
export const TERMS_VERSION = "2026-12-18";

/** Shown as "Last updated" on the Terms and Privacy pages. */
export const TERMS_UPDATED = "18 Dec 2026";

/** Who runs the site (an individual). */
export const OPERATOR_NAME = "Rajugouda";

/**
 * Contact / grievance email shown on the Terms and Privacy pages.
 * Set NEXT_PUBLIC_CONTACT_EMAIL in Vercel (Environment Variables) — it is kept out of the code.
 */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";

/** Name of the short-lived cookie that remembers "this account is approved" (10 minutes). */
export const ACCESS_COOKIE = "rg_access";
