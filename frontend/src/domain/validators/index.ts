import { toEnglishDigits } from "@/lib/format";

/**
 * Shared domain validators (`src/domain/validators`).
 * Normalizes Persian/Arabic digits before validating Iranian formats.
 */

export { toEnglishDigits };

/** Normalizes any Iranian mobile variant to canonical `09XXXXXXXXX`, or returns `null`. */
export function normalizeIranianMobile(raw: string): string | null {
  const digits = toEnglishDigits(raw).replace(/[^\d+]/g, "");
  let candidate = digits;
  if (candidate.startsWith("+98")) candidate = `0${candidate.slice(3)}`;
  else if (candidate.startsWith("0098")) candidate = `0${candidate.slice(4)}`;
  else if (candidate.startsWith("98") && candidate.length === 12) {
    candidate = `0${candidate.slice(2)}`;
  } else if (candidate.startsWith("9") && candidate.length === 10) {
    candidate = `0${candidate}`;
  }
  return /^09\d{9}$/.test(candidate) ? candidate : null;
}

/** Validates a 10-digit Iranian National Code using the official Mod-11 checksum. */
export function isValidIranianNationalCode(raw: string): boolean {
  const code = toEnglishDigits(raw).replace(/\D/g, "");
  if (code.length !== 10) return false;
  if (/^(\d)\1{9}$/.test(code)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(code[i]) * (10 - i);
  }
  const rem = sum % 11;
  const check = Number(code[9]);
  return rem < 2 ? check === rem : check === 11 - rem;
}

/** Validates a 10-digit Iranian Postal Code. */
export function isValidIranianPostalCode(raw: string): boolean {
  const code = toEnglishDigits(raw).replace(/\D/g, "");
  return /^\d{10}$/.test(code) && !/^(\d)\1{9}$/.test(code);
}

/** Validates an Iranian IBAN/Sheba (`IR` + 24 digits) using ISO-7064 Mod-97. */
export function isValidIranianSheba(raw: string): boolean {
  const cleaned = toEnglishDigits(raw).replace(/\s|-/g, "").toUpperCase();
  if (!/^IR\d{24}$/.test(cleaned)) return false;
  const rearranged = `${cleaned.slice(4)}1827${cleaned.slice(2, 4)}`;
  let remainder = 0;
  for (const ch of rearranged) {
    remainder = (remainder * 10 + Number(ch)) % 97;
  }
  return remainder === 1;
}

/** Preview-only integer Toman total calculator (`subtotal - discount + shipping`). */
export function computeOrderPreviewTotal(input: {
  items: readonly { unitPrice: number; quantity: number }[];
  discount?: number;
  shippingCost?: number;
}): {
  subtotal: number;
  discount: number;
  shippingCost: number;
  total: number;
} {
  const subtotal = input.items.reduce(
    (sum, item) => sum + Math.round(item.unitPrice) * Math.max(0, Math.round(item.quantity)),
    0,
  );
  const discount = Math.max(0, Math.min(subtotal, Math.round(input.discount ?? 0)));
  const shippingCost = Math.max(0, Math.round(input.shippingCost ?? 0));
  return {
    subtotal,
    discount,
    shippingCost,
    total: Math.max(0, subtotal - discount + shippingCost),
  };
}
