import type {
  AdminDashboardMode,
  AdminNavItem,
  AdminResource,
  AdminRole,
  AdminSettingsNavItem,
  PermissionAction,
  PermissionKey,
} from "@/lib/admin/types";

/**
 * =====================================================================
 * CENTRAL RBAC & NAVIGATION CONFIG — Single source of truth for /admin
 * =====================================================================
 * Changing a role's route access, sidebar visibility, global search results,
 * dashboard mode, or fine-grained action permissions only requires editing this file.
 */

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "مدیر کل",
  writer: "نویسنده",
  support: "پشتیبان",
  pos_manager: "مدیر حضوری",
};

export const ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  super_admin: "دسترسی کامل به تنظیمات، سفارشات، کاربران و تمام بخش‌های فروشگاه",
  writer: "مدیریت نوشته‌های وبلاگ، بنرها، صفحه اصلی و ویرایش متن صفحات",
  support: "مشاهده سفارشات و مشتریان، و پاسخگویی و مدیریت تیکت‌های پشتیبانی",
  pos_manager: "مدیریت فروش حضوری، انبار، چک‌ها، پرداخت‌ها و مشتریان فروشگاه",
};

export const ACTION_LABELS: Record<PermissionAction, string> = {
  view: "مشاهده",
  create: "ایجاد",
  edit: "ویرایش",
  delete: "حذف",
  publish: "انتشار",
  changeStatus: "تغییر وضعیت",
  reply: "پاسخگویی",
};

export const DASHBOARD_MODE_LABELS: Record<AdminDashboardMode, string> = {
  full: "نمای کامل مدیریت",
  content: "نمای محدود (آمار وبلاگ)",
  support: "نمای محدود (سفارش و تیکت)",
};

const ALL_ACTIONS: readonly PermissionAction[] = [
  "view",
  "create",
  "edit",
  "delete",
  "publish",
  "changeStatus",
  "reply",
];

type RoleResourceMatrix = Partial<Record<AdminResource, readonly PermissionAction[]>>;

/**
 * Dashboard view mode per role.
 */
export const ROLE_DASHBOARD_MODE: Record<AdminRole, AdminDashboardMode> = {
  super_admin: "full",
  writer: "content",
  support: "support",
  pos_manager: "support",
};

/**
 * Fine-grained permission matrix per role.
 * Matches the Stage 1 spec table row-for-row:
 * - super_admin: full access across all sections and settings
 * - writer: limited dashboard (blog stats), full blog, settings (banners, home, pages)
 * - support: limited dashboard (orders & tickets), orders (view), customers (view), support (view/reply/changeStatus/close)
 */
export const ROLE_PERMISSIONS: Record<AdminRole, RoleResourceMatrix> = {
  super_admin: {
    dashboard: ["view"],
    products: ALL_ACTIONS,
    reviews: ["view", "edit", "delete", "publish", "reply"],
    categories: ALL_ACTIONS,
    orders: ALL_ACTIONS,
    customers: ALL_ACTIONS,
    blog: ALL_ACTIONS,
    discounts: ALL_ACTIONS,
    settings: ["view", "edit"],
    "settings.general": ["view", "edit"],
    "settings.paymentShipping": ["view", "edit"],
    "settings.sms": ["view", "edit"],
    "settings.social": ["view", "edit"],
    "settings.admins": ["view", "create", "edit", "delete"],
    "settings.seo": ["view", "edit"],
    "settings.location": ["view", "edit"],
    "settings.banners": ["view", "create", "edit", "delete", "publish"],
    "settings.home": ["view", "edit", "publish"],
    "settings.pages": ["view", "edit", "publish"],
    reports: ["view"],
    support: ALL_ACTIONS,
  },
  writer: {
    dashboard: ["view"],
    blog: ["view", "create", "edit", "delete", "publish"],
    settings: ["view"],
    "settings.banners": ["view", "create", "edit", "delete", "publish"],
    "settings.home": ["view", "edit", "publish"],
    "settings.pages": ["view", "edit", "publish"],
  },
  support: {
    dashboard: ["view"],
    reviews: ["view", "edit", "delete", "publish", "reply"],
    orders: ["view"],
    customers: ["view"],
    support: ["view", "create", "reply", "changeStatus"],
  },
  // POS manager lives in /in-store; in /admin they only see the dashboard
  // shell (login redirects them to the in-store panel).
  pos_manager: {
    dashboard: ["view"],
    orders: ["view"],
    customers: ["view"],
  },
};

/**
 * All settings sub-sections in canonical Stage 5 order.
 * Grouped into "system" (super_admin only) and "content" (super_admin + writer).
 */
export const ADMIN_SETTINGS_ITEMS: AdminSettingsNavItem[] = [
  {
    key: "settings.general",
    label: "اطلاعات عمومی",
    href: "/admin/settings/general",
    icon: "general",
    description: "نام فروشگاه، لوگو، توضیحات کوتاه و راه‌های ارتباطی اصلی",
    group: "system",
    requiredPermission: "settings.general.view",
    keywords: ["تنظیمات", "عمومی", "لوگو", "برند", "تلفن", "ایمیل", "نام فروشگاه"],
  },
  {
    key: "settings.home",
    label: "صفحه اصلی",
    href: "/admin/settings/home",
    icon: "home",
    description: "چیدمان و محتوای بخش‌های صفحه‌ی نخست فروشگاه",
    group: "content",
    requiredPermission: "settings.home.view",
    keywords: ["صفحه اصلی", "خانه", "هیرو", "پرفروش‌ترین", "دسته‌بندی‌ها"],
  },
  {
    key: "settings.paymentShipping",
    label: "پرداخت و ارسال",
    href: "/admin/settings/payment-shipping",
    icon: "paymentShipping",
    description: "درگاه‌های پرداخت، روش‌ها و تعرفه‌های ارسال و سقف ارسال رایگان",
    group: "system",
    requiredPermission: "settings.paymentShipping.view",
    keywords: ["پرداخت", "درگاه", "زرین‌پال", "ارسال", "پست", "باربری", "هزینه ارسال"],
  },
  {
    key: "settings.sms",
    label: "پیامک‌ها",
    href: "/admin/settings/sms",
    icon: "sms",
    description: "تنظیمات پنل پیامک و مدیریت قالب پیامک‌های خودکار فروشگاه و پنل‌ها",
    group: "system",
    requiredPermission: "settings.sms.view",
    keywords: ["پیامک", "sms", "قالب", "الگو", "otp", "یادآوری چک"],
  },
  {
    key: "settings.social",
    label: "شبکه‌های اجتماعی",
    href: "/admin/settings/social",
    icon: "social",
    description: "لینک‌های اینستاگرام، تلگرام، واتساپ و لینکدین فروشگاه",
    group: "system",
    requiredPermission: "settings.social.view",
    keywords: ["شبکه", "اجتماعی", "اینستاگرام", "تلگرام", "واتساپ", "لینکدین"],
  },
  {
    key: "settings.admins",
    label: "مدیران و دسترسی",
    href: "/admin/settings/admins",
    icon: "admins",
    description: "مدیریت حساب مدیران، نقش‌ها و ماتریس دسترسی پنل",
    group: "system",
    requiredPermission: "settings.admins.view",
    keywords: ["مدیران", "نقش", "دسترسی", "کاربران پنل", "مجوز"],
  },
  {
    key: "settings.seo",
    label: "بهینه‌سازی سایت",
    href: "/admin/settings/seo",
    icon: "seo",
    description: "عنوان‌های متا، توضیحات سئو، کلمات کلیدی و نقشه‌ی سایت",
    group: "system",
    requiredPermission: "settings.seo.view",
    keywords: ["سئو", "بهینه‌سازی", "seo", "متا", "گوگل", "نقشه سایت"],
  },
  {
    key: "settings.banners",
    label: "بنرها",
    href: "/admin/settings/banners",
    icon: "banners",
    description: "مدیریت بنرهای تبلیغاتی، فروش عمده و اسلایدرهای سایت",
    group: "content",
    requiredPermission: "settings.banners.view",
    keywords: ["بنر", "اسلایدر", "تبلیغات", "تصویر", "فروش عمده"],
  },
  {
    key: "settings.location",
    label: "نشانی و نقشه",
    href: "/admin/settings/location",
    icon: "location",
    description: "آدرس دفتر مرکزی، ساعت کاری و مختصات جغرافیایی روی نقشه",
    group: "system",
    requiredPermission: "settings.location.view",
    keywords: ["نشانی", "آدرس", "نقشه", "مختصات", "اراک", "ساعت کاری"],
  },
  {
    key: "settings.pages",
    label: "ویرایش متن صفحات",
    href: "/admin/settings/pages",
    icon: "pages",
    description: "ویرایش متون درباره ما، تماس با ما، سوالات متداول و قوانین",
    group: "content",
    requiredPermission: "settings.pages.view",
    keywords: ["متن", "صفحات", "درباره ما", "تماس با ما", "سوالات متداول", "قوانین"],
  },
];

/**
 * Primary sidebar menu in exact requested order.
 */
export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    key: "dashboard",
    label: "داشبورد",
    href: "/admin",
    icon: "dashboard",
    description: "خلاصه وضعیت و شاخص‌های کلیدی فروشگاه بر اساس نقش کاربر",
    exact: true,
    requiredPermission: "dashboard.view",
    keywords: ["داشبورد", "پیشخوان", "خانه", "آمار", "خلاصه"],
  },
  {
    key: "products",
    label: "محصولات",
    href: "/admin/products",
    icon: "products",
    description: "مدیریت برنج‌ها، زعفران، چای، قیمت‌گذاری و موجودی انبار",
    requiredPermission: "products.view",
    keywords: ["محصولات", "کالا", "برنج", "طارم", "هاشمی", "قیمت", "موجودی"],
  },
  {
    key: "reviews",
    label: "نظرات",
    href: "/admin/reviews",
    icon: "reviews",
    description: "تأیید، رد، حذف و پاسخ به نظرات خریداران محصولات",
    requiredPermission: "reviews.view",
    keywords: ["نظرات", "دیدگاه", "امتیاز", "تأیید نظر"],
  },
  {
    key: "categories",
    label: "دسته‌بندی‌ها",
    href: "/admin/categories",
    icon: "categories",
    description: "سازمان‌دهی گروه‌های محصول و ترتیب نمایش آن‌ها در فروشگاه",
    requiredPermission: "categories.view",
    keywords: ["دسته‌بندی", "گروه", "انواع برنج", "زعفران", "چای"],
  },
  {
    key: "orders",
    label: "سفارشات",
    href: "/admin/orders",
    icon: "orders",
    description: "بررسی سفارش‌های ثبت‌شده، جزئیات مرسوله و وضعیت ارسال",
    requiredPermission: "orders.view",
    keywords: ["سفارشات", "سفارش", "خرید", "مرسوله", "ارسال", "پرداخت"],
  },
  {
    key: "customers",
    label: "مشتریان",
    href: "/admin/customers",
    icon: "customers",
    description: "فهرست خریداران، سابقه سفارش‌ها و اطلاعات تماس مشتریان",
    requiredPermission: "customers.view",
    keywords: ["مشتریان", "کاربران", "خریدار", "مشتری", "پروفایل"],
  },
  {
    key: "blog",
    label: "وبلاگ",
    href: "/admin/blog",
    icon: "blog",
    description: "ایجاد، ویرایش، انتشار و دسته‌بندی مقالات آموزشی فروشگاه",
    requiredPermission: "blog.view",
    keywords: ["وبلاگ", "مقاله", "نوشته", "محتوا", "انتشار", "پیش‌نویس"],
  },
  {
    key: "discounts",
    label: "تخفیف‌ها",
    href: "/admin/discounts",
    icon: "discounts",
    description: "تعریف کدهای تخفیف، کمپین‌های مناسبتی و زمان‌بندی اعتبار",
    requiredPermission: "discounts.view",
    keywords: ["تخفیف", "کد تخفیف", "کوپن", "کمپین", "پیشنهاد ویژه"],
  },
  {
    key: "settings",
    label: "تنظیمات سایت",
    href: "/admin/settings",
    icon: "settings",
    description: "پیکربندی عمومی، پرداخت و ارسال، محتوا، سئو و مدیران",
    requiredPermission: "settings.view",
    keywords: ["تنظیمات", "پیکربندی", "سایت", "بنر", "سئو", "پرداخت"],
    children: ADMIN_SETTINGS_ITEMS,
  },
  {
    key: "reports",
    label: "گزارش‌ها",
    href: "/admin/reports",
    icon: "reports",
    description: "گزارش فروش، مشتریان برتر و تحلیل عملکرد ماهانه فروشگاه",
    requiredPermission: "reports.view",
    keywords: ["گزارش", "فروش", "آمار", "تحلیل", "نمودار", "درآمد"],
  },
  {
    key: "support",
    label: "پشتیبانی",
    href: "/admin/support",
    icon: "support",
    description: "مشاهده، پاسخگویی، پیگیری و بستن تیکت‌های پشتیبانی مشتریان",
    requiredPermission: "support.view",
    keywords: ["پشتیبانی", "تیکت", "پیام", "پاسخ", "سوال مشتری"],
  },
];

/**
 * Checks whether a role has a specific `<resource>.<action>` permission.
 */
export function canPerform(
  role: AdminRole | null | undefined,
  permission: PermissionKey,
): boolean {
  if (!role) return false;
  const lastDot = permission.lastIndexOf(".");
  if (lastDot <= 0) return false;

  const resource = permission.slice(0, lastDot) as AdminResource;
  const action = permission.slice(lastDot + 1) as PermissionAction;
  const allowedActions = ROLE_PERMISSIONS[role]?.[resource];
  if (!allowedActions) return false;
  return allowedActions.includes(action);
}

/**
 * Returns the list of allowed actions for a role on a resource.
 */
export function getAllowedActions(
  role: AdminRole | null | undefined,
  resource: AdminResource,
): PermissionAction[] {
  if (!role) return [];
  return [...(ROLE_PERMISSIONS[role]?.[resource] ?? [])];
}

/**
 * Returns the dashboard view mode for a given role.
 */
export function getDashboardMode(role: AdminRole | null | undefined): AdminDashboardMode {
  if (!role) return "support";
  return ROLE_DASHBOARD_MODE[role];
}

/**
 * Normalizes trailing slashes so `/admin/products/` matches `/admin/products`.
 */
function normalizePath(pathname: string): string {
  const clean = pathname.split("?")[0]?.split("#")[0] || "/admin";
  if (clean.length > 1 && clean.endsWith("/")) {
    return clean.slice(0, -1);
  }
  return clean;
}

/**
 * Maps any `/admin/*` path to the permission required to view it.
 * Returns null only for `/admin/login` (public within admin).
 */
export function getRequiredPermissionForPath(pathname: string): PermissionKey | null {
  const normalized = normalizePath(pathname);

  if (normalized === "/admin/login") return null;
  if (normalized === "/admin") return "dashboard.view";

  // Match settings sub-routes first (most specific prefix).
  for (const item of ADMIN_SETTINGS_ITEMS) {
    if (normalized === `${item.href}/new`) {
      return `${item.key}.create` as PermissionKey;
    }
    if (normalized.startsWith(`${item.href}/`) && normalized.endsWith("/edit")) {
      return `${item.key}.edit` as PermissionKey;
    }
    if (normalized === item.href || normalized.startsWith(`${item.href}/`)) {
      return item.requiredPermission;
    }
  }

  // Match primary admin routes, checking /new and /*/edit action-level permissions first.
  const sorted = [...ADMIN_NAV_ITEMS]
    .filter((item) => !item.exact)
    .sort((a, b) => b.href.length - a.href.length);

  for (const item of sorted) {
    if (normalized === `${item.href}/new`) {
      return `${item.key}.create` as PermissionKey;
    }
    if (
      normalized.startsWith(`${item.href}/`) &&
      normalized.endsWith("/edit")
    ) {
      return `${item.key}.edit` as PermissionKey;
    }
    if (normalized === item.href || normalized.startsWith(`${item.href}/`)) {
      return item.requiredPermission;
    }
  }

  // Unknown sub-routes under /admin fall back to super-admin-only permission check.
  return "settings.admins.view";
}

/**
 * Checks whether a role may visit a given pathname.
 */
export function canAccessPath(
  role: AdminRole | null | undefined,
  pathname: string,
): boolean {
  if (!role) return false;
  const required = getRequiredPermissionForPath(pathname);
  if (required === null) return true;

  const normalized = normalizePath(pathname);
  // `/admin/settings` itself is accessible if the role has at least one allowed settings sub-item.
  if (normalized === "/admin/settings") {
    return getAllowedSettingsItems(role).length > 0;
  }

  return canPerform(role, required);
}

/**
 * Returns the settings sub-items visible to a role.
 */
export function getAllowedSettingsItems(
  role: AdminRole | null | undefined,
): AdminSettingsNavItem[] {
  if (!role) return [];
  return ADMIN_SETTINGS_ITEMS.filter((item) => canPerform(role, item.requiredPermission));
}

/**
 * Returns the sidebar navigation tree filtered strictly by the role's permissions.
 */
export function getAllowedNavItems(
  role: AdminRole | null | undefined,
): AdminNavItem[] {
  if (!role) return [];

  return ADMIN_NAV_ITEMS.reduce<AdminNavItem[]>((items, entry) => {
    if (entry.children) {
      const allowedChildren = entry.children.filter((child) =>
        canPerform(role, child.requiredPermission),
      );
      if (allowedChildren.length > 0) {
        items.push({ ...entry, children: allowedChildren });
      }
      return items;
    }

    if (canPerform(role, entry.requiredPermission)) {
      items.push(entry);
    }
    return items;
  }, []);
}

/**
 * Returns the first route a role is allowed to enter after signing in.
 */
export function getFirstAllowedRoute(role: AdminRole): string {
  if (role === "pos_manager") return "/in-store";
  const allowed = getAllowedNavItems(role);
  if (allowed.length === 0) return "/admin/login";
  return allowed[0].href;
}

export interface SearchableAdminSection {
  id: string;
  label: string;
  parentLabel?: string;
  description: string;
  href: string;
  icon: AdminNavItem["icon"];
  keywords: string[];
}

/**
 * Returns flat searchable entries for the top-bar global search,
 * containing ONLY sections and sub-sections permitted for the role.
 */
export function getSearchableSections(
  role: AdminRole | null | undefined,
): SearchableAdminSection[] {
  const navItems = getAllowedNavItems(role);
  const results: SearchableAdminSection[] = [];

  for (const item of navItems) {
    results.push({
      id: item.key,
      label: item.label,
      description: item.description,
      href: item.href,
      icon: item.icon,
      keywords: item.keywords,
    });

    if (item.children) {
      for (const child of item.children) {
        results.push({
          id: child.key,
          label: child.label,
          parentLabel: item.label,
          description: child.description,
          href: child.href,
          icon: child.icon,
          keywords: child.keywords,
        });
      }
    }
  }

  return results;
}

/**
 * Looks up a nav item or settings sub-item metadata by resource key.
 */
export function getResourceMeta(key: AdminResource): {
  label: string;
  href: string;
  description: string;
  parent?: { label: string; href: string };
} | null {
  const navMatch = ADMIN_NAV_ITEMS.find((item) => item.key === key);
  if (navMatch) {
    return {
      label: navMatch.label,
      href: navMatch.href,
      description: navMatch.description,
    };
  }

  const settingsMatch = ADMIN_SETTINGS_ITEMS.find((item) => item.key === key);
  if (settingsMatch) {
    return {
      label: settingsMatch.label,
      href: settingsMatch.href,
      description: settingsMatch.description,
      parent: { label: "تنظیمات سایت", href: "/admin/settings" },
    };
  }

  return null;
}

/**
 * Returns Persian breadcrumb items for any `/admin/*` path.
 */
export function getBreadcrumbForAdminPath(
  pathname: string,
): { label: string; href?: string }[] {
  const normalized = normalizePath(pathname);

  if (normalized === "/admin") {
    return [{ label: "پنل مدیریت" }, { label: "داشبورد" }];
  }

  const settingsMatch = ADMIN_SETTINGS_ITEMS.find(
    (item) => normalized === item.href || normalized.startsWith(`${item.href}/`),
  );
  if (settingsMatch) {
    return [
      { label: "داشبورد", href: "/admin" },
      { label: "تنظیمات سایت", href: "/admin/settings" },
      { label: settingsMatch.label },
    ];
  }

  const navMatch = ADMIN_NAV_ITEMS.find(
    (item) => !item.exact && (normalized === item.href || normalized.startsWith(`${item.href}/`)),
  );
  if (navMatch) {
    return [{ label: "داشبورد", href: "/admin" }, { label: navMatch.label }];
  }

  return [{ label: "داشبورد", href: "/admin" }, { label: "صفحه" }];
}
