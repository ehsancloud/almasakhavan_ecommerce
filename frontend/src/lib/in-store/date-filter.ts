import { IS_LIVE_API } from "@/config/env";
import type { InStoreDateRangeKey } from "@/lib/in-store/types";

export const IN_STORE_DATE_RANGE_OPTIONS: {
  value: InStoreDateRangeKey;
  label: string;
}[] = [
  { value: "all", label: "همه بازه‌ها" },
  { value: "7d", label: "۷ روز اخیر" },
  { value: "30d", label: "۳۰ روز اخیر" },
  { value: "90d", label: "۳ ماه اخیر" },
  { value: "1y", label: "یک سال اخیر" },
];

const RANGE_MS: Record<Exclude<InStoreDateRangeKey, "all">, number> = {
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
  "90d": 90 * 24 * 60 * 60 * 1000,
  "1y": 365 * 24 * 60 * 60 * 1000,
};

/**
 * Reference clock aligned with the mock fixtures (۱۴۰۴/۰۹/۲۵) so range filters
 * behave deterministically both in tests and in the browser. Live mode uses
 * the real clock instead — the fixture date would mislabel every real record.
 */
export const IN_STORE_REFERENCE_TIME = new Date(
  "2025-12-18T12:00:00+03:30",
).getTime();

function referenceNow(): number {
  return IS_LIVE_API ? Date.now() : IN_STORE_REFERENCE_TIME;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Computes signed calendar-day difference between a due date and reference clock
 * (positive = days remaining, 0 = due today, negative = overdue).
 */
export function getDaysUntilDue(
  isoDate: string,
  referenceMs: number = referenceNow(),
): number | null {
  const dueMs = new Date(isoDate).getTime();
  if (Number.isNaN(dueMs)) return null;
  const refDay = Math.floor(referenceMs / DAY_MS);
  const dueDay = Math.floor(dueMs / DAY_MS);
  return dueDay - refDay;
}

/**
 * Flags pending checks whose due date is overdue or within the next 7 days.
 */
export function isCheckDueSoon(
  status: string,
  dueDateIso: string,
  referenceMs: number = referenceNow(),
): boolean {
  if (status !== "pending") return false;
  const days = getDaysUntilDue(dueDateIso, referenceMs);
  return days !== null && days <= 7;
}

/**
 * Checks whether an ISO date string falls within the selected date-range filter.
 */
export function matchesDateRange(
  isoDate: string,
  range: InStoreDateRangeKey,
  referenceMs: number = referenceNow(),
): boolean {
  if (range === "all") return true;
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) return false;

  const span = RANGE_MS[range];
  // Allow upcoming due dates (checks) within the same window too.
  return Math.abs(referenceMs - timestamp) <= span;
}
