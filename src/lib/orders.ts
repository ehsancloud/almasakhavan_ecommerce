import { getShippingMethod, type OrderSnapshot } from "@/lib/order";
import { formatPrice, toEnglishDigits, toPersianDigits } from "@/lib/format";

/**
 * DEMO ORDERS — static front-end fixtures used by the account panel and order tracking
 * until the orders API + database exist. Replace with real API calls in the same shape.
 */

export type OrderStatus =
  | "awaiting-payment"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

/** Ordered steps rendered by the status stepper (cancelled orders show a dedicated state). */
export const ORDER_STATUS_STEPS: OrderStatus[] = [
  "awaiting-payment",
  "processing",
  "shipped",
  "delivered",
];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  "awaiting-payment": "در انتظار پرداخت",
  processing: "در حال آماده‌سازی",
  shipped: "ارسال شده",
  delivered: "تحویل شده",
  cancelled: "لغو شده",
};

export const ORDER_STATUS_HINTS: Record<OrderStatus, string> = {
  "awaiting-payment": "پرداخت این سفارش کامل نشده است.",
  processing: "سفارش شما تأیید شد و در حال بسته‌بندی است.",
  shipped: "مرسوله تحویل شرکت حمل شد و در راه است.",
  delivered: "سفارش با موفقیت به دست شما رسید.",
  cancelled: "این سفارش لغو شد و مبلغ آن بازگردانده می‌شود.",
};

/** Tailwind classes for the status pill (soft background + readable text). */
export const ORDER_STATUS_TONES: Record<OrderStatus, string> = {
  "awaiting-payment": "bg-warning-soft text-warning-text",
  processing: "bg-brand-light text-brand-dark",
  shipped: "bg-info-soft text-info-text",
  delivered: "bg-surface-light text-brand-primary border border-brand-light",
  cancelled: "bg-rose-soft text-rose-text",
};


/**
 * In-person pickup ("تحویل حضوری از فروشگاه") is a shipping method like any
 * other, but its wording differs: the order is never "sent" — it becomes
 * ready to pick up. Detection uses the method name snapshot stored on the
 * order, so renaming the method in admin to anything containing «حضوری»
 * keeps the wording correct.
 */
export function isPickupOrder(
  order: Pick<DemoOrder, "shippingMethodId" | "shippingMethodTitle">,
): boolean {
  return (
    order.shippingMethodId === ("pickup" as OrderSnapshot["shippingMethodId"]) ||
    (order.shippingMethodTitle ?? "").includes("حضوری")
  );
}

export function orderStatusLabel(
  order: Pick<DemoOrder, "shippingMethodId" | "shippingMethodTitle">,
  status: OrderStatus,
): string {
  if (status === "shipped" && isPickupOrder(order)) return "آماده تحویل حضوری";
  if (status === "delivered" && isPickupOrder(order)) return "تحویل گرفته شد";
  return ORDER_STATUS_LABELS[status];
}

export function orderStatusHint(
  order: Pick<DemoOrder, "shippingMethodId" | "shippingMethodTitle">,
  status: OrderStatus,
): string {
  if (status === "shipped" && isPickupOrder(order)) {
    return "سفارش شما آماده تحویل حضوری از فروشگاه است؛ با هماهنگی قبلی مراجعه کنید.";
  }
  if (status === "delivered" && isPickupOrder(order)) {
    return "سفارش به‌صورت حضوری تحویل گرفته شد.";
  }
  return ORDER_STATUS_HINTS[status];
}

export interface OrderEvent {
  status: OrderStatus;
  /** ISO date-time when the order entered this status. */
  at: string;
}

export interface DemoOrder {
  code: string;
  /** Used only to match guest tracking requests (order number + mobile number). */
  mobile: string;
  createdAt: string;
  status: OrderStatus;
  items: {
    title: string;
    weightLabel: string;
    quantity: number;
    unitPrice: number;
    image: string;
    href: string;
  }[];
  subtotal: number;
  shippingCost: number;
  total: number;
  shippingMethodId: OrderSnapshot["shippingMethodId"];
  /** Snapshot of the chosen method's name (live orders); drives pickup wording. */
  shippingMethodTitle?: string;
  gatewayId: OrderSnapshot["gatewayId"];
  recipient: {
    firstName: string;
    lastName: string;
    province: string;
    city: string;
    address: string;
    postalCode: string;
  };
  history: OrderEvent[];
}

const iso = (date: string, time = "10:30") =>
  new Date(`${date}T${time}:00+03:30`).toISOString();

const DEMO_RECIPIENT: DemoOrder["recipient"] = {
  firstName: "سارا",
  lastName: "رضایی",
  province: "تهران",
  city: "تهران",
  address: "خیابان ولیعصر، کوچه بهار، پلاک ۱۲، واحد ۳",
  postalCode: "1234567890",
};

/** Sample history seeded into every new account so the dashboard and tracking have data. */
const DEMO_ORDER_TEMPLATES: DemoOrder[] = [
  {
    code: "AK-10482",
    mobile: "09123456789",
    createdAt: iso("2026-12-10"),
    status: "processing",
    items: [
      { title: "برنج طارم هاشمی", weightLabel: "۵ کیلوگرم", quantity: 1, unitPrice: 328000, image: "/دسته بندی (1).png", href: "/products/tarom-hashemi" },
      { title: "برنج صدری", weightLabel: "۵ کیلوگرم", quantity: 1, unitPrice: 344000, image: "/دسته بندی (3).png", href: "/products/sadri" },
    ],
    subtotal: 672000,
    shippingCost: 0,
    total: 672000,
    shippingMethodId: "post",
    gatewayId: "zarinpal",
    recipient: DEMO_RECIPIENT,
    history: [
      { status: "awaiting-payment", at: iso("2026-12-10", "10:30") },
      { status: "processing", at: iso("2026-12-10", "10:42") },
    ],
  },
  {
    code: "AK-10481",
    mobile: "09123456789",
    createdAt: iso("2026-12-05"),
    status: "shipped",
    items: [
      { title: "برنج هاشمی ممتاز", weightLabel: "۱۰ کیلوگرم", quantity: 2, unitPrice: 475000, image: "/دسته بندی (4).png", href: "/products/hashemi-momtaz" },
    ],
    subtotal: 950000,
    shippingCost: 80000,
    total: 1030000,
    shippingMethodId: "freight",
    gatewayId: "zarinpal",
    recipient: DEMO_RECIPIENT,
    history: [
      { status: "awaiting-payment", at: iso("2026-12-05", "09:15") },
      { status: "processing", at: iso("2026-12-05", "09:28") },
      { status: "shipped", at: iso("2026-12-07", "16:05") },
    ],
  },
  {
    code: "AK-10480",
    mobile: "09123456789",
    createdAt: iso("2026-11-27"),
    status: "delivered",
    items: [
      { title: "برنج طارم هاشمی", weightLabel: "۵ کیلوگرم", quantity: 3, unitPrice: 328000, image: "/دسته بندی (1).png", href: "/products/tarom-hashemi" },
    ],
    subtotal: 984000,
    shippingCost: 0,
    total: 984000,
    shippingMethodId: "post",
    gatewayId: "zarinpal",
    recipient: DEMO_RECIPIENT,
    history: [
      { status: "awaiting-payment", at: iso("2026-11-27", "11:02") },
      { status: "processing", at: iso("2026-11-27", "11:20") },
      { status: "shipped", at: iso("2026-11-28", "08:40") },
      { status: "delivered", at: iso("2026-11-30", "14:10") },
    ],
  },
];

export const DEMO_MOBILE = "09123456789";

/**
 * Personalizes the sample orders for a given account: replaces the placeholder recipient
 * with the account holder's name and mobile, and gives each phone number a distinct
 * sample order code set (so two accounts can't look up each other's sample orders).
 */
export function buildDemoOrdersForUser(user: {
  id: string;
  mobile: string;
  fullName: string;
}): DemoOrder[] {
  const [firstName, ...rest] = user.fullName.trim().split(/\s+/);
  const lastName = rest.join(" ") || "—";
  const isDefaultDemo = user.mobile === DEMO_MOBILE;
  // Stable numeric suffix per account, e.g. 09121234567 → "-4821" style codes.
  const phoneTail = user.mobile.slice(-4);
  const baseNumber = Number.parseInt(phoneTail, 10) || 1;

  return DEMO_ORDER_TEMPLATES.map((template, index) => ({
    ...template,
    code: isDefaultDemo ? template.code : `AK-${(baseNumber * 10 + (2 - index)).toString().padStart(5, "0")}`,
    mobile: user.mobile,
    recipient: { ...template.recipient, firstName: firstName || "کاربر", lastName },
  }));
}

const dateFormatter = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatOrderDate(value: string): string {
  return dateFormatter.format(new Date(value));
}

export function formatOrderDateTime(value: string): string {
  return dateTimeFormatter.format(new Date(value));
}

/** Sum of the quantities of all line items. */
export function orderItemCount(order: Pick<DemoOrder, "items">): number {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

/** Stepper entries with dates joined from `history`, in chronological order. */
export function buildOrderTimeline(order: DemoOrder) {
  const steps: OrderStatus[] =
    order.status === "cancelled"
      ? ["awaiting-payment", "cancelled"]
      : ORDER_STATUS_STEPS;
  const currentIndex = steps.indexOf(order.status);

  return steps.map((status, index) => {
    const event = order.history.find((entry) => entry.status === status);
    return {
      status,
      label: orderStatusLabel(order, status),
      at: event?.at ?? null,
      done: status === order.status || index < currentIndex,
      current: status === order.status,
    };
  });
}

/** Normalizes a typed order number (`ak-10482`, Persian digits, spaces…) to `AK-10482`. */
export function normalizeOrderCode(value: string): string {
  const raw = toEnglishDigits(value)
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toUpperCase();

  if (/^\d+$/.test(raw)) return `AK-${raw}`;
  return raw;
}

export function isValidOrderCode(value: string): boolean {
  return /^AK-[A-Z0-9]{4,14}$/.test(normalizeOrderCode(value));
}

/** Converts a live OrderSnapshot (checkout) into the demo order shape. */
export function snapshotToDemoOrder(
  snapshot: OrderSnapshot,
  status: OrderStatus = "processing",
): DemoOrder {
  const shipping = getShippingMethod(snapshot.shippingMethodId);
  return {
    code: snapshot.code,
    mobile: snapshot.customer.mobile,
    createdAt: snapshot.createdAt,
    status,
    items: snapshot.items.map((item) => ({
      title: item.title,
      weightLabel: item.weightLabel,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      image: item.image,
      href: item.href,
    })),
    subtotal: snapshot.subtotal,
    shippingCost: snapshot.shippingCost,
    total: snapshot.total,
    shippingMethodId: shipping.id,
    shippingMethodTitle: snapshot.shippingMethodTitle ?? shipping.title,
    gatewayId: snapshot.gatewayId,
    recipient: {
      firstName: snapshot.customer.firstName,
      lastName: snapshot.customer.lastName,
      province: snapshot.customer.province,
      city: snapshot.customer.city,
      address: snapshot.customer.address,
      postalCode: snapshot.customer.postalCode,
    },
    history: [{ status, at: snapshot.createdAt }],
  };
}

/** Short summary line reused in lists, e.g. "۲ قلم — ۶۷۲٬۰۰۰ تومان". */
export function orderSummaryLine(order: DemoOrder): string {
  return `${toPersianDigits(orderItemCount(order))} قلم — ${formatPrice(order.total)} تومان`;
}
