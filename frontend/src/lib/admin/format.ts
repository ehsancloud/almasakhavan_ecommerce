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
 * Some live records carry an already-Jalali string (e.g. "1405/09/29-08:43:36").
 * Detect that shape so it is re-rendered cleanly instead of being parsed as a
 * Gregorian date or shown raw with Latin digits / seconds.
 */
function parseJalaliString(
  value: string | number | Date,
): { date: string; time: string | null } | null {
  if (typeof value !== "string") return null;
  const match = toEnglishDigits(value)
    .trim()
    .match(
      /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[T\s-]+(\d{1,2}):(\d{2})(?::\d{2})?)?$/,
    );
  if (!match) return null;
  const year = Number.parseInt(match[1], 10);
  if (year < 1300 || year > 1500) return null;
  const pad = (part: string) => part.padStart(2, "0");
  return {
    date: toPersianDigits(`${match[1]}/${pad(match[2])}/${pad(match[3])}`),
    time: match[4]
      ? toPersianDigits(`${pad(match[4])}:${match[5]}`)
      : null,
  };
}

/**
 * Formats an ISO string or Date as numeric Jalali date (e.g. ۱۴۰۴/۰۹/۲۵).
 * Already-Jalali strings are normalised to the same clean shape.
 */
export function formatJalaliDate(value: string | number | Date): string {
  const jalali = parseJalaliString(value);
  if (jalali) return jalali.date;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return toPersianDigits(jalaliNumericFormatter.format(date));
}

/**
 * Formats an ISO string or Date as Jalali date and time in Tehran timezone
 * (e.g. ۱۴۰۵/۰۹/۲۹، ۰۸:۴۳ — Persian digits, no seconds, no Latin mix).
 */
export function formatJalaliDateTime(value: string | number | Date): string {
  const jalali = parseJalaliString(value);
  if (jalali) return jalali.time ? `${jalali.date}، ${jalali.time}` : jalali.date;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return toPersianDigits(
    jalaliDateTimeFormatter.format(date).replace(",", "،"),
  );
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
