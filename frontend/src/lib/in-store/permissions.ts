import type { AdminRole } from "@/lib/admin/types";

/**
 * =====================================================================
 * CENTRAL RBAC & NAVIGATION CONFIG FOR `/in-store`
 * =====================================================================
 * Grants access to `super_admin` and `pos_manager` (مدیر حضوری). Structured as a role
 * matrix so future in-store roles (e.g. cashier / accountant) can be added
 * in this single file without touching layouts or pages.
 */

export type InStoreResource =
  | "dashboard"
  | "sales"
  | "purchases"
  | "inventory"
  | "checks"
  | "payments"
  | "customers"
  | "wholesale"
  | "reports"
  | "settings";

export type InStoreAction = "view" | "create" | "edit" | "delete" | "export";

export type InStorePermissionKey = `${InStoreResource}.${InStoreAction}`;

export interface InStoreNavItem {
  key: InStoreResource;
  label: string;
  href: string;
  description: string;
  exact?: boolean;
}

const ALL_IN_STORE_ACTIONS: readonly InStoreAction[] = [
  "view",
  "create",
  "edit",
  "delete",
  "export",
];

/**
 * Role matrix for the in-store panel (`super_admin` + `pos_manager`).
 */
export const IN_STORE_ROLE_PERMISSIONS: Partial<
  Record<AdminRole, Partial<Record<InStoreResource, readonly InStoreAction[]>>>
> = {
  super_admin: {
    dashboard: ["view"],
    sales: ALL_IN_STORE_ACTIONS,
    purchases: ALL_IN_STORE_ACTIONS,
    inventory: ALL_IN_STORE_ACTIONS,
    checks: ALL_IN_STORE_ACTIONS,
    payments: ALL_IN_STORE_ACTIONS,
    customers: ALL_IN_STORE_ACTIONS,
    wholesale: ALL_IN_STORE_ACTIONS,
    reports: ["view", "export"],
    settings: ["view", "edit"],
  },
  pos_manager: {
    dashboard: ["view"],
    sales: ALL_IN_STORE_ACTIONS,
    purchases: ALL_IN_STORE_ACTIONS,
    inventory: ALL_IN_STORE_ACTIONS,
    checks: ALL_IN_STORE_ACTIONS,
    payments: ALL_IN_STORE_ACTIONS,
    customers: ALL_IN_STORE_ACTIONS,
    wholesale: ALL_IN_STORE_ACTIONS,
    reports: ["view", "export"],
    settings: ["view", "edit"],
  },
};

/**
 * Primary sidebar menu in exact requested order.
 */
export const IN_STORE_NAV_ITEMS: InStoreNavItem[] = [
  {
    key: "dashboard",
    label: "داشبورد",
    href: "/in-store",
    description: "خلاصه فروش حضوری، خرید عمده، سررسید چک‌ها و وضعیت صندوق",
    exact: true,
  },
  {
    key: "sales",
    label: "فروش حضوری",
    href: "/in-store/sales",
    description: "ثبت و مدیریت فاکتورهای فروش مستقیم فروشگاه",
  },
  {
    key: "purchases",
    label: "خرید عمده",
    href: "/in-store/purchases",
    description: "مدیریت فاکتورهای خرید عمده از تأمین‌کنندگان و شالیکوبی‌ها",
  },
  {
    key: "inventory",
    label: "انبار و موجودی",
    href: "/in-store/inventory",
    description: "مشاهده موجودی کل واریانت‌ها، کاردکس گردش انبار و تعدیل دستی",
  },
  {
    key: "checks",
    label: "مدیریت چک‌ها",
    href: "/in-store/checks",
    description: "پیگیری چک‌های دریافتی و پرداختی، تاریخ سررسید و وصول",
  },
  {
    key: "payments",
    label: "پرداخت‌ها",
    href: "/in-store/payments",
    description: "ثبت اسناد دریافت از مشتری و پرداخت به تأمین‌کننده",
  },
  {
    key: "customers",
    label: "مشتریان",
    href: "/in-store/customers",
    description: "مدیریت مشتریان حضوری و وضعیت مانده حساب بدهکار/بستانکار",
  },
  {
    key: "wholesale",
    label: "درخواست‌های عمده",
    href: "/in-store/wholesale",
    description: "بررسی درخواست‌های خرید عمده ثبت‌شده در سایت و تبدیل به مشتری",
  },
  {
    key: "reports",
    label: "گزارش‌ها",
    href: "/in-store/reports",
    description: "گزارش فروش حضوری، خرید عمده، گردش نقدی و چک‌ها",
  },
  {
    key: "settings",
    label: "تنظیمات",
    href: "/in-store/settings",
    description: "تنظیمات شماره‌گذاری فاکتورها، اسناد، چاپ و یادآوری چک",
  },
];

export function canPerformInStore(
  role: AdminRole | null | undefined,
  permission: InStorePermissionKey,
): boolean {
  if (!role) return false;
  const lastDot = permission.lastIndexOf(".");
  if (lastDot <= 0) return false;
  const resource = permission.slice(0, lastDot) as InStoreResource;
  const action = permission.slice(lastDot + 1) as InStoreAction;
  const actions = IN_STORE_ROLE_PERMISSIONS[role]?.[resource];
  return Boolean(actions?.includes(action));
}

export function canAccessInStorePath(
  role: AdminRole | null | undefined,
  pathname: string,
): boolean {
  if (!role) return false;
  const clean = pathname.split("?")[0]?.split("#")[0] || "/in-store";
  const normalized = clean.length > 1 && clean.endsWith("/") ? clean.slice(0, -1) : clean;
  if (normalized === "/in-store") return canPerformInStore(role, "dashboard.view");

  const sorted = [...IN_STORE_NAV_ITEMS]
    .filter((item) => !item.exact)
    .sort((a, b) => b.href.length - a.href.length);

  for (const item of sorted) {
    if (normalized === `${item.href}/new`) {
      return canPerformInStore(role, `${item.key}.create`);
    }
    if (normalized.startsWith(`${item.href}/`) && normalized.endsWith("/edit")) {
      return canPerformInStore(role, `${item.key}.edit`);
    }
    if (normalized === item.href || normalized.startsWith(`${item.href}/`)) {
      return canPerformInStore(role, `${item.key}.view`);
    }
  }

  return canPerformInStore(role, "settings.view");
}

export function getAllowedInStoreNavItems(
  role: AdminRole | null | undefined,
): InStoreNavItem[] {
  if (!role) return [];
  return IN_STORE_NAV_ITEMS.filter((item) =>
    canPerformInStore(role, `${item.key}.view`),
  );
}

export function getInStoreNavMeta(key: InStoreResource): InStoreNavItem | null {
  return IN_STORE_NAV_ITEMS.find((item) => item.key === key) ?? null;
}
