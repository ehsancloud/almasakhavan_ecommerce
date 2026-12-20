export type AdminRole = "super_admin" | "writer" | "support" | "pos_manager";

export type AdminDashboardMode = "full" | "content" | "support";

export type PermissionAction =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "publish"
  | "changeStatus"
  | "reply";

export type AdminSettingsResource =
  | "settings.general"
  | "settings.paymentShipping"
  | "settings.sms"
  | "settings.social"
  | "settings.admins"
  | "settings.seo"
  | "settings.location"
  | "settings.banners"
  | "settings.home"
  | "settings.pages";

export type AdminResource =
  | "dashboard"
  | "products"
  | "reviews"
  | "categories"
  | "orders"
  | "customers"
  | "blog"
  | "discounts"
  | "settings"
  | AdminSettingsResource
  | "reports"
  | "support";

export type PermissionKey = `${AdminResource}.${PermissionAction}`;

export type AdminIconKey =
  | "dashboard"
  | "products"
  | "reviews"
  | "categories"
  | "orders"
  | "customers"
  | "blog"
  | "discounts"
  | "settings"
  | "reports"
  | "support"
  | "general"
  | "paymentShipping"
  | "sms"
  | "social"
  | "admins"
  | "seo"
  | "location"
  | "banners"
  | "home"
  | "pages";

export interface AdminUser {
  id: string;
  username: string;
  displayName: string;
  role: AdminRole;
  email: string;
  mobile: string;
  lastLoginAt: string;
}

export interface AdminSession {
  userId: string;
  role: AdminRole;
  username: string;
  displayName: string;
  email: string;
  mobile: string;
  rememberMe: boolean;
  startedAt: number;
  lastActiveAt?: number;
}

export interface AdminNavItem {
  key: AdminResource;
  label: string;
  href: string;
  icon: AdminIconKey;
  description: string;
  exact?: boolean;
  requiredPermission: PermissionKey;
  keywords: string[];
  children?: AdminSettingsNavItem[];
}

export type AdminSettingsGroup = "system" | "content";

export interface AdminSettingsNavItem {
  key: AdminSettingsResource;
  label: string;
  href: string;
  icon: AdminIconKey;
  description: string;
  group: AdminSettingsGroup;
  requiredPermission: PermissionKey;
  keywords: string[];
}

export interface AdminNotification {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  read: boolean;
  href: string;
  requiredPermission: PermissionKey;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
