import type { BadgeVariant } from "@/components/ui/badge";

export type StatusSemanticVariant =
  | "success"
  | "warning"
  | "info"
  | "neutral"
  | "danger";

export interface StatusStyleMeta {
  badgeVariant: BadgeVariant;
  badgeClassName: string;
  dotClassName: string;
  semanticLabel: string;
}

/**
 * Semantic styling derived strictly from the existing design tokens and status tones
 * already used across the storefront (`globals.css`, `badge.tsx`, `orders.ts`).
 */
export const STATUS_SEMANTIC_STYLES: Record<StatusSemanticVariant, StatusStyleMeta> = {
  success: {
    badgeVariant: "green",
    badgeClassName: "border border-brand-primary/15 bg-brand-light text-brand-dark",
    dotClassName: "bg-brand-primary",
    semanticLabel: "موفق",
  },
  warning: {
    badgeVariant: "surface",
    badgeClassName: "border border-warning-text/15 bg-warning-soft text-warning-text",
    dotClassName: "bg-warning-text",
    semanticLabel: "هشدار",
  },
  info: {
    badgeVariant: "surface",
    badgeClassName: "border border-info-text/15 bg-info-soft text-info-text",
    dotClassName: "bg-info-text",
    semanticLabel: "اطلاعاتی",
  },
  neutral: {
    badgeVariant: "neutral",
    badgeClassName: "border border-text-muted/15 bg-disabled-bg text-text-muted",
    dotClassName: "bg-text-muted",
    semanticLabel: "خنثی",
  },
  danger: {
    badgeVariant: "discount",
    badgeClassName: "border border-rose-text/15 bg-rose-soft text-rose-text",
    dotClassName: "bg-rose-text",
    semanticLabel: "خطا",
  },
};

export interface StatusDefinition {
  label: string;
  variant: StatusSemanticVariant;
}

/**
 * Central status → semantic variant registry for the entire admin panel.
 * Supports both canonical English keys and direct Persian labels.
 */
export const STATUS_MAP = {
  // Success
  active: { label: "فعال", variant: "success" },
  published: { label: "منتشر شده", variant: "success" },
  delivered: { label: "تحویل شده", variant: "success" },
  completed: { label: "تکمیل شده", variant: "success" },
  paid: { label: "پرداخت شده", variant: "success" },
  approved: { label: "تأیید شده", variant: "success" },
  in_stock: { label: "موجود", variant: "success" },
  settled: { label: "تسویه شده", variant: "success" },
  cashed: { label: "وصول شده", variant: "success" },
  recorded: { label: "ثبت شده", variant: "success" },
  ready: { label: "آماده", variant: "success" },
  received: { label: "دریافت شده", variant: "success" },

  // Warning
  processing: { label: "در حال پردازش", variant: "warning" },
  preparing: { label: "در حال آماده‌سازی", variant: "warning" },
  draft: { label: "پیش‌نویس", variant: "warning" },
  pending: { label: "در انتظار", variant: "warning" },
  pending_review: { label: "در حال بررسی", variant: "warning" },
  awaiting_payment: { label: "در انتظار پرداخت", variant: "warning" },
  awaiting_reply: { label: "در انتظار پاسخ", variant: "warning" },
  low_stock: { label: "موجودی کم", variant: "warning" },

  // Info / Neutral
  new: { label: "جدید", variant: "info" },
  following_up: { label: "در حال پیگیری", variant: "warning" },
  contacted: { label: "تماس گرفته شد", variant: "info" },
  converted: { label: "تبدیل به مشتری", variant: "success" },
  answered: { label: "پاسخ داده شده", variant: "info" },
  shipped: { label: "ارسال شده", variant: "info" },
  open: { label: "باز", variant: "info" },
  out_of_stock: { label: "ناموجود", variant: "neutral" },
  inactive: { label: "غیرفعال", variant: "neutral" },
  closed: { label: "بسته شده", variant: "neutral" },
  archived: { label: "آرشیو شده", variant: "neutral" },
  expired: { label: "منقضی شده", variant: "neutral" },

  // Danger
  cancelled: { label: "لغو شده", variant: "danger" },
  failed: { label: "ناموفق", variant: "danger" },
  unpaid: { label: "پرداخت نشده", variant: "danger" },
  blocked: { label: "مسدود شده", variant: "danger" },
  rejected: { label: "رد شده", variant: "danger" },
} as const satisfies Record<string, StatusDefinition>;

export type AdminStatusKey = keyof typeof STATUS_MAP;

const PERSIAN_LABEL_INDEX: Record<string, StatusDefinition> = Object.values(
  STATUS_MAP,
).reduce<Record<string, StatusDefinition>>((acc, entry) => {
  acc[entry.label] = entry;
  return acc;
}, {});

/**
 * Resolves either a canonical key (`"published"`) or Persian label (`"منتشر شده"`)
 * into its label and semantic visual tokens.
 */
export function resolveStatus(status: AdminStatusKey | string): {
  label: string;
  variant: StatusSemanticVariant;
  style: StatusStyleMeta;
} {
  const fromKey =
    status in STATUS_MAP ? STATUS_MAP[status as AdminStatusKey] : undefined;
  const normalized = status.trim();
  const fromPersian = PERSIAN_LABEL_INDEX[normalized];
  const entry = fromKey ?? fromPersian ?? { label: normalized || "نامشخص", variant: "neutral" as const };

  return {
    label: entry.label,
    variant: entry.variant,
    style: STATUS_SEMANTIC_STYLES[entry.variant],
  };
}
