import { toJalaali, toGregorian, isLeapJalaaliYear, jalaaliMonthLength } from 'jalaali-js';

export interface JalaliDate { jy: number; jm: number; jd: number }

export function toJalaliDate(date: Date): JalaliDate {
  const { jy, jm, jd } = toJalaali(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  return { jy, jm, jd };
}

export function jalaliKey(date: Date, granularity: 'month' | 'year' | 'day'): string {
  const { jy, jm, jd } = toJalaliDate(date);
  if (granularity === 'year') return `${jy}`;
  if (granularity === 'month') return `${jy}/${String(jm).padStart(2, '0')}`;
  return `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
}

/** Group rows by Jalali month/year/day and sum a numeric field (reports). */
export function groupByJalali<T extends { date: Date }>(
  rows: T[],
  granularity: 'month' | 'year' | 'day',
  value: (row: T) => number,
): Array<{ period: string; total: number; count: number }> {
  const map = new Map<string, { period: string; total: number; count: number }>();
  for (const row of rows) {
    const period = jalaliKey(row.date, granularity);
    const entry = map.get(period) ?? { period, total: 0, count: 0 };
    entry.total += value(row);
    entry.count += 1;
    map.set(period, entry);
  }
  return [...map.values()].sort((a, b) => a.period.localeCompare(b.period));
}

export function jalaliMonthRangeUtc(jy: number, jm: number): { from: Date; to: Date } {
  const start = toGregorian(jy, jm, 1);
  const len = jalaaliMonthLength(jy, jm);
  const end = toGregorian(jy, jm, len);
  return {
    from: new Date(Date.UTC(start.gy, start.gm - 1, start.gd)),
    to: new Date(Date.UTC(end.gy, end.gm - 1, end.gd, 23, 59, 59, 999)),
  };
}

export { isLeapJalaaliYear };

/** Asia/Tehran is UTC+03:30 year-round (no DST since 2023). */
const TEHRAN_OFFSET_MS = 3.5 * 3600_000;
/** Start of the current Tehran calendar day, as a UTC instant. */
export function startOfDayTehran(now = new Date()): Date {
  const t = new Date(now.getTime() + TEHRAN_OFFSET_MS);
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - TEHRAN_OFFSET_MS);
}
/** Start of the current Tehran calendar month, as a UTC instant. */
export function startOfMonthTehran(now = new Date()): Date {
  const t = new Date(now.getTime() + TEHRAN_OFFSET_MS);
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1) - TEHRAN_OFFSET_MS);
}
export function formatJalali(date: Date): string {
  return jalaliKey(date, 'day');
}
