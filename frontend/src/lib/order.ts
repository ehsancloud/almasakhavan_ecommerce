"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { CartItem } from "@/context/cart-context";
import {
  isDynamicShippingAvailable,
  readShippingMethods,
  type ShippingMethodRecord,
} from "@/lib/shipping/store";
import { toEnglishDigits } from "@/lib/format";

export interface CheckoutFormValues {
  firstName: string;
  lastName: string;
  mobile: string;
  email: string;
  province: string;
  city: string;
  postalCode: string;
  address: string;
  notes: string;
}

export const EMPTY_CHECKOUT_FORM: CheckoutFormValues = {
  firstName: "",
  lastName: "",
  mobile: "",
  email: "",
  province: "",
  city: "",
  postalCode: "",
  address: "",
  notes: "",
};

export type CheckoutFormErrors = Partial<Record<keyof CheckoutFormValues, string>>;

import type { PaymentGatewayId } from "@/data/checkout";

export interface OrderSnapshot {
  code: string;
  createdAt: string;
  items: CartItem[];
  subtotal: number;
  shippingCost: number;
  total: number;
  shippingMethodId: string;
  /** Snapshot of shipping method title at checkout time (D04) */
  shippingMethodTitle?: string;
  gatewayId: PaymentGatewayId;
  customer: CheckoutFormValues;
  /** Set by the success page after it emptied the cart (prevents re-clearing on revisits). */
  cartCleared?: boolean;
  /** Set once online_sale stock movement is recorded to prevent double-deduction. */
  stockDeducted?: boolean;
}

/** Evaluates optional city/province constraint for dynamic shipping methods. */
export function isShippingAvailable(
  method: Pick<ShippingMethodRecord, "allowedProvince" | "allowedCity">,
  values: Pick<CheckoutFormValues, "province" | "city">,
): boolean {
  return isDynamicShippingAvailable(method, values);
}

export function validateCheckoutForm(values: CheckoutFormValues): CheckoutFormErrors {
  const errors: CheckoutFormErrors = {};
  const mobile = toEnglishDigits(values.mobile).replace(/\s|-/g, "");
  const postal = toEnglishDigits(values.postalCode).replace(/\s|-/g, "");

  if (!values.firstName.trim()) errors.firstName = "نام را وارد کنید.";
  if (!values.lastName.trim()) errors.lastName = "نام خانوادگی را وارد کنید.";
  if (!/^09\d{9}$/.test(mobile)) errors.mobile = "شماره موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).";
  if (values.email.trim() && !/^\S+@\S+\.\S+$/.test(values.email.trim())) {
    errors.email = "ایمیل واردشده معتبر نیست.";
  }
  if (!values.province) errors.province = "استان را انتخاب کنید.";
  if (!values.city.trim()) errors.city = "شهر را وارد کنید.";
  if (!/^\d{10}$/.test(postal)) errors.postalCode = "کدپستی باید ۱۰ رقم باشد.";
  if (values.address.trim().length < 10) errors.address = "آدرس کامل (خیابان، پلاک، واحد) را وارد کنید.";

  return errors;
}

export function generateOrderCode(): string {
  const time = Date.now().toString(36).toUpperCase().slice(-6);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5).padEnd(3, "0");
  return `AK-${time}${rand}`;
}

export function getShippingMethod(id: string): ShippingMethodRecord {
  const list = readShippingMethods();
  return (
    list.find((m) => m.id === id) ??
    list[0] ?? {
      id,
      title: "روش ارسال نامشخص",
      price: 0,
      description: "",
      eta: "—",
      active: false,
      sortOrder: 0,
    }
  );
}

/**
 * Display label for an order's delivery method. The name snapshot stored
 * on the order wins: live orders carry the real backend method id, which
 * the local shipping store cannot resolve — falling back to it showed
 * "پست پیشتاز" for every order, including in-person pickup. The mock
 * title+ETA form is only for orders without a snapshot.
 */
export function shippingMethodLabel(order: {
  shippingMethodId: string;
  shippingMethodTitle?: string;
}): string {
  if (order.shippingMethodTitle) return order.shippingMethodTitle;
  const shipping = getShippingMethod(order.shippingMethodId);
  return `${shipping.title} (${shipping.eta})`;
}

/* ---------- last-order storage (localStorage) ---------- */

const ORDER_KEY = "almasakhavan_last_order_v1";
const orderListeners = new Set<() => void>();

export function saveLastOrder(order: OrderSnapshot) {
  try {
    window.localStorage.setItem(ORDER_KEY, JSON.stringify(order));
  } catch {
    // ignore quota errors
  }
  for (const listener of orderListeners) listener();
}

function subscribeOrder(listener: () => void) {
  orderListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    orderListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readOrderRaw(): string | null {
  try {
    return window.localStorage.getItem(ORDER_KEY);
  } catch {
    return null;
  }
}

/**
 * Returns the last saved order, or null (also null during SSR / first hydration pass).
 * `ready` is false until the client has read storage.
 */
export function useLastOrder(): { order: OrderSnapshot | null; ready: boolean } {
  const raw = useSyncExternalStore<string | null | undefined>(
    subscribeOrder,
    readOrderRaw,
    () => undefined,
  );

  return useMemo(() => {
    if (raw === undefined) return { order: null, ready: false };
    if (raw === null) return { order: null, ready: true };
    try {
      return { order: JSON.parse(raw) as OrderSnapshot, ready: true };
    } catch {
      return { order: null, ready: true };
    }
  }, [raw]);
}
