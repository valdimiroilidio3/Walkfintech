/**
 * The single rule for "e-mail or phone", shared by the browser, the SQLite
 * store and the PostgreSQL store.
 *
 * People type their number however they like: `+351 912 345 678`, `912345678`,
 * `00351 912 345 678`, with dashes, parentheses or digits pasted from another
 * keyboard. All of those must resolve to the same account, and an ambiguous
 * number must never be guessed.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// A "+" may appear inside parentheses as well as at the start: "(+351) 912…".
const PHONE_INPUT_REGEX = /^[\d\s\-.()+]+$/;
const ARABIC_INDIC_DIGITS = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_INDIC_DIGITS = /[\u06F0-\u06F9]/g;

/** How many trailing digits are enough to match without a country code. */
export const PHONE_SUFFIX_MIN_DIGITS = 9;

/**
 * Folds digits from other scripts into ASCII before anything else looks at
 * them. `\D` alone would delete them, turning a valid number into a shorter,
 * wrong one.
 */
export function normalizeUnicodeDigits(raw: string): string {
  if (!raw) return "";
  return raw
    .normalize("NFKC")
    .replace(ARABIC_INDIC_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_INDIC_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x06f0));
}

/** Canonical digits of a phone number: no formatting, no `00` prefix. */
export function phoneDigits(raw: string): string {
  const stripped = normalizeUnicodeDigits(raw).replace(/[^\d+]/g, "");
  let digits = stripped.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  return digits;
}

export type ParsedIdentifier =
  | { kind: "email"; value: string }
  | { kind: "phone"; digits: string };

export function parseIdentifier(raw: string): ParsedIdentifier | null {
  const trimmed = normalizeUnicodeDigits(raw).trim();
  if (!trimmed) return null;

  if (trimmed.includes("@")) {
    return EMAIL_REGEX.test(trimmed) ? { kind: "email", value: trimmed.toLowerCase() } : null;
  }

  if (!PHONE_INPUT_REGEX.test(trimmed)) return null;

  const digits = phoneDigits(trimmed);
  if (digits.length < 7 || digits.length > 15) return null;
  return { kind: "phone", digits };
}

/**
 * True when a stored phone number and the digits the user typed can be the same
 * number. An exact match wins; otherwise the shorter number may be the longer
 * one without its country code (never below nine digits).
 */
export function phoneMatches(storedPhone: string, typedDigits: string): boolean {
  const stored = phoneDigits(storedPhone);
  if (!stored || !typedDigits) return false;
  if (stored === typedDigits) return true;

  const shortest = Math.min(stored.length, typedDigits.length);
  if (shortest < PHONE_SUFFIX_MIN_DIGITS) return false;

  return stored.endsWith(typedDigits) || typedDigits.endsWith(stored);
}
