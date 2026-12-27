import { toEnglishDigits } from "@/lib/format";

const MOBILE_PATTERN = /^09\d{9}$/;

/**
 * Normalizes a user-typed mobile number to the canonical `09XXXXXXXXX` form.
 * Handles Persian/Arabic digits, spaces, dashes, parentheses and +98 / 0098 / 98 prefixes.
 */
export function normalizeMobile(value: string): string {
  const digits = toEnglishDigits(value)
    .replace(/[^\d+]/g, "")
    .replace(/^\+/, "");

  let normalized = digits;
  if (normalized.startsWith("0098")) {
    normalized = normalized.slice(4);
  } else if (normalized.startsWith("98") && normalized.length === 12) {
    normalized = normalized.slice(2);
  }

  if (normalized.length === 10 && normalized.startsWith("9")) {
    normalized = `0${normalized}`;
  }

  return normalized;
}

/** True only for a valid Iranian mobile number (`09` + 9 digits). */
export function isValidMobile(value: string): boolean {
  return MOBILE_PATTERN.test(normalizeMobile(value));
}

/** Returns the canonical mobile or null when the input is not valid. */
export function toCanonicalMobile(value: string): string | null {
  const normalized = normalizeMobile(value);
  return MOBILE_PATTERN.test(normalized) ? normalized : null;
}
