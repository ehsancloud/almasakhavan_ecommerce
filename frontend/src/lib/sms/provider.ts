"use client";

import { useSyncExternalStore } from "react";
import { STORAGE_KEYS } from "@/lib/config/storage-keys";
import { ENV, IS_LIVE_API } from "@/config/env";
import { fireLive, liveSaveSmsTemplate } from "@/lib/live-mutations";

/**
 * ABSTRACT SMS PROVIDER, CONFIG & TEMPLATES STORE (D09 / D14 / A04 / A10).
 * Single source of truth shared between `/admin/settings/sms`, `/in-store/checks`,
 * `/in-store/settings`, `/wholesale`, checkout, and auth flows.
 */

export const SMS_LOG_STORAGE_KEY = STORAGE_KEYS.smsLog;
export const SMS_CONFIG_STORAGE_KEY = STORAGE_KEYS.smsConfig;
export const SMS_TEMPLATES_STORAGE_KEY = STORAGE_KEYS.smsTemplates;
const SMS_EVENT = "almasakhavan:sms";

export const MOCK_OTP_CODE = "123456";
export const IS_SMS_MOCK_MODE = ENV.smsMode !== "live";

export type SmsProviderKey = "mock" | "console" | "faraz" | "http";

export interface SmsProviderConfig {
  provider: SmsProviderKey;
  apiKey: string;
  senderNumber: string;
  otpPatternCode: string;
  baseUrl: string;
  numberFormat: "english" | "persian";
}

export const DEFAULT_SMS_CONFIG: SmsProviderConfig = {
  // Preset matching the server env: Faraz + shared service line + OTP
  // pattern, awaiting only the API key (entered in admin settings).
  provider: "faraz",
  apiKey: "",
  senderNumber: "90008361",
  otpPatternCode: "ybLWi0mcW8",
  baseUrl: "https://api.iranpayamak.com",
  numberFormat: "english",
};

export type SmsTemplateKey =
  | "customer_otp"
  | "admin_otp"
  | "account_created"
  | "order_created"
  | "payment_success"
  | "order_status_changed"
  | "wholesale_request_received"
  | "check_reminder"
  | "ticket_reply";

export interface SmsTemplateRecord {
  key: SmsTemplateKey;
  title: string;
  eventLabel: string;
  body: string;
  defaultBody: string;
  allowedVars: readonly string[];
  requiredVars: readonly string[];
  sampleVars: Record<string, string>;
  active: boolean;
}

export const INITIAL_SMS_TEMPLATES: SmsTemplateRecord[] = [
  {
    key: "customer_otp",
    title: "کد ورود مشتری",
    eventLabel: "ورود / تأیید موبایل در فروشگاه",
    body: "کد تأیید شماره موبایل فروشگاه الماس اخوان: {code}",
    defaultBody: "کد تأیید شماره موبایل فروشگاه الماس اخوان: {code}",
    allowedVars: ["code"],
    requiredVars: ["code"],
    sampleVars: { code: "123456" },
    active: true,
  },
  {
    key: "admin_otp",
    title: "کد ورود ادمین",
    eventLabel: "ورود دومرحله‌ای پنل مدیریت",
    body: "کد ورود دومرحله‌ای پنل مدیریت الماس اخوان: {code}",
    defaultBody: "کد ورود دومرحله‌ای پنل مدیریت الماس اخوان: {code}",
    allowedVars: ["code"],
    requiredVars: ["code"],
    sampleVars: { code: "123456" },
    active: true,
  },
  {
    key: "account_created",
    title: "ساخت حساب جدید",
    eventLabel: "عضویت از طریق تسویه‌حساب مهمان یا ثبت‌نام",
    body: "{name} عزیز، حساب کاربری شما در فروشگاه برنج الماس اخوان با موفقیت ساخته شد.",
    defaultBody:
      "{name} عزیز، حساب کاربری شما در فروشگاه برنج الماس اخوان با موفقیت ساخته شد.",
    allowedVars: ["name"],
    requiredVars: [],
    sampleVars: { name: "علی محمدی" },
    active: true,
  },
  {
    key: "order_created",
    title: "ثبت سفارش",
    eventLabel: "ایجاد سفارش آنلاین جدید",
    body: "{name} عزیز، سفارش {order_number} به مبلغ {amount} تومان در الماس اخوان ثبت شد.",
    defaultBody:
      "{name} عزیز، سفارش {order_number} به مبلغ {amount} تومان در الماس اخوان ثبت شد.",
    allowedVars: ["name", "order_number", "amount"],
    requiredVars: [],
    sampleVars: { name: "سارا رضایی", order_number: "#۱۰۰۲۵", amount: "۱,۲۹۰,۰۰۰" },
    active: true,
  },
  {
    key: "payment_success",
    title: "پرداخت موفق",
    eventLabel: "تأیید تراکنش زرین‌پال",
    body: "{name} عزیز، پرداخت سفارش {order_number} با کد پیگیری {tracking_code} با موفقیت انجام شد.",
    defaultBody:
      "{name} عزیز، پرداخت سفارش {order_number} با کد پیگیری {tracking_code} با موفقیت انجام شد.",
    allowedVars: ["name", "order_number", "amount", "tracking_code"],
    requiredVars: [],
    sampleVars: {
      name: "سارا رضایی",
      order_number: "#۱۰۰۲۵",
      amount: "۱,۲۹۰,۰۰۰",
      tracking_code: "987654321",
    },
    active: true,
  },
  {
    key: "order_status_changed",
    title: "تغییر وضعیت سفارش",
    eventLabel: "آماده‌سازی، ارسال، تحویل یا لغو سفارش",
    body: "{name} گرامی، وضعیت سفارش {order_number} به «{status}» تغییر کرد. کد رهگیری: {tracking_code}",
    defaultBody:
      "{name} گرامی، وضعیت سفارش {order_number} به «{status}» تغییر کرد. کد رهگیری: {tracking_code}",
    allowedVars: ["name", "order_number", "status", "tracking_code"],
    requiredVars: [],
    sampleVars: {
      name: "سارا رضایی",
      order_number: "#۱۰۰۲۵",
      status: "ارسال شد",
      tracking_code: "249182736451234",
    },
    active: true,
  },
  {
    key: "wholesale_request_received",
    title: "دریافت درخواست خرید عمده",
    eventLabel: "ثبت فرم /wholesale در فروشگاه",
    body: "{name} گرامی، درخواست خرید عمده شما ثبت شد. همکاران ما به زودی با شما تماس می‌گیرند.",
    defaultBody:
      "{name} گرامی، درخواست خرید عمده شما ثبت شد. همکاران ما به زودی با شما تماس می‌گیرند.",
    allowedVars: ["name", "city", "product"],
    requiredVars: [],
    sampleVars: { name: "رضا کریمی", city: "تهران", product: "طارم هاشمی ۱۰ کیلویی" },
    active: true,
  },
  {
    key: "check_reminder",
    title: "یادآوری سررسید چک",
    eventLabel: "سررسید نزدیک چک دریافتی (پنل حضوری)",
    body: "{name} گرامی، یادآوری سررسید چک شماره {check_number} به مبلغ {amount} تومان در تاریخ {due_date}.",
    defaultBody:
      "{name} گرامی، یادآوری سررسید چک شماره {check_number} به مبلغ {amount} تومان در تاریخ {due_date}.",
    allowedVars: ["name", "check_number", "amount", "due_date"],
    requiredVars: [],
    sampleVars: {
      name: "علی محمدی",
      check_number: "#۱۰۰۴۵",
      amount: "۱۲,۵۰۰,۰۰۰",
      due_date: "۱۴۰۴/۱۰/۰۱",
    },
    active: true,
  },
  {
    key: "ticket_reply",
    title: "پاسخ جدید به تیکت",
    eventLabel: "ارسال پاسخ پشتیبانی به تیکت مشتری",
    body: "{name} گرامی، پاسخ جدیدی برای تیکت {ticket_number} ({subject}) ثبت شد.",
    defaultBody:
      "{name} گرامی، پاسخ جدیدی برای تیکت {ticket_number} ({subject}) ثبت شد.",
    allowedVars: ["name", "ticket_number", "subject"],
    requiredVars: [],
    sampleVars: { name: "سارا رضایی", ticket_number: "#۲۳۸", subject: "پیگیری سفارش" },
    active: true,
  },
];

export const DEFAULT_SMS_TEMPLATES: Record<SmsTemplateKey, string> =
  INITIAL_SMS_TEMPLATES.reduce<Record<SmsTemplateKey, string>>(
    (acc, item) => {
      acc[item.key] = item.defaultBody;
      return acc;
    },
    {} as Record<SmsTemplateKey, string>,
  );

export interface SmsLogEntry {
  id: string;
  to: string;
  template: SmsTemplateKey | "custom_test";
  body: string;
  sentAt: string;
}

export interface SmsProvider {
  send(params: {
    to: string;
    template: SmsTemplateKey;
    variables: Record<string, string>;
  }): Promise<{ ok: boolean; messageId: string; body: string }>;
  sendRaw(params: {
    to: string;
    body: string;
  }): Promise<{ ok: boolean; messageId: string; body: string }>;
}

/**
 * Supports `{var}` (canonical D09 syntax) and legacy `{{var}}` aliases seamlessly.
 */
export function interpolateSmsText(
  template: string,
  variables: Record<string, string>,
): string {
  const normalizedVars: Record<string, string> = { ...variables };
  if (variables.checkNumber && !normalizedVars.check_number) {
    normalizedVars.check_number = variables.checkNumber;
  }
  if (variables.dueDate && !normalizedVars.due_date) {
    normalizedVars.due_date = variables.dueDate;
  }
  if (variables.orderNumber && !normalizedVars.order_number) {
    normalizedVars.order_number = variables.orderNumber;
  }
  if (variables.trackingCode && !normalizedVars.tracking_code) {
    normalizedVars.tracking_code = variables.trackingCode;
  }

  return template
    .replace(/\{\{(\w+)\}\}/g, (_, key: string) => normalizedVars[key] ?? "")
    .replace(/\{(\w+)\}/g, (_, key: string) => normalizedVars[key] ?? "");
}

/** Validates SMS template syntax, unknown variables, and required placeholders. */
export function validateSmsTemplate(
  body: string,
  allowedVars: readonly string[],
  requiredVars: readonly string[],
): string | null {
  const trimmed = body.trim();
  if (!trimmed) return "متن قالب پیامک نمی‌تواند خالی باشد.";

  // Detect unbalanced braces (`{` or `}`) or empty `{}`
  let depth = 0;
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === "{") depth++;
    else if (trimmed[i] === "}") {
      depth--;
      if (depth < 0) return "الگوی متغیر ناقص است (آکولاد اضافی یا نامرتب).";
    }
    if (depth > 1) return "متغیر تودرتو مجاز نیست (از فرم {name} استفاده کنید).";
  }
  if (depth !== 0) return "آکولاد باز در متن بسته نشده است.";
  if (/\{\s*\}/.test(trimmed)) return "متغیر خالی ({}) مجاز نیست.";

  const allowedSet = new Set(allowedVars);
  const matches = trimmed.match(/\{([^}]+)\}/g) ?? [];
  for (const token of matches) {
    const varName = token.slice(1, -1).trim();
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(varName)) {
      return `متغیر «${token}» معتبر نیست.`;
    }
    if (!allowedSet.has(varName)) {
      return `متغیر «${token}» برای این قالب مجاز نیست.`;
    }
  }

  for (const req of requiredVars) {
    if (!trimmed.includes(`{${req}}`)) {
      return `وجود متغیر الزامی {${req}} در این قالب اجباری است.`;
    }
  }

  return null;
}

/** Estimates SMS character count and segment count (UCS-2 for Persian text). */
export function countSmsSegments(text: string): {
  chars: number;
  segments: number;
  isUnicode: boolean;
} {
  const chars = text.length;
  const isUnicode = /[^\u0000-\u007F]/.test(text);
  if (chars === 0) return { chars: 0, segments: 0, isUnicode };
  const singleLimit = isUnicode ? 70 : 160;
  const multiLimit = isUnicode ? 67 : 153;
  const segments = chars <= singleLimit ? 1 : Math.ceil(chars / multiLimit);
  return { chars, segments, isUnicode };
}

function emitSmsChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SMS_EVENT));
}

export function readSmsTemplates(): SmsTemplateRecord[] {
  if (typeof window === "undefined") return INITIAL_SMS_TEMPLATES;
  try {
    const raw = window.localStorage.getItem(SMS_TEMPLATES_STORAGE_KEY);
    if (!raw) return INITIAL_SMS_TEMPLATES;
    const saved = JSON.parse(raw) as Partial<Record<SmsTemplateKey, { body?: string; active?: boolean }>>;
    return INITIAL_SMS_TEMPLATES.map((base) => {
      const override = saved[base.key];
      if (!override) return base;
      return {
        ...base,
        body: typeof override.body === "string" && override.body.trim() ? override.body : base.defaultBody,
        active: typeof override.active === "boolean" ? override.active : base.active,
      };
    });
  } catch {
    return INITIAL_SMS_TEMPLATES;
  }
}

export function saveSmsTemplate(
  key: SmsTemplateKey,
  patch: { body: string; active: boolean },
) {
  if (typeof window === "undefined") return;
  const current = readSmsTemplates();
  const payload: Record<string, { body: string; active: boolean }> = {};
  for (const item of current) {
    payload[item.key] =
      item.key === key
        ? { body: patch.body, active: patch.active }
        : { body: item.body, active: item.active };
  }
  try {
    window.localStorage.setItem(SMS_TEMPLATES_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors.
  }
  emitSmsChange();
  if (IS_LIVE_API) {
    fireLive(
      "sms template save",
      liveSaveSmsTemplate(key, patch.body, patch.active),
    );
  }
}

export function resetSmsTemplate(key: SmsTemplateKey) {
  const base = INITIAL_SMS_TEMPLATES.find((t) => t.key === key);
  if (!base) return;
  saveSmsTemplate(key, { body: base.defaultBody, active: true });
}

export function getSmsTemplateByKey(key: SmsTemplateKey): SmsTemplateRecord {
  return (
    readSmsTemplates().find((item) => item.key === key) ??
    INITIAL_SMS_TEMPLATES[0]
  );
}

/** Renders a live persisted template using the provided variables. */
export function renderSmsTemplate(
  key: SmsTemplateKey,
  variables: Record<string, string>,
  templatesOverride?: readonly SmsTemplateRecord[],
): string {
  const list = templatesOverride ?? readSmsTemplates();
  const found =
    list.find((item) => item.key === key) ??
    INITIAL_SMS_TEMPLATES.find((item) => item.key === key);
  const body = found?.body ?? DEFAULT_SMS_TEMPLATES[key];
  return interpolateSmsText(body, variables);
}

export function readSmsConfig(): SmsProviderConfig {
  if (typeof window === "undefined") return DEFAULT_SMS_CONFIG;
  try {
    const raw = window.localStorage.getItem(SMS_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_SMS_CONFIG;
    return { ...DEFAULT_SMS_CONFIG, ...(JSON.parse(raw) as Partial<SmsProviderConfig>) };
  } catch {
    return DEFAULT_SMS_CONFIG;
  }
}

export function saveSmsConfig(config: SmsProviderConfig) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SMS_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors.
  }
  emitSmsChange();
}

export function readSmsLog(): SmsLogEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SMS_LOG_STORAGE_KEY);
    const list = raw ? (JSON.parse(raw) as SmsLogEntry[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function appendSmsLog(entry: SmsLogEntry) {
  if (typeof window === "undefined") return;
  try {
    const next = [entry, ...readSmsLog()].slice(0, 60);
    window.localStorage.setItem(SMS_LOG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors in private mode.
  }
  emitSmsChange();
}

export const mockSmsProvider: SmsProvider = {
  async send({ to, template, variables }) {
    const tpl = getSmsTemplateByKey(template);
    const body = interpolateSmsText(tpl.body, variables);
    const messageId = `sms-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    if (tpl.active) {
      appendSmsLog({
        id: messageId,
        to,
        template,
        body,
        sentAt: new Date().toISOString(),
      });
    }
    return { ok: tpl.active, messageId, body };
  },
  async sendRaw({ to, body }) {
    const messageId = `sms-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    appendSmsLog({
      id: messageId,
      to,
      template: "custom_test",
      body,
      sentAt: new Date().toISOString(),
    });
    return { ok: true, messageId, body };
  },
};

export function maskMobileNumber(mobile: string): string {
  if (mobile.length < 11) return mobile;
  return `${mobile.slice(0, 4)}****${mobile.slice(-4)}`;
}

export const smsProvider: SmsProvider = mockSmsProvider;

function subscribeSms(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === SMS_TEMPLATES_STORAGE_KEY ||
      event.key === SMS_CONFIG_STORAGE_KEY ||
      event.key === SMS_LOG_STORAGE_KEY ||
      event.key === null
    ) {
      listener();
    }
  };
  window.addEventListener(SMS_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(SMS_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

const TEMPLATES_SERVER_SNAPSHOT = JSON.stringify(INITIAL_SMS_TEMPLATES);
const CONFIG_SERVER_SNAPSHOT = JSON.stringify(DEFAULT_SMS_CONFIG);

export function useSmsTemplates() {
  const raw = useSyncExternalStore(
    subscribeSms,
    () => (typeof window === "undefined" ? TEMPLATES_SERVER_SNAPSHOT : JSON.stringify(readSmsTemplates())),
    () => TEMPLATES_SERVER_SNAPSHOT,
  );
  try {
    return { templates: JSON.parse(raw) as SmsTemplateRecord[], ready: true };
  } catch {
    return { templates: INITIAL_SMS_TEMPLATES, ready: true };
  }
}

export function useSmsConfig() {
  const raw = useSyncExternalStore(
    subscribeSms,
    () => (typeof window === "undefined" ? CONFIG_SERVER_SNAPSHOT : JSON.stringify(readSmsConfig())),
    () => CONFIG_SERVER_SNAPSHOT,
  );
  try {
    return { config: JSON.parse(raw) as SmsProviderConfig, ready: true };
  } catch {
    return { config: DEFAULT_SMS_CONFIG, ready: true };
  }
}

export function useSmsLog() {
  const raw = useSyncExternalStore(
    subscribeSms,
    () => (typeof window === "undefined" ? "[]" : JSON.stringify(readSmsLog())),
    () => "[]",
  );
  try {
    return { logs: JSON.parse(raw) as SmsLogEntry[], ready: true };
  } catch {
    return { logs: [], ready: true };
  }
}
