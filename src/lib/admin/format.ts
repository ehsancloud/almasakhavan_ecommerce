import { formatPrice, toEnglishDigits, toPersianDigits } from "@/lib/format";

export { formatPrice, toEnglishDigits, toPersianDigits };

const jalaliNumericFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Tehran",
});

const jalaliDateTimeFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Tehran",
});

/**
 * Formats an ISO string or Date as numeric Jalali date (e.g. ۱۴۰۴/۰۹/۲۵).
 */
export function formatJalaliDate(value: string | number | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return jalaliNumericFormatter.format(date);
}

/**
 * Formats an ISO string or Date as Jalali date and time in Tehran timezone.
 */
export function formatJalaliDateTime(value: string | number | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return jalaliDateTimeFormatter.format(date);
}

/**
 * Formats a Toman price with Persian digits and thousand separators.
 */
export function formatToman(amount: number): string {
  return `${formatPrice(amount)} تومان`;
}

/**
 * Formats a numeric count with thousand separators and Persian digits.
 */
export function formatAdminNumber(value: number): string {
  return formatPrice(value, true);
}

/**
 * Formats a percentage value with Persian numerals and percent sign.
 */
export function formatPercent(value: number): string {
  const abs = Math.abs(value);
  return `${toPersianDigits(abs)}٪`;
}
