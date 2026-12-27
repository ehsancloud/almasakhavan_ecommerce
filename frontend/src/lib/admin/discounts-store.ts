"use client";

import { useEffect, useSyncExternalStore } from "react";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveCoupons,
  fireLive,
  isBackendId,
  liveCreateCoupon,
  liveDeleteCoupon,
  liveEnabled,
  liveUpdateCoupon,
} from "@/lib/live-mutations";
import type {
  AdminDiscount,
  AdminDiscountInput,
  AdminDiscountStatus,
  AdminDiscountType,
} from "@/lib/admin/stage4-types";
import { formatToman, toPersianDigits } from "@/lib/admin/format";

/**
 * DISCOUNTS MOCK ADAPTER — single seam to replace with `/api/admin/discounts`.
 */

const STORAGE_KEY = "almasakhavan_admin_discounts_v1";
const CHANGE_EVENT = "almasakhavan:admin-discounts";

/**
 * Baseline KPIs matching Stage 4 spec:
 * کل کدها: ۲۴ | کدهای فعال: ۸ | استفاده این ماه: ۱۲۸ | تخفیف اعطاشده: ۸,۴۰۰,۰۰۰
 */
export const DISCOUNTS_BASELINE = {
  total: 24,
  active: 8,
  monthlyUses: 128,
  totalGrantedAmount: 8400000,
} as const;

export const DISCOUNT_TYPE_OPTIONS: { value: AdminDiscountType; label: string }[] = [
  { value: "percentage", label: "درصدی" },
  { value: "fixed", label: "مبلغ ثابت (تومان)" },
  { value: "free_shipping", label: "ارسال رایگان" },
];

export function formatDiscountValue(discount: Pick<AdminDiscount, "type" | "value">): string {
  if (discount.type === "free_shipping") return "ارسال رایگان";
  if (discount.type === "percentage") return `${toPersianDigits(discount.value)} درصد`;
  return formatToman(discount.value);
}

export const INITIAL_ADMIN_DISCOUNTS: AdminDiscount[] = [
  {
    id: "dsc-1",
    title: "خرید اول",
    code: "FIRST10",
    type: "percentage",
    value: 10,
    minOrderAmount: 300000,
    usageLimit: 500,
    usedCount: 64,
    startDate: "۱۴۰۴/۰۹/۰۱",
    endDate: "۱۴۰۴/۱۲/۲۹",
    oncePerCustomer: true,
    status: "active",
  },
  {
    id: "dsc-2",
    title: "یلدا",
    code: "YALDA",
    type: "percentage",
    value: 15,
    minOrderAmount: 600000,
    usageLimit: 200,
    usedCount: 41,
    startDate: "۱۴۰۴/۰۹/۲۵",
    endDate: "۱۴۰۴/۱۰/۰۵",
    oncePerCustomer: true,
    status: "active",
  },
  {
    id: "dsc-3",
    title: "ارسال رایگان",
    code: "FREE",
    type: "free_shipping",
    value: 0,
    minOrderAmount: 750000,
    usageLimit: 300,
    usedCount: 18,
    startDate: "۱۴۰۴/۰۹/۱۰",
    endDate: "۱۴۰۴/۱۱/۳۰",
    oncePerCustomer: false,
    status: "active",
  },
  {
    id: "dsc-4",
    title: "مشتریان وفادار",
    code: "VIP",
    type: "fixed",
    value: 120000,
    minOrderAmount: 1000000,
    usageLimit: 100,
    usedCount: 27,
    startDate: "۱۴۰۴/۰۸/۰۱",
    endDate: "۱۴۰۵/۰۱/۳۱",
    oncePerCustomer: false,
    status: "active",
  },
  {
    id: "dsc-5",
    title: "جشنواره پاییزه",
    code: "AUTUMN20",
    type: "percentage",
    value: 20,
    minOrderAmount: 900000,
    usageLimit: 150,
    usedCount: 148,
    startDate: "۱۴۰۴/۰۷/۰۱",
    endDate: "۱۴۰۴/۰۸/۳۰",
    oncePerCustomer: true,
    status: "expired",
  },
  {
    id: "dsc-6",
    title: "همکاری عمده",
    code: "B2B500",
    type: "fixed",
    value: 500000,
    minOrderAmount: 5000000,
    usageLimit: 50,
    usedCount: 9,
    startDate: "۱۴۰۴/۰۹/۰۱",
    endDate: "۱۴۰۴/۱۲/۲۰",
    oncePerCustomer: false,
    status: "inactive",
  },
];

function readDiscounts(): AdminDiscount[] {
  if (typeof window === "undefined") return INITIAL_ADMIN_DISCOUNTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_DISCOUNTS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as AdminDiscount[])
      : INITIAL_ADMIN_DISCOUNTS;
  } catch {
    return INITIAL_ADMIN_DISCOUNTS;
  }
}

function writeDiscounts(items: AdminDiscount[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function createAdminDiscount(input: AdminDiscountInput): AdminDiscount {
  const current = readDiscounts();
  const next: AdminDiscount = {
    id: `dsc-${Date.now().toString(36)}`,
    title: input.title.trim(),
    code: input.code.trim().toUpperCase(),
    type: input.type,
    value: input.type === "free_shipping" ? 0 : input.value,
    minOrderAmount: input.minOrderAmount,
    usageLimit: input.usageLimit,
    usedCount: 0,
    startDate: input.startDate.trim(),
    endDate: input.endDate.trim(),
    oncePerCustomer: input.oncePerCustomer,
    status: input.status,
  };
  writeDiscounts([next, ...current]);
  if (liveEnabled()) {
    fireLive(
      "coupon create",
      liveCreateCoupon(input).then((created) => {
        writeDiscounts(
          readDiscounts().map((item) => (item.id === next.id ? created : item)),
        );
      }),
    );
  }
  return next;
}

export function updateAdminDiscount(
  id: string,
  input: AdminDiscountInput,
): AdminDiscount | null {
  const current = readDiscounts();
  const index = current.findIndex((item) => item.id === id);
  if (index === -1) return null;

  const updated: AdminDiscount = {
    ...current[index],
    title: input.title.trim(),
    code: input.code.trim().toUpperCase(),
    type: input.type,
    value: input.type === "free_shipping" ? 0 : input.value,
    minOrderAmount: input.minOrderAmount,
    usageLimit: input.usageLimit,
    startDate: input.startDate.trim(),
    endDate: input.endDate.trim(),
    oncePerCustomer: input.oncePerCustomer,
    status: input.status,
  };
  const next = [...current];
  next[index] = updated;
  writeDiscounts(next);
  if (liveEnabled()) {
    const work = isBackendId(id)
      ? liveUpdateCoupon(id, input)
      : liveCreateCoupon(input);
    fireLive(
      "coupon update",
      work.then((saved) => {
        writeDiscounts(
          readDiscounts().map((item) => (item.id === id ? saved : item)),
        );
      }),
    );
  }
  return updated;
}

export function deleteAdminDiscount(id: string): boolean {
  const current = readDiscounts();
  const next = current.filter((item) => item.id !== id);
  if (next.length === current.length) return false;
  writeDiscounts(next);
  if (liveEnabled() && isBackendId(id)) {
    fireLive("coupon delete", liveDeleteCoupon(id));
  }
  return true;
}

export function getDiscountStats(items: readonly AdminDiscount[]) {
  const count = (list: readonly AdminDiscount[], status: AdminDiscountStatus) =>
    list.filter((item) => item.status === status).length;

  if (IS_LIVE_API) {
    return {
      total: items.length,
      active: count(items, "active"),
      monthlyUses: items.reduce((sum, item) => sum + item.usedCount, 0),
      // Granted amount is not derivable from the coupon list alone.
      totalGrantedAmount: 0,
    };
  }

  return {
    total: DISCOUNTS_BASELINE.total + (items.length - INITIAL_ADMIN_DISCOUNTS.length),
    active:
      DISCOUNTS_BASELINE.active +
      (count(items, "active") - count(INITIAL_ADMIN_DISCOUNTS, "active")),
    monthlyUses: DISCOUNTS_BASELINE.monthlyUses,
    totalGrantedAmount: DISCOUNTS_BASELINE.totalGrantedAmount,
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

const SERVER_SNAPSHOT = JSON.stringify(INITIAL_ADMIN_DISCOUNTS);

function getSnapshot(): string {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? SERVER_SNAPSHOT;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

let lastLiveDiscountsSync = 0;
function syncLiveDiscounts() {
  if (!IS_LIVE_API || Date.now() - lastLiveDiscountsSync < 30_000) return;
  lastLiveDiscountsSync = Date.now();
  fetchLiveCoupons()
    .then((discounts) => writeDiscounts(discounts))
    .catch(() => {
      lastLiveDiscountsSync = 0;
    });
}

export function useAdminDiscounts(): { discounts: AdminDiscount[]; ready: boolean } {
  useEffect(syncLiveDiscounts, []);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  try {
    const parsed = JSON.parse(raw) as AdminDiscount[];
    return {
      discounts: Array.isArray(parsed) ? parsed : INITIAL_ADMIN_DISCOUNTS,
      ready: true,
    };
  } catch {
    return { discounts: INITIAL_ADMIN_DISCOUNTS, ready: true };
  }
}
