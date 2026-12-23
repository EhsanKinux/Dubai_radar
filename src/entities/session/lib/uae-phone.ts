/**
 * UAE mobile numbers, the same rules as the backend (`auth/input.rs`):
 * 050, 052, 054, 055, 056 or 058 and seven more digits, written any common
 * way. Stored as E.164 (`+9715XXXXXXXX`).
 */
const MOBILE = /^5[024568]\d{7}$/;
const MAX_INPUT = 32;

export function normalizeUaeMobile(raw: string): string | null {
  if (raw.length > MAX_INPUT) return null;
  const compact = raw.replace(/[\s\-().]/g, "");
  let national = compact;
  for (const prefix of ["+971", "00971"]) {
    if (national.startsWith(prefix)) national = national.slice(prefix.length);
  }
  if (national.startsWith("971") && national.length >= 12) national = national.slice(3);
  if (national.startsWith("0")) national = national.slice(1);
  return MOBILE.test(national) ? `+971${national}` : null;
}

/** Display form: `+971501234567` becomes `+971 50 123 4567`. Anything else is returned as is. */
export function formatUaeMobile(e164: string): string {
  const match = /^\+971(\d{2})(\d{3})(\d{4})$/.exec(e164);
  return match ? `+971 ${match[1]} ${match[2]} ${match[3]}` : e164;
}
