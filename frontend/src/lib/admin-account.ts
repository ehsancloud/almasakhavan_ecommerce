"use client";

import { useMemo } from "react";
import { apiRequest } from "@/api/client";
import { IS_LIVE_API } from "@/config/env";
import { useAdminAuth } from "@/lib/admin/auth";
import { formatJalaliDateTime } from "@/lib/admin/format";
import { ROLE_PERMISSIONS } from "@/lib/admin/permissions";
import type { AdminRole } from "@/lib/admin/types";
import {
  revalidateLiveSession,
  updateProfile,
  useAuth,
  type AuthUser,
} from "@/lib/auth";
import { mapBackendAdminRole } from "@/lib/session-sync";

/**
 * ADMIN ACCOUNT (حساب کاربری مدیریت) — data layer for /account/* when the
 * signed-in identity is an admin (مدیر کل / نویسنده محتوا / پشتیبانی /
 * مدیر فروش حضوری). Admins never shop: their account area is identity,
 * security, sessions, notifications and access — not orders/wallet.
 *
 * Live mode talks to the backend contract:
 *   GET/PATCH /api/v1/admin/account
 *   POST      /api/v1/admin/account/password
 *   GET       /api/v1/admin/account/sessions
 *   DELETE    /api/v1/admin/account/sessions/:familyId
 *   POST      /api/v1/admin/account/sessions/revoke-others
 *   POST      /api/v1/admin/account/sessions/revoke-all
 *   GET       /api/v1/admin/account/login-history
 *   GET       /api/v1/admin/account/activity
 *
 * Mock mode derives the identity from the local admin/customer session and
 * keeps editable preferences in localStorage. Sessions, login history and
 * activity have no mock source, so they return empty with `isMock: true`
 * and the UI states that honestly (حالت نمایشی) instead of inventing rows.
 */

/* ------------------------------------------------------------------ */
/* Types (backend contract)                                            */
/* ------------------------------------------------------------------ */

export type AdminAccountRoleKey =
  | "SUPER_ADMIN"
  | "AUTHOR"
  | "SUPPORT"
  | "POS_MANAGER";

export interface AdminAccountRole {
  key: string;
  nameFa: string;
}

export interface AdminAccount {
  id: string;
  fullName: string;
  email: string | null;
  mobile: string;
  type: string;
  status: string;
  role: AdminAccountRole | null;
  permissions: string[];
  isSuperAdmin: boolean;
  createdAt: string | null;
  lastLoginAt: string | null;
  otpRequired: boolean;
  hasPassword: boolean;
  notifySms: boolean;
  notifyEmail: boolean;
  /** True when derived locally in mock mode (no backend record behind it). */
  isMock?: boolean;
}

export interface AdminAccountPatch {
  fullName?: string;
  /** `null` or `""` clears the stored email (backend contract). */
  email?: string | null;
  notifySms?: boolean;
  notifyEmail?: boolean;
}

/** GET /admin/account/sessions item (final backend contract). */
export interface AdminAccountSession {
  familyId: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  current: boolean;
}

export interface AdminLoginHistoryEntry {
  familyId: string;
  ip: string | null;
  userAgent: string | null;
  startedAt: string;
  lastSeenAt: string | null;
  status: string;
  current: boolean;
}

export interface AdminAccountActivityEntry {
  id: string;
  action: string;
  entity: string | null;
  entityId: string | null;
  ip: string | null;
  createdAt: string;
}

export interface AdminAccountListResult<T> {
  items: T[];
  isMock: boolean;
}

/** Local identity facts used to derive the mock account (and shell hero). */
export interface AdminAccountIdentityHint {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  roleKey: AdminAccountRoleKey | null;
  createdAt: string | null;
  lastLoginAt: string | null;
  /** True when a storefront profile record backs this identity. */
  fromStorefront: boolean;
}

/* ------------------------------------------------------------------ */
/* Role identity                                                       */
/* ------------------------------------------------------------------ */

export const ADMIN_ROLE_KEYS: readonly AdminAccountRoleKey[] = [
  "SUPER_ADMIN",
  "AUTHOR",
  "SUPPORT",
  "POS_MANAGER",
];

/** Formal role labels for the admin account area. */
export const ADMIN_ROLE_LABELS_FA: Record<AdminAccountRoleKey, string> = {
  SUPER_ADMIN: "مدیر کل",
  AUTHOR: "نویسنده محتوا",
  SUPPORT: "پشتیبانی",
  POS_MANAGER: "مدیر فروش حضوری",
};

const PANEL_ROLE_TO_KEY: Record<AdminRole, AdminAccountRoleKey> = {
  super_admin: "SUPER_ADMIN",
  writer: "AUTHOR",
  support: "SUPPORT",
  pos_manager: "POS_MANAGER",
};

export function panelRoleToAdminRoleKey(
  role: AdminRole | null | undefined,
): AdminAccountRoleKey | null {
  return role ? PANEL_ROLE_TO_KEY[role] : null;
}

/** Normalizes a backend (`SUPER_ADMIN`) or panel (`super_admin`) role. */
export function toAdminRoleKey(
  role: string | null | undefined,
): AdminAccountRoleKey | null {
  if (!role) return null;
  const upper = role.trim().toUpperCase();
  if ((ADMIN_ROLE_KEYS as readonly string[]).includes(upper)) {
    return upper as AdminAccountRoleKey;
  }
  const panel = mapBackendAdminRole(upper);
  if (panel) return PANEL_ROLE_TO_KEY[panel];
  // Panel roles arrive lowercase (super_admin / writer / support / pos_manager).
  switch (role.trim().toLowerCase()) {
    case "super_admin":
      return "SUPER_ADMIN";
    case "writer":
      return "AUTHOR";
    case "support":
      return "SUPPORT";
    case "pos_manager":
      return "POS_MANAGER";
    default:
      return null;
  }
}

export function adminRoleLabelFa(
  role: string | null | undefined,
  fallbackNameFa?: string | null,
): string {
  const key = toAdminRoleKey(role);
  if (key) return ADMIN_ROLE_LABELS_FA[key];
  return fallbackNameFa?.trim() || "مدیر";
}

/**
 * True when a storefront identity is an admin account: backend
 * `type === "ADMIN"` or an admin role (backend or panel spelling).
 */
export function isAdminAccountUser(
  user:
    | { type?: string | null; role?: string | null }
    | null
    | undefined,
): boolean {
  if (!user) return false;
  if (user.type === "ADMIN") return true;
  return toAdminRoleKey(user.role) !== null;
}

export function adminPanelHrefForRoleKey(
  roleKey: AdminAccountRoleKey | null,
): string {
  return roleKey === "POS_MANAGER" ? "/in-store" : "/admin";
}

export function adminPanelLabelForRoleKey(
  roleKey: AdminAccountRoleKey | null,
): string {
  return roleKey === "POS_MANAGER"
    ? "ورود به بخش فروش حضوری"
    : "ورود به پنل مدیریت";
}

/** Account routes that belong to the admin account only. */
export const ADMIN_ONLY_ACCOUNT_PREFIXES = [
  "/account/security",
  "/account/sessions",
  "/account/notifications",
  "/account/access",
] as const;

/** Account routes that belong to the customer account only. */
export const CUSTOMER_ONLY_ACCOUNT_PREFIXES = [
  "/account/orders",
  "/account/wallet",
  "/account/favorites",
  "/account/support",
] as const;

export function isAdminOnlyAccountPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return ADMIN_ONLY_ACCOUNT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function isCustomerOnlyAccountPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return CUSTOMER_ONLY_ACCOUNT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/* ------------------------------------------------------------------ */
/* Resolved account identity (storefront session + admin session)      */
/* ------------------------------------------------------------------ */

export interface AccountIdentity {
  /** Effective identity for the account shell (synthesized in mock admin-only). */
  user: AuthUser | null;
  ready: boolean;
  isAdmin: boolean;
  roleKey: AdminAccountRoleKey | null;
  roleLabel: string | null;
  panelHref: string | null;
  panelLabel: string | null;
  hint: AdminAccountIdentityHint | null;
}

/**
 * Single identity resolution for the whole /account area.
 *
 * Precedence: a storefront session decides (live mode: one unified
 * identity, admin when type/role say so). With no storefront session but
 * an admin-panel session (mock demo admins keep a separate session), the
 * admin identity is synthesized so /account works for a panel-logged
 * admin. A plain customer who also holds a separate mock admin session
 * keeps the customer account (plus the panel link in the nav).
 */
export function useAccountIdentity(): AccountIdentity {
  const { user, ready } = useAuth();
  const { user: adminUser, ready: adminReady } = useAdminAuth();

  return useMemo<AccountIdentity>(() => {
    const base = {
      ready: ready && adminReady,
      isAdmin: false,
      roleKey: null,
      roleLabel: null,
      panelHref: null,
      panelLabel: null,
      hint: null,
    } satisfies Omit<AccountIdentity, "user">;

    if (user) {
      const matchingAdmin =
        adminUser && adminUser.id === user.id ? adminUser : null;
      const roleKey =
        toAdminRoleKey(user.role) ??
        (matchingAdmin ? panelRoleToAdminRoleKey(matchingAdmin.role) : null);
      const isAdmin = isAdminAccountUser(user) || matchingAdmin !== null;
      if (!isAdmin) return { ...base, user };
      return {
        ...base,
        user,
        isAdmin: true,
        roleKey,
        roleLabel: adminRoleLabelFa(roleKey),
        panelHref: adminPanelHrefForRoleKey(roleKey),
        panelLabel: adminPanelLabelForRoleKey(roleKey),
        hint: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          mobile: user.mobile,
          roleKey,
          createdAt: user.createdAt || null,
          lastLoginAt: matchingAdmin?.lastLoginAt ?? null,
          fromStorefront: true,
        },
      };
    }

    if (adminUser) {
      const roleKey = panelRoleToAdminRoleKey(adminUser.role);
      const synthesized: AuthUser = {
        id: adminUser.id,
        mobile: adminUser.mobile,
        fullName: adminUser.displayName,
        email: adminUser.email,
        // No account-creation date exists for a mock panel session; the
        // profile page reads createdAt from the account record (null →
        // «ثبت نشده است»), never from this placeholder.
        createdAt: adminUser.lastLoginAt,
        type: "ADMIN",
        role: roleKey,
      };
      return {
        ...base,
        user: synthesized,
        isAdmin: true,
        roleKey,
        roleLabel: adminRoleLabelFa(roleKey),
        panelHref: adminPanelHrefForRoleKey(roleKey),
        panelLabel: adminPanelLabelForRoleKey(roleKey),
        hint: {
          id: adminUser.id,
          fullName: adminUser.displayName,
          email: adminUser.email,
          mobile: adminUser.mobile,
          roleKey,
          createdAt: null,
          lastLoginAt: adminUser.lastLoginAt,
          fromStorefront: false,
        },
      };
    }

    return { ...base, user: null };
  }, [user, ready, adminUser, adminReady]);
}

/* ------------------------------------------------------------------ */
/* Formal labels: status, permissions, audit activity                  */
/* ------------------------------------------------------------------ */

export const ADMIN_ACCOUNT_STATUS_LABELS_FA: Record<string, string> = {
  ACTIVE: "فعال",
  INACTIVE: "غیرفعال",
  DISABLED: "غیرفعال",
  SUSPENDED: "تعلیق‌شده",
  BLOCKED: "مسدود",
  PENDING: "در انتظار تأیید",
};

export function adminAccountStatusLabelFa(status: string | null | undefined): string {
  if (!status) return "نامشخص";
  return ADMIN_ACCOUNT_STATUS_LABELS_FA[status.trim().toUpperCase()] ?? status;
}

const PERMISSION_RESOURCE_LABELS_FA: Record<string, string> = {
  dashboard: "پیشخوان مدیریت",
  products: "محصولات",
  categories: "دسته‌بندی‌ها",
  orders: "سفارش‌ها",
  customers: "مشتریان",
  users: "کاربران",
  admins: "مدیران",
  roles: "نقش‌ها",
  permissions: "دسترسی‌ها",
  blog: "وبلاگ",
  discounts: "کدهای تخفیف",
  reviews: "دیدگاه‌ها",
  support: "پشتیبانی",
  tickets: "تیکت‌های پشتیبانی",
  reports: "گزارش‌ها",
  settings: "تنظیمات",
  inventory: "موجودی و انبار",
  media: "رسانه‌ها",
  banners: "بنرها",
  pages: "صفحه‌ها",
  wallet: "کیف پول",
  payments: "پرداخت‌ها",
  shipping: "ارسال",
  sms: "پیامک‌ها",
  seo: "بهینه‌سازی سایت",
  audit: "گزارش فعالیت‌ها",
  wholesale: "فروش عمده",
  pos: "فروش حضوری",
  in_store: "فروش حضوری",
  "in-store": "فروش حضوری",
  sales: "فروش",
  checks: "چک‌ها",
  account: "حساب کاربری",
};

const PERMISSION_ACTION_LABELS_FA: Record<string, string> = {
  read: "مشاهده",
  view: "مشاهده",
  create: "ایجاد",
  update: "ویرایش",
  edit: "ویرایش",
  delete: "حذف",
  manage: "مدیریت",
  publish: "انتشار",
  reply: "پاسخ‌گویی",
  status: "تغییر وضعیت",
  changestatus: "تغییر وضعیت",
  export: "خروجی‌گرفتن از",
  import: "واردکردن",
  approve: "تأیید",
  refund: "بازپرداخت",
  adjust: "اصلاح",
};

/** Explicit formal labels for the most common backend permission keys. */
export const ADMIN_PERMISSION_LABELS_FA: Record<string, string> = {
  "dashboard.read": "مشاهده پیشخوان مدیریت",
  "products.read": "مشاهده محصولات",
  "products.create": "ایجاد محصول",
  "products.update": "ویرایش محصولات",
  "products.delete": "حذف محصولات",
  "categories.read": "مشاهده دسته‌بندی‌ها",
  "categories.create": "ایجاد دسته‌بندی",
  "categories.update": "ویرایش دسته‌بندی‌ها",
  "categories.delete": "حذف دسته‌بندی‌ها",
  "orders.read": "مشاهده سفارش‌ها",
  "orders.create": "ثبت سفارش",
  "orders.update": "ویرایش سفارش‌ها",
  "orders.delete": "حذف سفارش‌ها",
  "customers.read": "مشاهده مشتریان",
  "customers.create": "ایجاد مشتری",
  "customers.update": "ویرایش مشتریان",
  "customers.delete": "حذف مشتریان",
  "blog.read": "مشاهده وبلاگ",
  "blog.create": "ایجاد نوشته وبلاگ",
  "blog.update": "ویرایش نوشته‌های وبلاگ",
  "blog.delete": "حذف نوشته‌های وبلاگ",
  "blog.publish": "انتشار نوشته‌های وبلاگ",
  "discounts.read": "مشاهده کدهای تخفیف",
  "discounts.create": "ایجاد کد تخفیف",
  "discounts.update": "ویرایش کدهای تخفیف",
  "discounts.delete": "حذف کدهای تخفیف",
  "reviews.read": "مشاهده دیدگاه‌ها",
  "reviews.update": "مدیریت دیدگاه‌ها",
  "reviews.delete": "حذف دیدگاه‌ها",
  "support.read": "مشاهده تیکت‌های پشتیبانی",
  "support.create": "ثبت تیکت پشتیبانی",
  "support.reply": "پاسخ‌گویی به تیکت‌های پشتیبانی",
  "support.update": "مدیریت تیکت‌های پشتیبانی",
  "reports.read": "مشاهده گزارش‌ها",
  "settings.read": "مشاهده تنظیمات",
  "settings.update": "ویرایش تنظیمات",
  "admins.read": "مشاهده مدیران",
  "admins.create": "ایجاد حساب مدیر",
  "admins.update": "ویرایش حساب مدیران",
  "admins.delete": "حذف حساب مدیران",
  "inventory.read": "مشاهده موجودی و انبار",
  "inventory.update": "ویرایش موجودی و انبار",
  "media.read": "مشاهده رسانه‌ها",
  "media.create": "بارگذاری رسانه",
  "media.delete": "حذف رسانه‌ها",
  "pos.read": "مشاهده فروش حضوری",
  "pos.create": "ثبت فروش حضوری",
  "pos.update": "ویرایش فروش حضوری",
  "audit.read": "مشاهده گزارش فعالیت‌ها",
};

/**
 * Formal Persian label for a backend permission key (`dashboard.read`,
 * `products:update`, `ORDERS_UPDATE`, …). Unknown keys fall back to a
 * composed «اقدام + بخش» label, then to the raw key — never hidden.
 */
export function adminPermissionLabelFa(key: string): string {
  const normalized = key.trim().toLowerCase().replace(/[:_]/g, ".");
  const explicit = ADMIN_PERMISSION_LABELS_FA[normalized];
  if (explicit) return explicit;

  const parts = normalized.split(".").filter(Boolean);
  if (parts.length >= 2) {
    const action = PERMISSION_ACTION_LABELS_FA[parts[parts.length - 1]];
    const resourceKey = parts.slice(0, -1).join(".");
    const resource =
      PERMISSION_RESOURCE_LABELS_FA[resourceKey] ??
      PERMISSION_RESOURCE_LABELS_FA[parts[0]];
    if (action && resource) return `${action} ${resource}`;
    if (resource) return resource;
  }
  const single = PERMISSION_RESOURCE_LABELS_FA[normalized];
  if (single) return single;
  return key;
}

const ACTIVITY_ACTION_LABELS_FA: Record<string, string> = {
  LOGIN: "ورود به حساب کاربری",
  LOGOUT: "خروج از حساب کاربری",
  LOGIN_FAILED: "تلاش ناموفق برای ورود",
  LOGIN_SUCCESS: "ورود موفق به حساب کاربری",
  PASSWORD_CHANGED: "تغییر گذرواژه",
  PASSWORD_CHANGE: "تغییر گذرواژه",
  PROFILE_UPDATED: "به‌روزرسانی اطلاعات حساب کاربری",
  ACCOUNT_UPDATED: "به‌روزرسانی اطلاعات حساب کاربری",
  NOTIFICATION_PREFS_UPDATED: "تغییر تنظیمات اعلان‌ها",
  NOTIFICATIONS_UPDATED: "تغییر تنظیمات اعلان‌ها",
  SESSION_REVOKED: "لغو یک نشست فعال",
  SESSIONS_REVOKED: "لغو نشست‌های فعال",
  SESSION_REVOKE_OTHERS: "خروج از سایر نشست‌ها",
  SESSION_REVOKE_ALL: "خروج از تمامی دستگاه‌ها",
  OTP_REQUESTED: "درخواست کد تأیید پیامکی",
  OTP_VERIFIED: "تأیید کد پیامکی",
  CREATE: "ایجاد",
  CREATED: "ایجاد",
  UPDATE: "ویرایش",
  UPDATED: "ویرایش",
  DELETE: "حذف",
  DELETED: "حذف",
  PUBLISH: "انتشار",
  PUBLISHED: "انتشار",
  STATUS_CHANGED: "تغییر وضعیت",
  ROLE_CHANGED: "تغییر نقش",
  PERMISSIONS_CHANGED: "تغییر دسترسی‌ها",
};

const ACTIVITY_ENTITY_LABELS_FA: Record<string, string> = {
  USER: "کاربر",
  ADMIN: "مدیر",
  CUSTOMER: "مشتری",
  ROLE: "نقش",
  PRODUCT: "محصول",
  CATEGORY: "دسته‌بندی",
  ORDER: "سفارش",
  BLOGPOST: "نوشته وبلاگ",
  BLOG_POST: "نوشته وبلاگ",
  TICKET: "تیکت پشتیبانی",
  SUPPORTTICKET: "تیکت پشتیبانی",
  DISCOUNT: "کد تخفیف",
  SETTING: "تنظیمات",
  SETTINGS: "تنظیمات",
  REVIEW: "دیدگاه",
  BANNER: "بنر",
  PAGE: "صفحه",
  INVENTORY: "موجودی",
  PAYMENT: "پرداخت",
  SESSION: "نشست",
  ACCOUNT: "حساب کاربری",
};

/** Formal label for an audit action; unknown actions stay raw (never hidden). */
export function adminActivityActionLabelFa(action: string): string {
  const normalized = action.trim().toUpperCase().replace(/[.\-]/g, "_");
  return ACTIVITY_ACTION_LABELS_FA[normalized] ?? action;
}

export function adminActivityEntityLabelFa(
  entity: string | null | undefined,
): string | null {
  if (!entity) return null;
  const normalized = entity.trim().toUpperCase().replace(/[.\-\s]/g, "_");
  return ACTIVITY_ENTITY_LABELS_FA[normalized] ?? entity;
}

export const LOGIN_HISTORY_STATUS_LABELS_FA: Record<string, string> = {
  ACTIVE: "فعال",
  REVOKED: "لغوشده",
  EXPIRED: "منقضی‌شده",
  SUCCESS: "موفق",
  FAILED: "ناموفق",
  LOGGED_OUT: "خروج انجام‌شده",
};

export function loginHistoryStatusLabelFa(status: string | null | undefined): string {
  if (!status) return "نامشخص";
  return LOGIN_HISTORY_STATUS_LABELS_FA[status.trim().toUpperCase()] ?? status;
}

/* ------------------------------------------------------------------ */
/* User-agent + date formatting (fa)                                   */
/* ------------------------------------------------------------------ */

export interface ParsedUserAgent {
  browser: string;
  os: string;
  device: string;
  /** e.g. «گوگل کروم در ویندوز» */
  label: string;
}

/** Best-effort browser/OS/device labels in Persian from a raw UA string. */
export function parseUserAgentFa(userAgent: string | null | undefined): ParsedUserAgent {
  const ua = userAgent ?? "";

  let browser = "مرورگر نامشخص";
  if (/EdgA?\/|EdgiOS\//.test(ua)) browser = "مایکروسافت اج";
  else if (/OPR\/|Opera/.test(ua)) browser = "اپرا";
  else if (/SamsungBrowser\//.test(ua)) browser = "سامسونگ اینترنت";
  else if (/Firefox\/|FxiOS\//.test(ua)) browser = "موزیلا فایرفاکس";
  else if (/CriOS\/|Chrome\//.test(ua)) browser = "گوگل کروم";
  else if (/Safari\//.test(ua)) browser = "سافاری";

  let os = "سیستم‌عامل نامشخص";
  if (/Windows/.test(ua)) os = "ویندوز";
  else if (/Android/.test(ua)) os = "اندروید";
  else if (/iPhone|iPad|iPod/.test(ua)) os = "آی‌اواس";
  else if (/Mac OS X|Macintosh/.test(ua)) os = "مک‌اواس";
  else if (/Linux/.test(ua)) os = "لینوکس";

  let device = "رایانه";
  if (/iPad|Tablet/.test(ua)) device = "تبلت";
  else if (/Mobile|iPhone|Android/.test(ua)) device = "تلفن همراه";

  return { browser, os, device, label: `${browser} در ${os}` };
}

/** Jalali date-time in Tehran time; «ثبت نشده است» when absent/invalid. */
export function formatAdminAccountDateTime(
  value: string | null | undefined,
): string {
  if (!value) return "ثبت نشده است";
  const formatted = formatJalaliDateTime(value);
  return formatted === "—" ? "ثبت نشده است" : formatted;
}

/* ------------------------------------------------------------------ */
/* Mock derivation (local session + localStorage preferences)          */
/* ------------------------------------------------------------------ */

const MOCK_PREFS_KEY = "almasakhavan_admin_account_prefs_v1";

interface MockAdminAccountPrefs {
  fullName?: string;
  email?: string;
  notifySms?: boolean;
  notifyEmail?: boolean;
}

function readMockPrefs(id: string): MockAdminAccountPrefs {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(MOCK_PREFS_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, MockAdminAccountPrefs>) : {};
    return all[id] ?? {};
  } catch {
    return {};
  }
}

function writeMockPrefs(id: string, patch: MockAdminAccountPrefs) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(MOCK_PREFS_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, MockAdminAccountPrefs>) : {};
    all[id] = { ...all[id], ...patch };
    window.localStorage.setItem(MOCK_PREFS_KEY, JSON.stringify(all));
  } catch {
    // Ignore quota / private-mode errors.
  }
}

const MOCK_ACTION_TO_BACKEND: Record<string, string> = {
  view: "read",
  create: "create",
  edit: "update",
  delete: "delete",
  publish: "publish",
  changeStatus: "status",
  reply: "reply",
};

/** Mock permission keys from the panel RBAC matrix, in backend key style. */
function mockPermissionsForRole(roleKey: AdminAccountRoleKey | null): string[] {
  if (!roleKey || roleKey === "SUPER_ADMIN") return [];
  const panelRole = mapBackendAdminRole(roleKey);
  if (!panelRole) return [];
  const matrix = ROLE_PERMISSIONS[panelRole];
  const keys: string[] = [];
  for (const [resource, actions] of Object.entries(matrix)) {
    if (!actions) continue;
    // Settings sub-resources (settings.general…) collapse to `settings`.
    const baseResource = resource.split(".")[0];
    for (const action of actions) {
      const key = `${baseResource}.${MOCK_ACTION_TO_BACKEND[action] ?? action}`;
      if (!keys.includes(key)) keys.push(key);
    }
  }
  return keys;
}

function mockAccountFromHint(hint: AdminAccountIdentityHint): AdminAccount {
  const prefs = readMockPrefs(hint.id);
  return {
    id: hint.id,
    fullName: prefs.fullName ?? hint.fullName,
    email: prefs.email ?? (hint.email || null),
    mobile: hint.mobile,
    type: "ADMIN",
    status: "ACTIVE",
    role: hint.roleKey
      ? { key: hint.roleKey, nameFa: ADMIN_ROLE_LABELS_FA[hint.roleKey] }
      : null,
    permissions: mockPermissionsForRole(hint.roleKey),
    isSuperAdmin: hint.roleKey === "SUPER_ADMIN",
    createdAt: hint.createdAt,
    lastLoginAt: hint.lastLoginAt,
    // Admin login is password + mandatory SMS OTP on every login (D01).
    otpRequired: true,
    hasPassword: true,
    notifySms: prefs.notifySms ?? true,
    notifyEmail: prefs.notifyEmail ?? true,
    isMock: true,
  };
}

const wait = (ms: number) =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

/* ------------------------------------------------------------------ */
/* Live response normalization (envelope already unwrapped once)       */
/* ------------------------------------------------------------------ */

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizeAccount(raw: unknown): AdminAccount {
  const record = asRecord(raw);
  const inner = record ? asRecord(record.account) ?? record : null;
  if (!inner) throw new Error("پاسخ سرور برای اطلاعات حساب کاربری معتبر نیست.");
  const roleRecord = asRecord(inner.role);
  const roleKey =
    typeof inner.role === "string"
      ? inner.role
      : typeof roleRecord?.key === "string"
        ? roleRecord.key
        : null;
  return {
    id: String(inner.id ?? ""),
    fullName: typeof inner.fullName === "string" ? inner.fullName : "",
    email: typeof inner.email === "string" && inner.email ? inner.email : null,
    mobile: typeof inner.mobile === "string" ? inner.mobile : "",
    type: typeof inner.type === "string" ? inner.type : "ADMIN",
    status: typeof inner.status === "string" ? inner.status : "ACTIVE",
    role: roleKey
      ? {
          key: roleKey,
          nameFa:
            typeof roleRecord?.nameFa === "string"
              ? roleRecord.nameFa
              : adminRoleLabelFa(roleKey),
        }
      : null,
    permissions: Array.isArray(inner.permissions)
      ? inner.permissions.filter(
          (item): item is string => typeof item === "string",
        )
      : [],
    isSuperAdmin: inner.isSuperAdmin === true,
    createdAt: typeof inner.createdAt === "string" ? inner.createdAt : null,
    lastLoginAt:
      typeof inner.lastLoginAt === "string" ? inner.lastLoginAt : null,
    otpRequired: inner.otpRequired !== false,
    hasPassword: inner.hasPassword === true,
    notifySms: inner.notifySms !== false,
    notifyEmail: inner.notifyEmail !== false,
  };
}

function normalizeList<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  const record = asRecord(raw);
  if (record) {
    // Paginated envelope remnant ({ data, meta }) or { items }.
    if (Array.isArray(record.data)) return record.data as T[];
    if (Array.isArray(record.items)) return record.items as T[];
  }
  return [];
}

const ADMIN_ACCOUNT_BASE = "/api/v1/admin/account";

/* ------------------------------------------------------------------ */
/* API functions                                                       */
/* ------------------------------------------------------------------ */

export async function fetchAdminAccount(
  hint: AdminAccountIdentityHint,
): Promise<AdminAccount> {
  if (!IS_LIVE_API) {
    await wait(250);
    return mockAccountFromHint(hint);
  }
  const raw = await apiRequest<unknown>(ADMIN_ACCOUNT_BASE);
  return normalizeAccount(raw);
}

/**
 * Awaits the server (live) before resolving — callers toast success only
 * after this resolves. Live success also refreshes the cached unified
 * profile so the shell hero/sidebar name cannot go stale.
 */
export async function updateAdminAccount(
  hint: AdminAccountIdentityHint,
  patch: AdminAccountPatch,
): Promise<AdminAccount> {
  if (!IS_LIVE_API) {
    await wait(350);
    // Email null/"" clears the stored email, mirroring the live contract.
    const normalizedPatch: MockAdminAccountPrefs = {
      ...patch,
      email: patch.email === null ? "" : patch.email,
    };
    writeMockPrefs(hint.id, normalizedPatch);
    // Keep a backing storefront record (mock customer list) in sync so the
    // shell identity reflects a name/email edit; panel-only demo admins
    // have no such record and the prefs above are their source.
    if (hint.fromStorefront && (patch.fullName !== undefined || patch.email !== undefined)) {
      const current = mockAccountFromHint(hint);
      try {
        await updateProfile(hint.id, {
          fullName: patch.fullName ?? current.fullName,
          email: normalizedPatch.email ?? current.email ?? "",
        });
      } catch {
        // No storefront record for this identity; prefs already saved.
      }
    }
    return mockAccountFromHint(hint);
  }
  const raw = await apiRequest<unknown>(ADMIN_ACCOUNT_BASE, {
    method: "PATCH",
    body: patch,
  });
  const account = normalizeAccount(raw);
  // The account is saved; a failed profile re-sync must not turn the
  // confirmed write into a reported failure.
  await revalidateLiveSession({ force: true }).catch(() => null);
  return account;
}

export interface ChangeAdminPasswordResult {
  /** True in mock mode: validated locally, nothing was changed server-side. */
  isMock: boolean;
  /** Live: `{ ok, sessionsRevoked }` — refresh-token families revoked. */
  sessionsRevoked: number | null;
}

/**
 * Live: the backend revokes every refresh-token family on success, so the
 * caller must log out and send the admin to the login page. Mock: form
 * validation only, clearly labeled نمایشی by the caller.
 */
export async function changeAdminPassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<ChangeAdminPasswordResult> {
  if (!IS_LIVE_API) {
    await wait(350);
    return { isMock: true, sessionsRevoked: null };
  }
  const raw = await apiRequest<unknown>(`${ADMIN_ACCOUNT_BASE}/password`, {
    method: "POST",
    body: input,
  });
  const record = asRecord(raw);
  return {
    isMock: false,
    sessionsRevoked:
      typeof record?.sessionsRevoked === "number"
        ? record.sessionsRevoked
        : null,
  };
}

export async function fetchAdminSessions(): Promise<
  AdminAccountListResult<AdminAccountSession>
> {
  if (!IS_LIVE_API) {
    await wait(250);
    return { items: [], isMock: true };
  }
  const raw = await apiRequest<unknown>(`${ADMIN_ACCOUNT_BASE}/sessions`);
  return { items: normalizeList<AdminAccountSession>(raw), isMock: false };
}

export async function revokeAdminSession(familyId: string): Promise<void> {
  if (!IS_LIVE_API) {
    await wait(250);
    return;
  }
  await apiRequest(
    `${ADMIN_ACCOUNT_BASE}/sessions/${encodeURIComponent(familyId)}`,
    { method: "DELETE" },
  );
}

export interface RevokeOtherAdminSessionsResult {
  isMock: boolean;
  /** Live: `{ ok, sessionsRevoked, currentKnown }`. */
  sessionsRevoked: number | null;
  /**
   * False when the backend could not identify the current session, in
   * which case ALL sessions (including the current one) were revoked —
   * the caller must log out and redirect to the admin login.
   */
  currentKnown: boolean;
}

export async function revokeOtherAdminSessions(): Promise<RevokeOtherAdminSessionsResult> {
  if (!IS_LIVE_API) {
    await wait(250);
    return { isMock: true, sessionsRevoked: null, currentKnown: true };
  }
  const raw = await apiRequest<unknown>(
    `${ADMIN_ACCOUNT_BASE}/sessions/revoke-others`,
    { method: "POST", body: {} },
  );
  const record = asRecord(raw);
  return {
    isMock: false,
    sessionsRevoked:
      typeof record?.sessionsRevoked === "number"
        ? record.sessionsRevoked
        : null,
    // Only an explicit false means the current session went down too.
    currentKnown: record?.currentKnown !== false,
  };
}

export async function revokeAllAdminSessions(): Promise<{ isMock: boolean }> {
  if (!IS_LIVE_API) {
    await wait(250);
    return { isMock: true };
  }
  await apiRequest(`${ADMIN_ACCOUNT_BASE}/sessions/revoke-all`, {
    method: "POST",
    body: {},
  });
  return { isMock: false };
}

export async function fetchAdminLoginHistory(): Promise<
  AdminAccountListResult<AdminLoginHistoryEntry>
> {
  if (!IS_LIVE_API) {
    await wait(250);
    return { items: [], isMock: true };
  }
  const raw = await apiRequest<unknown>(`${ADMIN_ACCOUNT_BASE}/login-history`);
  return { items: normalizeList<AdminLoginHistoryEntry>(raw), isMock: false };
}

export async function fetchAdminActivity(): Promise<
  AdminAccountListResult<AdminAccountActivityEntry>
> {
  if (!IS_LIVE_API) {
    await wait(250);
    return { items: [], isMock: true };
  }
  const raw = await apiRequest<unknown>(`${ADMIN_ACCOUNT_BASE}/activity`);
  return {
    items: normalizeList<AdminAccountActivityEntry>(raw),
    isMock: false,
  };
}
