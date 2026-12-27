import {
  formatAdminNumber,
  formatJalaliDate,
  formatJalaliDateTime,
  formatPercent,
  formatPrice,
  formatToman,
  toEnglishDigits,
  toPersianDigits,
} from "@/lib/admin/format";
import type { InStoreLineItem } from "@/lib/in-store/types";

export {
  formatAdminNumber,
  formatJalaliDate,
  formatJalaliDateTime,
  formatPercent,
  formatPrice,
  formatToman,
  toEnglishDigits,
  toPersianDigits,
};

export function sumLineItems(items: readonly InStoreLineItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
}

export function formatInvoiceCode(code: string): string {
  // Backend codes may already carry a leading "#"; always show exactly one.
  return `#${code.replace(/^#+/, "")}`;
}

export function formatCheckNumber(checkNumber: string): string {
  return `#${toPersianDigits(checkNumber.replace(/^#+/, ""))}`;
}

function extractTrailingNumber(value: string, fallback: number): number {
  const digits = toEnglishDigits(value).replace(/\D/g, "");
  const parsed = Number.parseInt(digits, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

/**
 * Generates the next sequential in-store sales invoice code (e.g. `F-1043`).
 */
export function nextInvoiceCode(existingCodes: readonly string[]): string {
  const max = Math.max(
    1042,
    ...existingCodes.map((code) => extractTrailingNumber(code, 1042)),
  );
  return `F-${max + 1}`;
}

/**
 * Generates the next sequential wholesale purchase code (e.g. `P-206`).
 */
export function nextPurchaseCode(existingCodes: readonly string[]): string {
  const max = Math.max(
    205,
    ...existingCodes.map((code) => extractTrailingNumber(code, 205)),
  );
  return `P-${max + 1}`;
}

/**
 * Generates the next sequential payment/receipt document code (e.g. `R-309`).
 */
export function nextReceiptCode(existingCodes: readonly string[]): string {
  const max = Math.max(
    308,
    ...existingCodes.map((code) => extractTrailingNumber(code, 308)),
  );
  return `R-${max + 1}`;
}

/**
 * Generates the next sequential check number (e.g. `10046`).
 */
export function nextCheckNumber(existingNumbers: readonly string[]): string {
  const max = Math.max(
    10045,
    ...existingNumbers.map((num) => extractTrailingNumber(num, 10045)),
  );
  return String(max + 1);
}

/**
 * Converts a Jalali date string (`۱۴۰۴/۰۹/۲۷` or `1404/09/27`) into an ISO string
 * pinned to noon Tehran time (+03:30). Uses the standard 33-year solar arithmetic.
 */
export function parseJalaliToIso(input: string): string | null {
  const normalized = toEnglishDigits(input).trim().replace(/-/g, "/");
  const match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return null;

  const jy = Number.parseInt(match[1], 10);
  const jm = Number.parseInt(match[2], 10);
  const jd = Number.parseInt(match[3], 10);
  if (jy < 1300 || jy > 1500 || jm < 1 || jm > 12 || jd < 1 || jd > 31) {
    return null;
  }
  if (jm > 6 && jd > 30) return null;

  const gyBase = jy + 621;
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
    2192, 2262, 2324, 2394, 2456, 3178,
  ];
  let jp = breaks[0];
  let jump = 0;
  let leapJ = -14;
  for (let i = 1; i < breaks.length; i += 1) {
    const jmBreak = breaks[i];
    jump = jmBreak - jp;
    if (jy < jmBreak) break;
    leapJ += Math.floor(jump / 33) * 8 + Math.floor((jump % 33) / 4);
    jp = jmBreak;
  }
  const n = jy - jp;
  leapJ += Math.floor(n / 33) * 8 + Math.floor(((n % 33) + 3) / 4);
  if (jump % 33 === 4 && jump - n === 4) leapJ += 1;
  const leapG =
    Math.floor(gyBase / 4) -
    Math.floor((Math.floor(gyBase / 100) + 1) * 3 / 4) -
    150;
  const march = 20 + leapJ - leapG;

  const isJalaliLeap = () => {
    let ln = n;
    if (jump - ln < 6) ln = ln - jump + Math.floor((jump + 4) / 33) * 33;
    let leap = (((ln + 1) % 33) - 1) % 4;
    if (leap === -1) leap = 4;
    return leap === 0;
  };
  if (jm === 12 && jd === 30 && !isJalaliLeap()) return null;

  const dayOfYear = (jm <= 6 ? (jm - 1) * 31 : 186 + (jm - 7) * 30) + jd;
  const utc = Date.UTC(gyBase, 2, march + dayOfYear - 1, 8, 30, 0); // 12:00 +03:30
  const date = new Date(utc);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
