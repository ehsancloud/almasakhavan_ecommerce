"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  BellIcon,
  ChevronLeftIcon,
  GridIcon,
  HeadsetIcon,
  HeartIcon,
  LockIcon,
  LogOutIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  StoreIcon,
  UserIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/icons";
import { useSiteContact } from "@/lib/site-contact";
import { useAdminAuth } from "@/lib/admin/auth";
import { adminPanelHrefForUser, useAuth } from "@/lib/auth";
import {
  adminPanelHrefForRoleKey,
  adminPanelLabelForRoleKey,
  useAccountIdentity,
} from "@/lib/admin-account";
import { cn } from "@/lib/cn";
import { useFavorites } from "@/lib/favorites";
import { toPersianDigits } from "@/lib/format";

interface NavEntry {
  label: string;
  href: string;
  icon: ReactNode;
  exact?: boolean;
}

const NAV_ENTRIES: NavEntry[] = [
  { label: "پیشخوان", href: "/account", icon: <GridIcon className="h-4 w-4" />, exact: true },
  { label: "سفارش‌های من", href: "/account/orders", icon: <ReceiptIcon className="h-4 w-4" /> },
  { label: "کیف پول", href: "/account/wallet", icon: <WalletIcon className="h-4 w-4" /> },
  { label: "علاقه‌مندی‌ها", href: "/account/favorites", icon: <HeartIcon className="h-4 w-4" /> },
  { label: "پشتیبانی", href: "/account/support", icon: <HeadsetIcon className="h-4 w-4" /> },
  { label: "اطلاعات حساب", href: "/account/profile", icon: <UserIcon className="h-4 w-4" /> },
];

/**
 * Admin account navigation (formal). Admins never shop, so there is no
 * customer/admin view switcher and no orders/wallet/favorites entries —
 * only identity, security, sessions, notifications and access, followed
 * by the panel entry and logout.
 */
const ADMIN_NAV_ENTRIES: NavEntry[] = [
  { label: "اطلاعات حساب کاربری", href: "/account/profile", icon: <UserIcon className="h-4 w-4" /> },
  { label: "امنیت حساب", href: "/account/security", icon: <ShieldCheckIcon className="h-4 w-4" /> },
  { label: "نشست‌های فعال", href: "/account/sessions", icon: <LockIcon className="h-4 w-4" /> },
  { label: "اعلان‌ها", href: "/account/notifications", icon: <BellIcon className="h-4 w-4" /> },
  { label: "دسترسی‌ها و فعالیت", href: "/account/access", icon: <UsersIcon className="h-4 w-4" /> },
];

/** Human label of the section the current account path belongs to. */
export function getAccountSectionLabel(
  pathname: string | null,
  isAdmin = false,
): string {
  if (!pathname) return isAdmin ? "حساب کاربری مدیریت" : "حساب کاربری";

  const entries = isAdmin ? ADMIN_NAV_ENTRIES : NAV_ENTRIES;
  const match = [...entries]
    .sort((a, b) => b.href.length - a.href.length)
    .find((entry) =>
      entry.exact ? pathname === entry.href : pathname.startsWith(entry.href),
    );

  if (!match) {
    // Admin-only sections reached without the admin flag (and vice versa)
    // still deserve their real label in breadcrumbs/mobile bar.
    const other = (isAdmin ? NAV_ENTRIES : ADMIN_NAV_ENTRIES).find((entry) =>
      entry.exact ? pathname === entry.href : pathname.startsWith(entry.href),
    );
    if (other) return other.label;
    return isAdmin ? "حساب کاربری مدیریت" : "حساب کاربری";
  }
  // Order detail pages live under /account/orders.
  if (match.href === "/account/orders" && pathname !== "/account/orders") {
    return "جزئیات سفارش";
  }
  return match.label;
}

export interface AccountNavProps {
  onLogout: () => void;
  isLoggingOut?: boolean;
  className?: string;
  /** Called after a nav link is activated (used to close the mobile drawer). */
  onNavigate?: () => void;
}

/** Sidebar navigation shared by the desktop card and the mobile drawer. */
export function AccountNav({
  onLogout,
  isLoggingOut = false,
  className,
  onNavigate,
}: AccountNavProps) {
  const pathname = usePathname();
  const { count: favoritesCount } = useFavorites();
  const { user: adminUser } = useAdminAuth();
  const { user } = useAuth();
  const identity = useAccountIdentity();
  const isAdmin = identity.isAdmin;
  const entries = isAdmin ? ADMIN_NAV_ENTRIES : NAV_ENTRIES;

  // Admin account: formal panel entry. Customer account: unchanged panel
  // link when a separate panel session / admin identity exists.
  const panelHref = isAdmin
    ? adminPanelHrefForRoleKey(identity.roleKey)
    : adminUser
      ? adminUser.role === "pos_manager"
        ? "/in-store"
        : "/admin"
      : adminPanelHrefForUser(user);
  const panelLabel = isAdmin
    ? adminPanelLabelForRoleKey(identity.roleKey)
    : "پنل مدیریت";
  const PanelIcon =
    isAdmin && identity.roleKey === "POS_MANAGER" ? StoreIcon : GridIcon;

  return (
    <nav
      aria-label={isAdmin ? "منوی حساب کاربری مدیریت" : "منوی حساب کاربری"}
      className={cn("flex flex-col gap-1", className)}
    >
      {entries.map((entry) => {
        const active = entry.exact
          ? pathname === entry.href
          : pathname?.startsWith(entry.href);

        return (
          <Link
            key={entry.href}
            href={entry.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-xs font-bold transition-colors",
              active
                ? "bg-brand-primary text-white"
                : "text-text-primary hover:bg-surface-light hover:text-brand-dark",
            )}
          >
            <span className="flex items-center gap-2">
              {entry.icon}
              {entry.label}
              {!isAdmin && entry.href === "/account/favorites" && favoritesCount > 0 && (
                <span
                  aria-label={`${toPersianDigits(favoritesCount)} محصول در علاقه‌مندی‌ها`}
                  className={cn(
                    "flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums",
                    active
                      ? "bg-white text-brand-dark"
                      : "bg-rose-soft text-rose-text",
                  )}
                >
                  {toPersianDigits(favoritesCount)}
                </span>
              )}
            </span>
            <ChevronLeftIcon className={cn("h-3.5 w-3.5", active ? "opacity-90" : "opacity-45")} />
          </Link>
        );
      })}

      {panelHref && (
        <Link
          href={panelHref}
          onClick={onNavigate}
          className="flex min-h-11 items-center gap-2 rounded-2xl bg-surface-light px-3 py-2.5 text-xs font-bold text-brand-dark transition-colors hover:bg-brand-light"
        >
          <PanelIcon className="h-4 w-4" />
          {panelLabel}
        </Link>
      )}

      <button
        type="button"
        onClick={onLogout}
        disabled={isLoggingOut}
        className="mt-1 flex min-h-11 items-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-bold text-rose-text transition-colors hover:bg-rose-soft disabled:opacity-60"
      >
        <LogOutIcon className="h-4 w-4" />
        {isLoggingOut
          ? "در حال خروج…"
          : isAdmin
            ? "خروج از حساب کاربری"
            : "خروج از حساب"}
      </button>
    </nav>
  );
}

/** Support CTA shown under the profile card on desktop (customer account only). */
export function AccountSupportCard() {
  const siteContact = useSiteContact();
  return (
    <div className="flex flex-col gap-2.5 rounded-[22px] bg-[#EEF4E5] p-4 text-xs">
      <p className="font-bold text-brand-dark">سوالی دارید؟ با ما در تماس باشید.</p>
      <p className="text-[11px] leading-6 text-text-muted">
        تیم پشتیبانی الماس اخوان همه روزه از ۹ صبح تا ۹ شب پاسخگوی شماست.
      </p>
      {!siteContact.phoneIsPlaceholder && (
        <a
          href={siteContact.phoneHref}
          dir="ltr"
          className="mt-1 inline-flex h-9 items-center justify-center rounded-full bg-brand-primary text-xs font-bold tabular-nums text-white transition-colors hover:bg-brand-dark"
        >
          {siteContact.phoneDisplay}
        </a>
      )}
    </div>
  );
}
