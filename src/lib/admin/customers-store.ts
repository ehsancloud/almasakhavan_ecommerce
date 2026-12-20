"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveAdminCustomers,
  fireLive,
  isBackendId,
  liveCreateCustomerParty,
  liveEnabled,
  liveUpdateCustomer,
} from "@/lib/live-mutations";
import type {
  AdminCustomer,
  AdminCustomerInput,
  AdminCustomerStatus,
} from "@/lib/admin/crm-types";
import { toCanonicalMobile } from "@/lib/mobile";
import { fetchLiveAdminOrders } from "@/lib/live-api";
import {
  computeCustomerCounts,
  isTestRecord,
} from "@/lib/customers/customer-counts";

/**
 * CUSTOMERS MOCK ADAPTER — single seam to replace with `/api/admin/customers`.
 */

const STORAGE_KEY = "almasakhavan_admin_customers_v1";
const CHANGE_EVENT = "almasakhavan:admin-customers";

/**
 * Baseline KPI totals matching Stage 3 spec:
 * کل مشتریان: ۲,۴۸۰ | مشتریان فعال: ۱,۹۳۸ | مشتریان جدید: ۸۴ | خرید تکراری: ۴۲٪
 */
export const CUSTOMERS_BASELINE = {
  total: 2480,
  active: 1938,
  newCustomers: 84,
  repeatRatePercent: 42,
} as const;

export const INITIAL_ADMIN_CUSTOMERS: AdminCustomer[] = [
  {
    id: "cust-1",
    fullName: "سارا رضایی",
    mobile: "09123456789",
    email: "sara.rezaei@example.com",
    joinedAt: "2025-05-12T09:30:00+03:30",
    orderCount: 8,
    totalSpent: 6840000,
    lastOrderAt: "2025-12-16T10:15:00+03:30",
    status: "active",
    address: {
      province: "تهران",
      city: "تهران",
      street: "خیابان ولیعصر، کوچه بهار، پلاک ۱۲، واحد ۳",
      postalCode: "1934512345",
    },
  },
  {
    id: "cust-2",
    fullName: "مهدی کریمی",
    mobile: "09121112233",
    email: "m.karimi@example.com",
    joinedAt: "2025-04-20T14:10:00+03:30",
    orderCount: 5,
    totalSpent: 4120000,
    lastOrderAt: "2025-12-15T16:40:00+03:30",
    status: "active",
    address: {
      province: "مرکزی",
      city: "اراک",
      street: "خیابان عباس‌آباد، مجتمع نگین، واحد ۷",
      postalCode: "3813654321",
    },
  },
  {
    id: "cust-3",
    fullName: "الهام محمدی",
    mobile: "09124445566",
    email: "elham.mohammadi@example.com",
    joinedAt: "2025-06-08T11:00:00+03:30",
    orderCount: 6,
    totalSpent: 5390000,
    lastOrderAt: "2025-12-14T18:20:00+03:30",
    status: "active",
    address: {
      province: "اصفهان",
      city: "اصفهان",
      street: "خیابان چهارباغ بالا، پلاک ۸۴",
      postalCode: "8163798765",
    },
  },
  {
    id: "cust-4",
    fullName: "رضا حسینی",
    mobile: "09357778899",
    email: "reza.hosseini@example.com",
    joinedAt: "2025-08-29T17:25:00+03:30",
    orderCount: 3,
    totalSpent: 2460000,
    lastOrderAt: "2025-12-13T12:10:00+03:30",
    status: "active",
    address: {
      province: "البرز",
      city: "کرج",
      street: "گوهردشت، بلوار موذن، پلاک ۴۱",
      postalCode: "3149765432",
    },
  },
  {
    id: "cust-5",
    fullName: "فاطمه احمدی",
    mobile: "09139990011",
    email: "f.ahmadi@example.com",
    joinedAt: "2025-03-11T10:00:00+03:30",
    orderCount: 11,
    totalSpent: 9850000,
    lastOrderAt: "2025-12-11T14:55:00+03:30",
    status: "active",
    address: {
      province: "فارس",
      city: "شیراز",
      street: "بلوار چمران، کوچه ۶، پلاک ۱۹",
      postalCode: "7185643210",
    },
  },
  {
    id: "cust-6",
    fullName: "علی جعفری",
    mobile: "09192223344",
    email: "ali.jafari@example.com",
    joinedAt: "2025-09-14T15:30:00+03:30",
    orderCount: 2,
    totalSpent: 1580000,
    lastOrderAt: "2025-12-09T09:50:00+03:30",
    status: "active",
    address: {
      province: "گیلان",
      city: "رشت",
      street: "خیابان گلسار، بلوار دیلمان، پلاک ۵۳",
      postalCode: "4165811223",
    },
  },
  {
    id: "cust-7",
    fullName: "نازنین صادقی",
    mobile: "09128887766",
    email: "n.sadeghi@example.com",
    joinedAt: "2025-07-02T13:15:00+03:30",
    orderCount: 1,
    totalSpent: 672000,
    lastOrderAt: "2025-11-28T11:20:00+03:30",
    status: "inactive",
    address: {
      province: "خراسان رضوی",
      city: "مشهد",
      street: "بلوار سجاد، خیابان بهارستان، پلاک ۲۸",
      postalCode: "9187855667",
    },
  },
  {
    id: "cust-8",
    fullName: "مجید نوری",
    mobile: "09115556677",
    email: "majid.nouri@example.com",
    joinedAt: "2025-02-17T08:45:00+03:30",
    orderCount: 4,
    totalSpent: 3920000,
    lastOrderAt: "2025-11-19T16:15:00+03:30",
    status: "blocked",
    address: {
      province: "مازندران",
      city: "ساری",
      street: "خیابان فرهنگ، کوچه ۱۸، پلاک ۷",
      postalCode: "4817833445",
    },
  },
];

function readCustomers(): AdminCustomer[] {
  if (typeof window === "undefined") return INITIAL_ADMIN_CUSTOMERS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_CUSTOMERS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as AdminCustomer[])
      : INITIAL_ADMIN_CUSTOMERS;
  } catch {
    return INITIAL_ADMIN_CUSTOMERS;
  }
}

function writeCustomers(items: AdminCustomer[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function createAdminCustomer(input: AdminCustomerInput): AdminCustomer {
  const current = readCustomers();
  const next: AdminCustomer = {
    id: `cust-${Date.now().toString(36)}`,
    fullName: input.fullName.trim(),
    mobile: toCanonicalMobile(input.mobile) ?? input.mobile.trim(),
    email: input.email.trim(),
    joinedAt: new Date().toISOString(),
    orderCount: 0,
    totalSpent: 0,
    lastOrderAt: null,
    status: input.status,
    address: {
      province: input.province.trim(),
      city: input.city.trim(),
      street: input.street.trim(),
      postalCode: input.postalCode.trim(),
    },
  };
  writeCustomers([next, ...current]);
  if (liveEnabled()) {
    // Backend has no admin create-customer endpoint; record a POS party.
    fireLive("customer create (party)", liveCreateCustomerParty(input));
  }
  return next;
}

export function updateAdminCustomer(
  id: string,
  input: AdminCustomerInput,
): AdminCustomer | null {
  const current = readCustomers();
  const index = current.findIndex((item) => item.id === id);
  if (index === -1) return null;

  const updated: AdminCustomer = {
    ...current[index],
    fullName: input.fullName.trim(),
    mobile: toCanonicalMobile(input.mobile) ?? input.mobile.trim(),
    email: input.email.trim(),
    status: input.status,
    address: {
      province: input.province.trim(),
      city: input.city.trim(),
      street: input.street.trim(),
      postalCode: input.postalCode.trim(),
    },
  };
  const next = [...current];
  next[index] = updated;
  writeCustomers(next);
  if (liveEnabled()) {
    fireLive(
      "customer update",
      isBackendId(id)
        ? liveUpdateCustomer(id, input)
        : liveCreateCustomerParty(input),
    );
  }
  return updated;
}

export function getCustomerStats(items: readonly AdminCustomer[]) {
  const countByStatus = (list: readonly AdminCustomer[], status: AdminCustomerStatus) =>
    list.filter((c) => c.status === status).length;
  const deltaTotal = items.length - INITIAL_ADMIN_CUSTOMERS.length;
  const deltaActive =
    countByStatus(items, "active") - countByStatus(INITIAL_ADMIN_CUSTOMERS, "active");

  if (IS_LIVE_API) {
    // Same definitions as every other panel (dedupe by mobile, test
    // records excluded, blocked in total but never in active).
    const counts = computeCustomerCounts(
      items.map((c) => ({
        id: c.id,
        fullName: c.fullName,
        mobile: c.mobile,
        email: c.email,
        status: c.status,
        channels: ["online" as const],
        createdAt: c.joinedAt,
      })),
      "online",
    );
    return {
      total: counts.total,
      active: counts.active,
      newCustomers: counts.new30d,
      repeatRatePercent:
        items.length === 0
          ? 0
          : Math.round(
              (items.filter((c) => c.orderCount > 1).length / items.length) *
                100,
            ),
    };
  }

  return {
    total: CUSTOMERS_BASELINE.total + deltaTotal,
    active: CUSTOMERS_BASELINE.active + deltaActive,
    newCustomers: CUSTOMERS_BASELINE.newCustomers + Math.max(0, deltaTotal),
    repeatRatePercent: CUSTOMERS_BASELINE.repeatRatePercent,
  };
}

function subscribe(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

const SERVER_SNAPSHOT = JSON.stringify(INITIAL_ADMIN_CUSTOMERS);

function getSnapshot(): string {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? SERVER_SNAPSHOT;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

let lastLiveCustomersSync = 0;
let liveCustomersSyncDone = false;
function syncLiveCustomers(onDone?: () => void) {
  if (!IS_LIVE_API) return;
  if (Date.now() - lastLiveCustomersSync < 30_000) {
    if (liveCustomersSyncDone) onDone?.();
    return;
  }
  lastLiveCustomersSync = Date.now();
  Promise.allSettled([fetchLiveAdminCustomers(), fetchLiveAdminOrders()])
    .then(([customersResult, ordersResult]) => {
      if (customersResult.status !== "fulfilled") {
        lastLiveCustomersSync = 0;
        return;
      }
      const customers = customersResult.value.filter(
        (c) => !isTestRecord(c.fullName, c.email),
      );
      // Real order customers who never registered (or are missing from
      // /admin/customers) still belong in the list, keyed by mobile.
      if (ordersResult.status === "fulfilled") {
        const byMobile = new Map(
          customers.map((c) => [toCanonicalMobile(c.mobile) ?? c.mobile, c]),
        );
        for (const order of ordersResult.value) {
          const mobile =
            toCanonicalMobile(order.customerMobile) ?? order.customerMobile;
          if (!mobile || isTestRecord(order.customerName)) continue;
          const existing = byMobile.get(mobile);
          const orderSpent =
            order.backendStatus === "CANCELED" ||
            order.backendStatus === "CANCELLED"
              ? 0
              : order.total;
          if (existing) {
            existing.orderCount = Math.max(existing.orderCount, 0);
            if (!existing.lastOrderAt || order.createdAt > existing.lastOrderAt) {
              existing.lastOrderAt = order.createdAt;
            }
          } else {
            const derived: AdminCustomer = {
              id: order.customerId || `order-customer-${mobile}`,
              fullName: order.customerName || "مشتری سفارش",
              mobile,
              email: "",
              joinedAt: order.createdAt,
              orderCount: 1,
              totalSpent: orderSpent,
              lastOrderAt: order.createdAt,
              status: "active",
              address: {
                province: "",
                city: "",
                street: order.shippingAddress === "—" ? "" : order.shippingAddress,
                postalCode: "",
              },
            };
            byMobile.set(mobile, derived);
            customers.push(derived);
          }
        }
        // Recompute order counts/spend for derived + matched customers
        // from the orders themselves when the API aggregate is absent.
        const orderAgg = new Map<string, { count: number; spent: number }>();
        for (const order of ordersResult.value) {
          const mobile =
            toCanonicalMobile(order.customerMobile) ?? order.customerMobile;
          if (!mobile) continue;
          const agg = orderAgg.get(mobile) ?? { count: 0, spent: 0 };
          agg.count += 1;
          if (
            order.backendStatus !== "CANCELED" &&
            order.backendStatus !== "CANCELLED" &&
            order.backendStatus !== "REFUNDED"
          ) {
            agg.spent += order.total;
          }
          orderAgg.set(mobile, agg);
        }
        for (const customer of customers) {
          const agg = orderAgg.get(
            toCanonicalMobile(customer.mobile) ?? customer.mobile,
          );
          if (agg) {
            if (customer.orderCount === 0) customer.orderCount = agg.count;
            if (customer.totalSpent === 0) customer.totalSpent = agg.spent;
          }
        }
      }
      writeCustomers(customers);
    })
    .catch(() => {
      lastLiveCustomersSync = 0;
    })
    .finally(() => {
      liveCustomersSyncDone = true;
      onDone?.();
    });
}

export function useAdminCustomers(): { customers: AdminCustomer[]; ready: boolean } {
  const [liveReady, setLiveReady] = useState(
    !IS_LIVE_API || liveCustomersSyncDone,
  );
  useEffect(() => {
    syncLiveCustomers(() => setLiveReady(true));
  }, []);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  // Live mode: never flash seed/sample (or stale test) customers before
  // the first backend sync lands.
  if (IS_LIVE_API && !liveReady) return { customers: [], ready: false };
  try {
    const parsed = JSON.parse(raw) as AdminCustomer[];
    const customers = Array.isArray(parsed) ? parsed : INITIAL_ADMIN_CUSTOMERS;
    return {
      customers: IS_LIVE_API
        ? customers.filter((c) => !isTestRecord(c.fullName, c.email))
        : customers,
      ready: true,
    };
  } catch {
    return {
      customers: IS_LIVE_API ? [] : INITIAL_ADMIN_CUSTOMERS,
      ready: true,
    };
  }
}
