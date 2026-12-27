import { toCanonicalMobile } from "@/lib/mobile";

/**
 * SINGLE CUSTOMER-COUNT DEFINITIONS (live mode).
 *
 * Every panel (admin dashboard, /admin/customers, /in-store/customers,
 * reports) must derive its customer numbers from the same unified list
 * (online users + POS parties merged by canonical mobile) through this
 * helper, so the panels can never disagree again:
 *
 * - total:      unique mobiles in the channel, excluding test records
 *               (DEEPTEST / deep-test) — soft-deleted records never reach
 *               the frontend because the backend lists filter deletedAt.
 * - active:     subset of total with status "active" (blocked/inactive
 *               are in total, never in active).
 * - newToday:   subset of total created on the current Tehran calendar day.
 * - new30d:     subset of total created in the last 30 days.
 * - uniqueTotal: unique mobiles across BOTH channels (same exclusions).
 *
 * The backend dashboard `newCustomers30d` is deliberately NOT used for
 * display: it counts every CUSTOMER row created in 30 days including
 * soft-deleted/blocked/test rows, which is how the dashboard showed ۱۱
 * while the customers list showed ۹.
 */

export type CustomerCountChannel = "online" | "in_store";

export interface CountableCustomer {
  id: string;
  fullName: string;
  mobile: string;
  email?: string;
  group?: string;
  note?: string;
  status: "active" | "inactive" | "blocked";
  channels: CustomerCountChannel[];
  createdAt: string;
}

export interface CustomerCounts {
  total: number;
  active: number;
  blocked: number;
  inactive: number;
  newToday: number;
  new30d: number;
  sharedWithOtherChannel: number;
  uniqueTotal: number;
}

/** Test artifacts (deep-test runs) must never inflate live counts/lists. */
export function isTestRecord(...fields: (string | null | undefined)[]): boolean {
  return fields.some(
    (field) => typeof field === "string" && /deeptest|deep[-_\s]?test/i.test(field),
  );
}

const tehranDayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function tehranDayKey(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "" : tehranDayFormatter.format(date);
}

/** Dedupe by canonical mobile (fallback: id), drop test records. */
export function dedupeCountableCustomers<T extends CountableCustomer>(
  customers: readonly T[],
): T[] {
  const byKey = new Map<string, T>();
  for (const customer of customers) {
    if (
      isTestRecord(customer.fullName, customer.email, customer.group, customer.note)
    ) {
      continue;
    }
    const key = toCanonicalMobile(customer.mobile) ?? customer.mobile ?? customer.id;
    if (!key) continue;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, customer);
      continue;
    }
    // Same person in both channels: union channels, blocked wins,
    // otherwise active wins; keep the earliest creation date.
    byKey.set(key, {
      ...existing,
      channels: Array.from(new Set([...existing.channels, ...customer.channels])),
      status:
        existing.status === "blocked" || customer.status === "blocked"
          ? "blocked"
          : existing.status === "active" || customer.status === "active"
            ? "active"
            : "inactive",
      createdAt:
        existing.createdAt && customer.createdAt
          ? existing.createdAt < customer.createdAt
            ? existing.createdAt
            : customer.createdAt
          : existing.createdAt || customer.createdAt,
    });
  }
  return Array.from(byKey.values());
}

export function computeCustomerCounts(
  customers: readonly CountableCustomer[],
  channel: CustomerCountChannel,
  now: Date = new Date(),
): CustomerCounts {
  const unique = dedupeCountableCustomers(customers);
  const inChannel = unique.filter((c) => c.channels.includes(channel));
  const todayKey = tehranDayKey(now);
  const since30d = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const createdMs = (c: CountableCustomer) => new Date(c.createdAt).getTime();
  return {
    total: inChannel.length,
    active: inChannel.filter((c) => c.status === "active").length,
    blocked: inChannel.filter((c) => c.status === "blocked").length,
    inactive: inChannel.filter((c) => c.status === "inactive").length,
    newToday: inChannel.filter((c) => tehranDayKey(c.createdAt) === todayKey).length,
    new30d: inChannel.filter((c) => createdMs(c) >= since30d).length,
    sharedWithOtherChannel: inChannel.filter((c) => c.channels.length > 1).length,
    uniqueTotal: unique.length,
  };
}
