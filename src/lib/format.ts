const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"] as const;

/**
 * Converts ASCII digits in a string or number to Persian numerals.
 */
export function toPersianDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)]);
}

/**
 * Formats a numeric price with thousand separators and Persian digits.
 */
export function formatPrice(amount: number, usePersianDigits = true): string {
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));

  return usePersianDigits ? toPersianDigits(formatted) : formatted;
}

/**
 * Computes integer discount percentage given original and current prices.
 */
export function calculateDiscountPercent(
  price: number,
  originalPrice?: number,
): number | null {
  if (!originalPrice || originalPrice <= price || originalPrice <= 0) {
    return null;
  }

  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

/**
 * Converts Persian/Arabic-Indic digits in a string to ASCII digits (for validation & API payloads).
 */
export function toEnglishDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}
