"use client";

import { useEffect, useSyncExternalStore } from "react";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveTickets,
  fireLive,
  liveAdminTicketReply,
  liveCreateTicket,
  liveCustomerTicketReply,
  liveEnabled,
  liveUpdateTicketStatus,
} from "@/lib/live-mutations";
import type {
  AdminTicket,
  AdminTicketCreateInput,
  AdminTicketDepartment,
  AdminTicketPriority,
  AdminTicketStatus,
} from "@/lib/admin/stage4-types";
import { toPersianDigits } from "@/lib/admin/format";
import { toCanonicalMobile } from "@/lib/mobile";
import { smsProvider } from "@/lib/sms/provider";

/**
 * SUPPORT TICKETS MOCK ADAPTER — single seam to replace with `/api/admin/tickets`.
 */

const STORAGE_KEY = "almasakhavan_admin_tickets_v1";
const CHANGE_EVENT = "almasakhavan:admin-tickets";

/**
 * Baseline KPIs matching Stage 4 spec:
 * کل درخواست‌ها: ۳۲۸ | در انتظار پاسخ: ۱۲ | پاسخ داده شده: ۲۹۸ | میانگین پاسخ: «۲ ساعت»
 */
export const TICKETS_BASELINE = {
  total: 328,
  pendingReply: 12,
  answered: 298,
  avgResponseLabel: "۲ ساعت",
} as const;

export const TICKET_DEPARTMENT_LABELS: Record<AdminTicketDepartment, string> = {
  orders: "سفارشات",
  products: "محصولات",
  shipping: "ارسال",
  payments: "پرداخت",
};

export const TICKET_DEPARTMENT_OPTIONS: {
  value: AdminTicketDepartment;
  label: string;
}[] = [
  { value: "orders", label: "سفارشات" },
  { value: "products", label: "محصولات" },
  { value: "shipping", label: "ارسال" },
  { value: "payments", label: "پرداخت" },
];

export const TICKET_PRIORITY_META: Record<
  AdminTicketPriority,
  { label: string; className: string }
> = {
  urgent: { label: "فوری", className: "bg-rose-soft text-rose-text border-rose-text/15" },
  high: { label: "بالا", className: "bg-warning-soft text-warning-text border-warning-text/15" },
  normal: { label: "عادی", className: "bg-info-soft text-info-text border-info-text/15" },
  low: { label: "کم", className: "bg-disabled-bg text-text-muted border-text-muted/15" },
};

export const INITIAL_ADMIN_TICKETS: AdminTicket[] = [
  {
    code: "238",
    subject: "پیگیری سفارش",
    customerId: "cust-1",
    customerName: "سارا رضایی",
    department: "orders",
    priority: "high",
    status: "pending_review",
    lastMessageLabel: "۱۰ دقیقه پیش",
    createdAt: "2025-12-16T09:40:00+03:30",
    messages: [
      {
        id: "m-1",
        senderRole: "customer",
        senderName: "سارا رضایی",
        body: "سلام، سفارش شماره #۱۰۰۲۵ من دیروز پرداخت شده ولی هنوز کد رهگیری پست برام ارسال نشده. ممنون میشم بررسی کنید.",
        sentAtLabel: "۱۴۰۴/۰۹/۲۵ · ۰۹:۴۰",
      },
      {
        id: "m-2",
        senderRole: "support",
        senderName: "پشتیبان فروشگاه",
        body: "سلام خانم رضایی عزیز، سفارش شما در حال بسته‌بندی نهایی است و امروز عصر تحویل پست پیشتاز می‌شود. کد رهگیری بلافاصله پیامک خواهد شد.",
        sentAtLabel: "۱۴۰۴/۰۹/۲۵ · ۱۰:۰۵",
      },
      {
        id: "m-3",
        senderRole: "customer",
        senderName: "سارا رضایی",
        body: "ممنون از پیگیری سریع شما؛ لطفاً اگر امکانش هست ساعت تحویل رو هم قبل از ارسال هماهنگ کنید.",
        sentAtLabel: "۱۰ دقیقه پیش",
      },
    ],
  },
  {
    code: "237",
    subject: "سوال درباره پخت برنج طارم هاشمی",
    customerId: "cust-2",
    customerName: "مهدی کریمی",
    department: "products",
    priority: "normal",
    status: "answered",
    lastMessageLabel: "۴۵ دقیقه پیش",
    createdAt: "2025-12-15T15:10:00+03:30",
    messages: [
      {
        id: "m-237-1",
        senderRole: "customer",
        senderName: "مهدی کریمی",
        body: "وقت بخیر، برنج طارم هاشمی کشت اول چند ساعت نیاز به خیساندن قبل از پخت دارد؟",
        sentAtLabel: "۱۴۰۴/۰۹/۲۴ · ۱۵:۱۰",
      },
      {
        id: "m-237-2",
        senderRole: "support",
        senderName: "پشتیبان فروشگاه",
        body: "سلام، به‌طور معمول ۲ تا ۳ ساعت خیساندن با آب ولرم و مقدار کمی نمک بهترین نتیجه را می‌دهد.",
        sentAtLabel: "۴۵ دقیقه پیش",
      },
    ],
  },
  {
    code: "236",
    subject: "درخواست تغییر نشانی ارسال",
    customerId: "cust-6",
    customerName: "علی جعفری",
    department: "shipping",
    priority: "urgent",
    status: "pending_review",
    lastMessageLabel: "۱ ساعت پیش",
    createdAt: "2025-12-15T11:20:00+03:30",
    messages: [
      {
        id: "m-236-1",
        senderRole: "customer",
        senderName: "علی جعفری",
        body: "لطفاً نشانی سفارش #۱۰۰۲۰ رو به آدرس جدید محل کار تغییر بدید، هنوز ارسال نشده.",
        sentAtLabel: "۱ ساعت پیش",
      },
    ],
  },
  {
    code: "235",
    subject: "تأیید تراکنش بانکی ناموفق",
    customerId: "cust-4",
    customerName: "رضا حسینی",
    department: "payments",
    priority: "high",
    status: "answered",
    lastMessageLabel: "۳ ساعت پیش",
    createdAt: "2025-12-14T16:40:00+03:30",
    messages: [
      {
        id: "m-235-1",
        senderRole: "customer",
        senderName: "رضا حسینی",
        body: "مبلغ از حسابم کم شد ولی درگاه پیغام خطا داد. کی برمی‌گرده؟",
        sentAtLabel: "۱۴۰۴/۰۹/۲۳ · ۱۶:۴۰",
      },
      {
        id: "m-235-2",
        senderRole: "support",
        senderName: "پشتیبان فروشگاه",
        body: "سلام، تراکنش‌های ناموفق به‌صورت خودکار ظرف ۲۴ تا ۷۲ ساعت کاری توسط بانک به حساب شما عودت داده می‌شوند.",
        sentAtLabel: "۳ ساعت پیش",
      },
    ],
  },
  {
    code: "234",
    subject: "شرایط خرید عمده برای رستوران",
    customerId: "cust-5",
    customerName: "فاطمه احمدی",
    department: "orders",
    priority: "normal",
    status: "completed",
    lastMessageLabel: "دیروز",
    createdAt: "2025-12-12T10:15:00+03:30",
    messages: [
      {
        id: "m-234-1",
        senderRole: "customer",
        senderName: "فاطمه احمدی",
        body: "برای سفارش ماهانه ۱۰ کیسه ۲۰ کیلویی چه شرایطی دارید؟",
        sentAtLabel: "۱۴۰۴/۰۹/۲۱ · ۱۰:۱۵",
      },
      {
        id: "m-234-2",
        senderRole: "support",
        senderName: "پشتیبان فروشگاه",
        body: "پیش‌فاکتور همکاری عمده برای ایمیل شما ارسال شد و تماس تلفنی هماهنگی انجام گردید.",
        sentAtLabel: "دیروز",
      },
    ],
  },
  {
    code: "233",
    subject: "گزارش سلامت بسته‌بندی مرسوله",
    customerId: "cust-3",
    customerName: "الهام محمدی",
    department: "shipping",
    priority: "low",
    status: "completed",
    lastMessageLabel: "۲ روز پیش",
    createdAt: "2025-12-10T14:00:00+03:30",
    messages: [
      {
        id: "m-233-1",
        senderRole: "customer",
        senderName: "الهام محمدی",
        body: "مرسوله سالم و با بسته‌بندی عالی به دستم رسید، سپاسگزارم.",
        sentAtLabel: "۲ روز پیش",
      },
    ],
  },
];

function readTickets(): AdminTicket[] {
  if (typeof window === "undefined") return INITIAL_ADMIN_TICKETS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_TICKETS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as AdminTicket[])
      : INITIAL_ADMIN_TICKETS;
  } catch {
    return INITIAL_ADMIN_TICKETS;
  }
}

function writeTickets(items: AdminTicket[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function createAdminTicket(input: AdminTicketCreateInput): AdminTicket {
  const current = readTickets();
  const maxCode = Math.max(
    238,
    ...current.map((t) => Number.parseInt(t.code, 10) || 0),
  );
  const nextCode = String(maxCode + 1);
  const next: AdminTicket = {
    code: nextCode,
    subject: input.subject.trim(),
    customerId: input.customerId ?? null,
    customerName: input.customerName.trim(),
    customerMobile: input.customerMobile
      ? toCanonicalMobile(input.customerMobile) ?? input.customerMobile.trim()
      : undefined,
    department: input.department,
    priority: input.priority,
    status: "pending_review",
    lastMessageLabel: "همین الان",
    createdAt: new Date().toISOString(),
    messages: [
      {
        id: `m-${nextCode}-1`,
        senderRole: "customer",
        senderName: input.customerName.trim(),
        body: input.message.trim(),
        sentAtLabel: "همین الان",
        attachmentName: input.attachmentName,
        attachmentUrl: input.attachmentUrl,
      },
    ],
  };
  writeTickets([next, ...current]);
  if (liveEnabled()) {
    fireLive(
      "ticket create",
      liveCreateTicket(input).then((created) => {
        writeTickets(
          readTickets().map((item) =>
            item.code === next.code
              ? { ...created, customerName: next.customerName, customerMobile: next.customerMobile }
              : item,
          ),
        );
      }),
    );
  }
  return next;
}

export function addAdminTicketReply(
  code: string,
  body: string,
  senderName: string,
): AdminTicket | null {
  const current = readTickets();
  const index = current.findIndex((t) => t.code === code);
  if (index === -1) return null;

  const target = current[index];
  const updated: AdminTicket = {
    ...target,
    status: "answered",
    lastMessageLabel: "همین الان",
    messages: [
      ...target.messages,
      {
        id: `m-${code}-${Date.now().toString(36)}`,
        senderRole: "support",
        senderName,
        body: body.trim(),
        sentAtLabel: "همین الان",
      },
    ],
  };
  const next = [...current];
  next[index] = updated;
  writeTickets(next);
  if (liveEnabled()) {
    fireLive("ticket admin reply", liveAdminTicketReply(code, body.trim()));
  }
  if (target.customerMobile) {
    void smsProvider.send({
      to: target.customerMobile,
      template: "ticket_reply",
      variables: {
        name: target.customerName,
        ticket_number: `#${toPersianDigits(target.code.replace(/^#+/, ""))}`,
        subject: target.subject,
      },
    });
  }
  return updated;
}

export function addCustomerTicketReply(
  code: string,
  body: string,
  senderName: string,
  attachment?: { name: string; url: string },
): AdminTicket | null {
  const current = readTickets();
  const index = current.findIndex((t) => t.code === code);
  if (index === -1) return null;

  const target = current[index];
  const updated: AdminTicket = {
    ...target,
    status: "pending_review",
    lastMessageLabel: "همین الان",
    messages: [
      ...target.messages,
      {
        id: `m-${code}-${Date.now().toString(36)}`,
        senderRole: "customer",
        senderName,
        body: body.trim(),
        sentAtLabel: "همین الان",
        attachmentName: attachment?.name,
        attachmentUrl: attachment?.url,
      },
    ],
  };
  const next = [...current];
  next[index] = updated;
  writeTickets(next);
  if (liveEnabled()) {
    fireLive("ticket customer reply", liveCustomerTicketReply(code, body.trim()));
  }
  return updated;
}

export function updateAdminTicketStatus(
  code: string,
  status: AdminTicketStatus,
): AdminTicket | null {
  const current = readTickets();
  const index = current.findIndex((t) => t.code === code);
  if (index === -1) return null;

  const updated: AdminTicket = {
    ...current[index],
    status,
  };
  const next = [...current];
  next[index] = updated;
  writeTickets(next);
  if (liveEnabled()) {
    fireLive("ticket status", liveUpdateTicketStatus(code, status));
  }
  return updated;
}

export function getTicketStats(items: readonly AdminTicket[]) {
  const count = (list: readonly AdminTicket[], status: AdminTicketStatus) =>
    list.filter((t) => t.status === status).length;

  if (IS_LIVE_API) {
    return {
      total: items.length,
      pendingReply: count(items, "pending_review"),
      answered: count(items, "answered"),
      avgResponseLabel: "—",
    };
  }

  return {
    total: TICKETS_BASELINE.total + (items.length - INITIAL_ADMIN_TICKETS.length),
    pendingReply:
      TICKETS_BASELINE.pendingReply +
      (count(items, "pending_review") - count(INITIAL_ADMIN_TICKETS, "pending_review")),
    answered:
      TICKETS_BASELINE.answered +
      (count(items, "answered") - count(INITIAL_ADMIN_TICKETS, "answered")),
    avgResponseLabel: TICKETS_BASELINE.avgResponseLabel,
  };
}

export function formatTicketNumber(code: string): string {
  return `#${toPersianDigits(code.replace(/^#+/, ""))}`;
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

const SERVER_SNAPSHOT = JSON.stringify(INITIAL_ADMIN_TICKETS);

function getSnapshot(): string {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? SERVER_SNAPSHOT;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

let lastLiveTicketsSync = 0;
function syncLiveTickets() {
  if (!IS_LIVE_API || Date.now() - lastLiveTicketsSync < 30_000) return;
  lastLiveTicketsSync = Date.now();
  fetchLiveTickets()
    .then((tickets) => writeTickets(tickets))
    .catch(() => {
      lastLiveTicketsSync = 0;
    });
}

export function useAdminTickets(): { tickets: AdminTicket[]; ready: boolean } {
  useEffect(syncLiveTickets, []);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  try {
    const parsed = JSON.parse(raw) as AdminTicket[];
    return {
      tickets: Array.isArray(parsed) ? parsed : INITIAL_ADMIN_TICKETS,
      ready: true,
    };
  } catch {
    return { tickets: INITIAL_ADMIN_TICKETS, ready: true };
  }
}
