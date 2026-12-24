"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type {
  AdminOrder,
  AdminOrderItem,
  AdminOrderStatus,
  AdminOrderTimelineEntry,
  OrderEditHistoryEntry,
} from "@/lib/admin/crm-types";
import { downloadCsvFile } from "@/lib/admin/csv";
import { formatJalaliDate, formatToman, toPersianDigits } from "@/lib/admin/format";
import { STORAGE_KEYS } from "@/lib/config/storage-keys";
import { resolveStatus } from "@/lib/admin/status";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveAdminOrders } from "@/lib/live-api";
import { isTestRecord } from "@/lib/customers/customer-counts";
import {
  fireLive,
  liveEditOrder,
  liveEnabled,
  liveUpdateOrderStatus,
} from "@/lib/live-mutations";

/**
 * ORDERS MOCK ADAPTER — single seam to replace with `/api/admin/orders`.
 */

const STORAGE_KEY = STORAGE_KEYS.adminOrders;
const CHANGE_EVENT = "almasakhavan:admin-orders";

/**
 * Baseline KPI totals matching Stage 3 spec:
 * کل سفارش‌ها: ۱,۲۷۵ | در انتظار بررسی: ۱۲ | در حال پردازش: ۲۸ | تحویل شده: ۱,۱۸۵
 */
export const ORDERS_BASELINE = {
  total: 1275,
  pendingReview: 12,
  processing: 28,
  delivered: 1185,
} as const;

export const ORDER_STATUS_OPTIONS: { value: AdminOrderStatus; label: string }[] = [
  { value: "pending_review", label: "در حال بررسی" },
  { value: "paid", label: "پرداخت شده" },
  { value: "processing", label: "در حال پردازش" },
  { value: "delivered", label: "تحویل شده" },
  { value: "completed", label: "تکمیل شده" },
];

export const INITIAL_ADMIN_ORDERS: AdminOrder[] = [
  {
    code: "10025",
    customerId: "cust-1",
    customerName: "سارا رضایی",
    customerMobile: "09123456789",
    paymentMethod: "پرداخت آنلاین",
    shippingMethod: "پست پیشتاز",
    shippingAddress: "تهران، تهران، خیابان ولیعصر، کوچه بهار، پلاک ۱۲، واحد ۳",
    createdAt: "2025-12-16T10:15:00+03:30",
    status: "processing",
    items: [
      {
        productId: "tarom-hashemi",
        title: "برنج طارم هاشمی",
        weight: "۱۰ کیلوگرم",
        quantity: 2,
        unitPrice: 331500,
        image: "/دسته بندی (1).png",
      },
      {
        productId: "hashemi-momtaz",
        title: "برنج هاشمی ممتاز",
        weight: "۱۰ کیلوگرم",
        quantity: 1,
        unitPrice: 324000,
        image: "/دسته بندی (4).png",
      },
      {
        productId: "fajr-classic",
        title: "برنج فجر",
        weight: "۱۰ کیلوگرم",
        quantity: 1,
        unitPrice: 215000,
        image: "/دسته بندی (4).png",
      },
    ],
    subtotal: 1202000,
    shippingCost: 88000,
    total: 1290000,
    timelineDates: {
      submittedAt: "2025-12-16T10:15:00+03:30",
      paidAt: "2025-12-16T10:18:00+03:30",
      preparingAt: "2025-12-16T12:40:00+03:30",
      deliveredAt: null,
    },
  },
  {
    code: "10024",
    customerId: "cust-2",
    customerName: "مهدی کریمی",
    customerMobile: "09121112233",
    paymentMethod: "پرداخت آنلاین",
    shippingMethod: "پست پیشتاز",
    shippingAddress: "مرکزی، اراک، خیابان عباس‌آباد، مجتمع نگین، واحد ۷",
    createdAt: "2025-12-15T16:40:00+03:30",
    status: "delivered",
    items: [
      {
        productId: "sadri",
        title: "برنج صدری",
        weight: "۵ کیلوگرم",
        quantity: 2,
        unitPrice: 336000,
        image: "/دسته بندی (3).png",
      },
    ],
    subtotal: 672000,
    shippingCost: 0,
    total: 672000,
    timelineDates: {
      submittedAt: "2025-12-15T16:40:00+03:30",
      paidAt: "2025-12-15T16:44:00+03:30",
      preparingAt: "2025-12-15T19:10:00+03:30",
      deliveredAt: "2025-12-16T13:25:00+03:30",
    },
  },
  {
    code: "10023",
    customerId: "cust-3",
    customerName: "الهام محمدی",
    customerMobile: "09124445566",
    paymentMethod: "پرداخت آنلاین",
    shippingMethod: "باربری مطمئن",
    shippingAddress: "اصفهان، اصفهان، خیابان چهارباغ بالا، پلاک ۸۴",
    createdAt: "2025-12-14T18:20:00+03:30",
    status: "completed",
    items: [
      {
        productId: "hashemi-royal",
        title: "برنج هاشمی رویال ۱۰ کیلویی",
        weight: "۱۰ کیلوگرم",
        quantity: 4,
        unitPrice: 485000,
        image: "/دسته بندی (2).png",
      },
      {
        productId: "saffron-negin",
        title: "زعفران نگین قائنات",
        weight: "۵ گرم",
        quantity: 1,
        unitPrice: 460000,
        image: "/saffron-negin.svg",
      },
    ],
    subtotal: 2400000,
    shippingCost: 50000,
    total: 2450000,
    timelineDates: {
      submittedAt: "2025-12-14T18:20:00+03:30",
      paidAt: "2025-12-14T18:23:00+03:30",
      preparingAt: "2025-12-15T09:05:00+03:30",
      deliveredAt: "2025-12-16T11:45:00+03:30",
    },
  },
  {
    code: "10022",
    customerId: "cust-4",
    customerName: "رضا حسینی",
    customerMobile: "09357778899",
    paymentMethod: "پرداخت آنلاین",
    shippingMethod: "پست پیشتاز",
    shippingAddress: "البرز، کرج، گوهردشت، بلوار موذن، پلاک ۴۱",
    createdAt: "2025-12-13T12:10:00+03:30",
    status: "paid",
    items: [
      {
        productId: "irani-grade-1",
        title: "برنج ایرانی درجه یک",
        weight: "۵ کیلوگرم",
        quantity: 3,
        unitPrice: 320000,
        image: "/دسته بندی (2).png",
      },
    ],
    subtotal: 960000,
    shippingCost: 65000,
    total: 1025000,
    timelineDates: {
      submittedAt: "2025-12-13T12:10:00+03:30",
      paidAt: "2025-12-13T12:15:00+03:30",
      preparingAt: null,
      deliveredAt: null,
    },
  },
  {
    code: "10021",
    customerId: "cust-5",
    customerName: "فاطمه احمدی",
    customerMobile: "09139990011",
    paymentMethod: "پرداخت آنلاین",
    shippingMethod: "پست پیشتاز",
    shippingAddress: "فارس، شیراز، بلوار چمران، کوچه ۶، پلاک ۱۹",
    createdAt: "2025-12-11T14:55:00+03:30",
    status: "delivered",
    items: [
      {
        productId: "smoked-momtaz",
        title: "برنج دودی ممتاز",
        weight: "۵ کیلوگرم",
        quantity: 2,
        unitPrice: 365000,
        image: "/دسته بندی (5).png",
      },
      {
        productId: "tea-black",
        title: "چای سیاه بهاره لاهیجان",
        weight: "۵۰۰ گرم",
        quantity: 2,
        unitPrice: 189000,
        image: "/tea-black.svg",
      },
    ],
    subtotal: 1108000,
    shippingCost: 72000,
    total: 1180000,
    timelineDates: {
      submittedAt: "2025-12-11T14:55:00+03:30",
      paidAt: "2025-12-11T14:59:00+03:30",
      preparingAt: "2025-12-12T08:30:00+03:30",
      deliveredAt: "2025-12-14T15:10:00+03:30",
    },
  },
  {
    code: "10020",
    customerId: "cust-6",
    customerName: "علی جعفری",
    customerMobile: "09192223344",
    paymentMethod: "پرداخت آنلاین",
    shippingMethod: "پست پیشتاز",
    shippingAddress: "گیلان، رشت، خیابان گلسار، بلوار دیلمان، پلاک ۵۳",
    createdAt: "2025-12-09T09:50:00+03:30",
    status: "pending_review",
    items: [
      {
        productId: "tarom-hashemi",
        title: "برنج طارم هاشمی",
        weight: "۱۰ کیلوگرم",
        quantity: 1,
        unitPrice: 331500,
        image: "/دسته بندی (1).png",
      },
    ],
    subtotal: 331500,
    shippingCost: 58500,
    total: 390000,
    timelineDates: {
      submittedAt: "2025-12-09T09:50:00+03:30",
      paidAt: null,
      preparingAt: null,
      deliveredAt: null,
    },
  },
  {
    code: "10019",
    customerId: "cust-1",
    customerName: "سارا رضایی",
    customerMobile: "09123456789",
    paymentMethod: "پرداخت آنلاین",
    shippingMethod: "پست پیشتاز",
    shippingAddress: "تهران، تهران، خیابان ولیعصر، کوچه بهار، پلاک ۱۲، واحد ۳",
    createdAt: "2025-12-02T11:30:00+03:30",
    status: "completed",
    items: [
      {
        productId: "hashemi-momtaz",
        title: "برنج هاشمی ممتاز",
        weight: "۱۰ کیلوگرم",
        quantity: 2,
        unitPrice: 324000,
        image: "/دسته بندی (4).png",
      },
    ],
    subtotal: 648000,
    shippingCost: 0,
    total: 648000,
    timelineDates: {
      submittedAt: "2025-12-02T11:30:00+03:30",
      paidAt: "2025-12-02T11:33:00+03:30",
      preparingAt: "2025-12-02T15:15:00+03:30",
      deliveredAt: "2025-12-04T14:20:00+03:30",
    },
  },
  {
    code: "10018",
    customerId: "cust-5",
    customerName: "فاطمه احمدی",
    customerMobile: "09139990011",
    paymentMethod: "پرداخت آنلاین",
    shippingMethod: "پست پیشتاز",
    shippingAddress: "فارس، شیراز، بلوار چمران، کوچه ۶، پلاک ۱۹",
    createdAt: "2025-11-28T13:05:00+03:30",
    status: "processing",
    items: [
      {
        productId: "fajr-classic",
        title: "برنج فجر",
        weight: "۱۰ کیلوگرم",
        quantity: 3,
        unitPrice: 215000,
        image: "/دسته بندی (4).png",
      },
    ],
    subtotal: 645000,
    shippingCost: 65000,
    total: 710000,
    timelineDates: {
      submittedAt: "2025-11-28T13:05:00+03:30",
      paidAt: "2025-11-28T13:09:00+03:30",
      preparingAt: "2025-11-28T16:45:00+03:30",
      deliveredAt: null,
    },
  },
];

function readOrders(): AdminOrder[] {
  if (typeof window === "undefined") return INITIAL_ADMIN_ORDERS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_ORDERS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as AdminOrder[])
      : INITIAL_ADMIN_ORDERS;
  } catch {
    return INITIAL_ADMIN_ORDERS;
  }
}

function writeOrders(items: AdminOrder[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function updateAdminOrderStatus(
  code: string,
  nextStatus: AdminOrderStatus,
): AdminOrder | null {
  const current = readOrders();
  const index = current.findIndex((order) => order.code === code);
  if (index === -1) return null;

  const target = current[index];
  const nowIso = new Date().toISOString();
  const timelineDates = { ...target.timelineDates };

  if (nextStatus === "paid" || nextStatus === "processing" || nextStatus === "delivered" || nextStatus === "completed") {
    timelineDates.paidAt = timelineDates.paidAt ?? nowIso;
  }
  if (nextStatus === "processing" || nextStatus === "delivered" || nextStatus === "completed") {
    timelineDates.preparingAt = timelineDates.preparingAt ?? nowIso;
  }
  if (nextStatus === "delivered" || nextStatus === "completed") {
    timelineDates.deliveredAt = timelineDates.deliveredAt ?? nowIso;
  } else {
    timelineDates.deliveredAt = null;
  }

  const updated: AdminOrder = {
    ...target,
    status: nextStatus,
    timelineDates,
  };
  const next = [...current];
  next[index] = updated;
  writeOrders(next);
  if (liveEnabled()) {
    fireLive("order status", liveUpdateOrderStatus(code, nextStatus));
  }
  return updated;
}

/**
 * Persists a newly placed storefront checkout order into the shared admin orders store
 * so it immediately appears in `/admin/orders` and unified customer profiles (D02 / D03).
 */
export function createOnlineAdminOrder(order: AdminOrder): AdminOrder {
  const current = readOrders();
  const filtered = current.filter((item) => item.code !== order.code);
  writeOrders([order, ...filtered]);
  return order;
}

/**
 * Full order update for `super_admin` (`orders.edit` — D11).
 * Appends an immutable history entry with actor name, timestamp, and diff summary.
 */
export function updateAdminOrderFull(
  code: string,
  patch: {
    status: AdminOrderStatus;
    customerName: string;
    customerMobile: string;
    shippingAddress: string;
    shippingMethod: string;
    shippingCost: number;
    paymentMethod: string;
    discount: number;
    internalNote: string;
    items: AdminOrderItem[];
  },
  actorName: string,
  diffSummary: string,
): AdminOrder | null {
  const current = readOrders();
  const index = current.findIndex((order) => order.code === code);
  if (index === -1) return null;

  const target = current[index];
  const nowIso = new Date().toISOString();
  const subtotal = patch.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0,
  );
  const discount = Math.max(0, Math.min(subtotal, Math.round(patch.discount)));
  const shippingCost = Math.max(0, Math.round(patch.shippingCost));
  const total = Math.max(0, subtotal - discount + shippingCost);

  const timelineDates = { ...target.timelineDates };
  if (
    patch.status === "paid" ||
    patch.status === "processing" ||
    patch.status === "delivered" ||
    patch.status === "completed"
  ) {
    timelineDates.paidAt = timelineDates.paidAt ?? nowIso;
  }
  if (
    patch.status === "processing" ||
    patch.status === "delivered" ||
    patch.status === "completed"
  ) {
    timelineDates.preparingAt = timelineDates.preparingAt ?? nowIso;
  }
  if (patch.status === "delivered" || patch.status === "completed") {
    timelineDates.deliveredAt = timelineDates.deliveredAt ?? nowIso;
  }

  const historyEntry: OrderEditHistoryEntry = {
    id: `hist-${Date.now().toString(36)}`,
    at: nowIso,
    actorName,
    summary: diffSummary,
  };

  const updated: AdminOrder = {
    ...target,
    status: patch.status,
    customerName: patch.customerName.trim(),
    customerMobile: patch.customerMobile.trim(),
    shippingAddress: patch.shippingAddress.trim(),
    shippingMethod: patch.shippingMethod.trim(),
    shippingCost,
    paymentMethod: patch.paymentMethod.trim(),
    subtotal,
    discount,
    total,
    internalNote: patch.internalNote.trim(),
    items: patch.items,
    timelineDates,
    editHistory: [historyEntry, ...(target.editHistory ?? [])],
  };

  const next = [...current];
  next[index] = updated;
  writeOrders(next);
  if (liveEnabled()) {
    fireLive(
      "order edit",
      liveEditOrder(code, {
        status: patch.status,
        shippingCost: patch.shippingCost,
        discount: patch.discount,
        internalNote: patch.internalNote,
        shippingAddress: patch.shippingAddress,
      }),
    );
  }
  return updated;
}

export function buildOrderTimelineSteps(order: AdminOrder): AdminOrderTimelineEntry[] {
  const rankByStatus: Record<AdminOrderStatus, number> = {
    pending_review: 1,
    paid: 2,
    processing: 3,
    delivered: 4,
    completed: 4,
  };
  const rank = rankByStatus[order.status];

  return [
    {
      step: 1,
      title: "ثبت سفارش",
      description: "سفارش مشتری در سامانه الماس اخوان ثبت شد.",
      at: order.timelineDates.submittedAt,
      done: rank >= 1,
    },
    {
      step: 2,
      title: "پرداخت موفق",
      description: `تراکنش از طریق ${order.paymentMethod} تأیید شد.`,
      at: rank >= 2 ? order.timelineDates.paidAt : null,
      done: rank >= 2,
    },
    {
      step: 3,
      title: "در حال آماده‌سازی",
      description: "بسته‌بندی و کنترل کیفیت اقلام سفارش در انبار.",
      at: rank >= 3 ? order.timelineDates.preparingAt : null,
      done: rank >= 3,
    },
    {
      step: 4,
      // Pickup orders are never "sent": they become ready to pick up.
      title: order.shippingMethod.includes("حضوری")
        ? "آماده تحویل حضوری"
        : "ارسال و تحویل به مشتری",
      description: order.shippingMethod.includes("حضوری")
        ? "سفارش آماده تحویل حضوری از فروشگاه است."
        : `تحویل مرسوله از طریق ${order.shippingMethod}.`,
      at: rank >= 4 ? order.timelineDates.deliveredAt : null,
      done: rank >= 4,
    },
  ];
}

export function getOrderStats(items: readonly AdminOrder[]) {
  const count = (list: readonly AdminOrder[], status: AdminOrderStatus) =>
    list.filter((order) => order.status === status).length;

  // Live mode: derive straight from the live-synced list — no sample baseline.
  if (IS_LIVE_API) {
    return {
      total: items.length,
      pendingReview: count(items, "pending_review"),
      processing: count(items, "processing"),
      delivered: count(items, "delivered") + count(items, "completed"),
    };
  }

  return {
    total: ORDERS_BASELINE.total + (items.length - INITIAL_ADMIN_ORDERS.length),
    pendingReview:
      ORDERS_BASELINE.pendingReview +
      (count(items, "pending_review") - count(INITIAL_ADMIN_ORDERS, "pending_review")),
    processing:
      ORDERS_BASELINE.processing +
      (count(items, "processing") - count(INITIAL_ADMIN_ORDERS, "processing")),
    delivered:
      ORDERS_BASELINE.delivered +
      (count(items, "delivered") - count(INITIAL_ADMIN_ORDERS, "delivered")),
  };
}

export function formatOrderNumber(code: string): string {
  // Backend order numbers already include the leading "#" (e.g. "#10002");
  // strip any existing hashes so the result always shows a single "#".
  return `#${toPersianDigits(code.replace(/^#+/, ""))}`;
}

/**
 * Exports orders to a UTF-8 BOM CSV file compatible with Excel (Persian text preserved).
 */
export function exportOrdersCsv(orders: readonly AdminOrder[]) {
  const header = ["شماره سفارش", "نام مشتری", "شماره همراه", "تاریخ", "مبلغ کل", "وضعیت"];
  const rows = orders.map((order) => [
    `#${order.code.replace(/^#+/, "")}`,
    order.customerName,
    order.customerMobile,
    formatJalaliDate(order.createdAt),
    formatToman(order.total),
    resolveStatus(order.status).label,
  ]);
  downloadCsvFile("almasakhavan-orders.csv", header, rows);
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

const SERVER_SNAPSHOT = JSON.stringify(INITIAL_ADMIN_ORDERS);

function getSnapshot(): string {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? SERVER_SNAPSHOT;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

let lastLiveOrdersSync = 0;
let liveOrdersSyncInFlight = false;
let liveOrdersSyncDone = false;

/** Live mode: refresh admin orders from the backend (admin session required). */
function syncLiveOrders(onDone?: () => void) {
  if (!IS_LIVE_API) return;
  if (liveOrdersSyncInFlight) return;
  if (Date.now() - lastLiveOrdersSync < 30_000) {
    if (liveOrdersSyncDone) onDone?.();
    return;
  }
  liveOrdersSyncInFlight = true;
  fetchLiveAdminOrders()
    .then((orders) => {
      lastLiveOrdersSync = Date.now();
      writeOrders(orders);
    })
    .catch(() => {
      // Not signed in as admin or backend unreachable: keep last live list.
    })
    .finally(() => {
      liveOrdersSyncInFlight = false;
      liveOrdersSyncDone = true;
      onDone?.();
    });
}

export function useAdminOrders(): { orders: AdminOrder[]; ready: boolean } {
  const [liveReady, setLiveReady] = useState(!IS_LIVE_API || liveOrdersSyncDone);
  useEffect(() => {
    syncLiveOrders(() => setLiveReady(true));
  }, []);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  // Live mode: dashboard/reports must never total sample orders pre-sync.
  if (IS_LIVE_API && !liveReady) return { orders: [], ready: false };
  try {
    const parsed = JSON.parse(raw) as AdminOrder[];
    return {
      orders: Array.isArray(parsed)
        ? // Live dashboard/reports/recent-orders: test-customer orders
          // (DEEPTEST) never show, incl. stale localStorage pre-resync.
          IS_LIVE_API
          ? parsed.filter((order) => !isTestRecord(order.customerName))
          : parsed
        : IS_LIVE_API
          ? []
          : INITIAL_ADMIN_ORDERS,
      ready: true,
    };
  } catch {
    return { orders: IS_LIVE_API ? [] : INITIAL_ADMIN_ORDERS, ready: true };
  }
}
