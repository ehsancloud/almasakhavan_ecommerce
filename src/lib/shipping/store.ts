"use client";

import { useEffect, useSyncExternalStore } from "react";
import { INITIAL_ADMIN_ORDERS } from "@/lib/admin/orders-store";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveShippingMethods } from "@/lib/live-api";
import {
  fireLive,
  liveEnabled,
  liveSyncShippingMethods,
  withLiveSyncSuppressed,
} from "@/lib/live-mutations";

/**
 * DYNAMIC SHIPPING METHODS STORE — single source of truth for D04 / A07.
 * Managed in `/admin/settings/payment-shipping` and read live by `/checkout`.
 * No shipping methods or prices are hardcoded inside checkout UI components.
 */

export const SHIPPING_METHODS_STORAGE_KEY = "almasakhavan_shipping_methods_v1";
const SHIPPING_EVENT = "almasakhavan:shipping-methods";

export interface ShippingMethodRecord {
  id: string;
  title: string;
  price: number; // integer Toman
  freeShippingThreshold?: number; // optional per-method threshold (A07)
  description: string;
  eta: string;
  active: boolean;
  sortOrder: number;
  allowedProvince?: string;
  allowedCity?: string;
}

/** Seed defaults for the Mock adapter (editable/removable from `/admin`). */
export const INITIAL_SHIPPING_METHODS: ShippingMethodRecord[] = [
  {
    id: "post",
    title: "پست پیشتاز",
    price: 0,
    freeShippingThreshold: 0,
    description: "ارسال به سراسر کشور با کد رهگیری",
    eta: "۳ تا ۵ روز کاری",
    active: true,
    sortOrder: 0,
  },
  {
    id: "freight",
    title: "باربری / تیپاکس",
    price: 80000,
    freeShippingThreshold: 2500000,
    description: "مناسب سفارش‌های سنگین، تحویل درب منزل",
    eta: "۲ تا ۴ روز کاری",
    active: true,
    sortOrder: 1,
  },
  {
    id: "courier",
    title: "پیک موتوری (فقط اراک)",
    price: 45000,
    description: "تحویل همان روز در سطح شهر اراک",
    eta: "همان روز",
    active: true,
    sortOrder: 2,
    allowedProvince: "مرکزی",
    allowedCity: "اراک",
  },
];

export function readShippingMethods(): ShippingMethodRecord[] {
  if (typeof window === "undefined") return INITIAL_SHIPPING_METHODS;
  try {
    const raw = window.localStorage.getItem(SHIPPING_METHODS_STORAGE_KEY);
    if (!raw) return INITIAL_SHIPPING_METHODS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length > 0
      ? [...(parsed as ShippingMethodRecord[])].sort(
          (a, b) => a.sortOrder - b.sortOrder,
        )
      : INITIAL_SHIPPING_METHODS;
  } catch {
    return INITIAL_SHIPPING_METHODS;
  }
}

export function writeShippingMethods(methods: ShippingMethodRecord[]) {
  if (typeof window === "undefined") return;
  const previous = readShippingMethods();
  const normalized = methods.map((m, idx) => ({ ...m, sortOrder: idx }));
  try {
    window.localStorage.setItem(
      SHIPPING_METHODS_STORAGE_KEY,
      JSON.stringify(normalized),
    );
  } catch {
    // Ignore storage quota errors.
  }
  window.dispatchEvent(new Event(SHIPPING_EVENT));
  if (liveEnabled()) {
    fireLive(
      "shipping methods sync",
      liveSyncShippingMethods(previous, normalized, (localId, backendId) => {
        withLiveSyncSuppressed(() =>
          writeShippingMethods(
            readShippingMethods().map((m) =>
              m.id === localId ? { ...m, id: backendId } : m,
            ),
          ),
        );
      }),
    );
  }
}

export function getEffectiveShippingCost(
  method: Pick<ShippingMethodRecord, "price" | "freeShippingThreshold">,
  subtotal: number,
): number {
  if (
    method.freeShippingThreshold !== undefined &&
    method.freeShippingThreshold > 0 &&
    subtotal >= method.freeShippingThreshold
  ) {
    return 0;
  }
  return Math.max(0, method.price);
}

export function isDynamicShippingAvailable(
  method: Pick<ShippingMethodRecord, "allowedProvince" | "allowedCity">,
  destination: { province: string; city: string },
): boolean {
  if (method.allowedProvince && destination.province !== method.allowedProvince) {
    return false;
  }
  if (method.allowedCity && !destination.city.includes(method.allowedCity)) {
    return false;
  }
  return true;
}

export function isShippingMethodUsedInOrders(method: ShippingMethodRecord): boolean {
  if (typeof window === "undefined") {
    return INITIAL_ADMIN_ORDERS.some((o) => o.shippingMethod === method.title);
  }
  try {
    const raw = window.localStorage.getItem("almasakhavan_admin_orders_v1");
    const orders = raw
      ? (JSON.parse(raw) as { shippingMethod?: string }[])
      : INITIAL_ADMIN_ORDERS;
    return orders.some((o) => o.shippingMethod === method.title);
  } catch {
    return false;
  }
}

function subscribeShipping(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === SHIPPING_METHODS_STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  window.addEventListener(SHIPPING_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(SHIPPING_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

const SERVER_SHIPPING_SNAPSHOT = JSON.stringify(INITIAL_SHIPPING_METHODS);

function getShippingSnapshot(): string {
  if (typeof window === "undefined") return SERVER_SHIPPING_SNAPSHOT;
  try {
    return (
      window.localStorage.getItem(SHIPPING_METHODS_STORAGE_KEY) ??
      SERVER_SHIPPING_SNAPSHOT
    );
  } catch {
    return SERVER_SHIPPING_SNAPSHOT;
  }
}

export function useShippingMethods() {
  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveShippingMethods()
      .then((methods) => {
        if (!cancelled && methods.length > 0) {
          withLiveSyncSuppressed(() => writeShippingMethods(methods));
        }
      })
      .catch(() => {
        // Keep cached/mock methods when backend is unreachable.
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const raw = useSyncExternalStore(
    subscribeShipping,
    getShippingSnapshot,
    () => SERVER_SHIPPING_SNAPSHOT,
  );
  let methods: ShippingMethodRecord[] = INITIAL_SHIPPING_METHODS;
  try {
    const parsed = JSON.parse(raw) as ShippingMethodRecord[];
    if (Array.isArray(parsed)) {
      methods = [...parsed].sort((a, b) => a.sortOrder - b.sortOrder);
    }
  } catch {
    methods = INITIAL_SHIPPING_METHODS;
  }

  return {
    methods,
    activeMethods: methods.filter((m) => m.active),
    save: writeShippingMethods,
    ready: true,
  };
}
