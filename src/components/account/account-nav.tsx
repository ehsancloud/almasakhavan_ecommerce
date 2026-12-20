"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  BoxIcon,
  ChevronLeftIcon,
  GridIcon,
  HeadsetIcon,
  LogOutIcon,
  ReceiptIcon,
  UserIcon,
  WalletIcon,
} from "@/components/icons";
import { useSiteContact } from "@/lib/site-contact";
import { useAdminAuth } from "@/lib/admin/auth";
import { adminPanelHrefForUser, useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";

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
  { label: "پیگیری سفارش", href: "/track", icon: <BoxIcon className="h-4 w-4" /> },
  { label: "پشتیبانی", href: "/account/support", icon: <HeadsetIcon className="h-4 w-4" /> },
  { label: "اطلاعات حساب", href: "/account/profile", icon: <UserIcon className="h-4 w-4" /> },
];

/** Human label of the section the current account path belongs to. */
export function getAccountSectionLabel(pathname: string | null): string {
  if (!pathname) return "حساب کاربری";

  const match = [...NAV_ENTRIES]
    .sort((a, b) => b.href.length - a.href.length)
    .find((entry) =>
      entry.exact ? pathname === entry.href : pathname.startsWith(entry.href),
    );

  if (!match) return "حساب کاربری";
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
  const { user: adminUser } = useAdminAuth();
  const { user } = useAuth();
  const adminPanelHref = adminUser
    ? adminUser.role === "pos_manager"
      ? "/in-store"
      : "/admin"
    : adminPanelHrefForUser(user);

  return (
    <nav aria-label="منوی حساب کاربری" className={cn("flex flex-col gap-1", className)}>
      {NAV_ENTRIES.map((entry) => {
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
            </span>
            <ChevronLeftIcon className={cn("h-3.5 w-3.5", active ? "opacity-90" : "opacity-45")} />
          </Link>
        );
      })}

      {adminPanelHref && (
        <Link
          href={adminPanelHref}
          className="flex min-h-11 items-center gap-2 rounded-2xl bg-surface-light px-3 py-2.5 text-xs font-bold text-brand-dark transition-colors hover:bg-brand-light"
        >
          <GridIcon className="h-4 w-4" />
          پنل مدیریت
        </Link>
      )}

      {adminPanelHref && (
        <Link
          href={adminPanelHref}
          onClick={onNavigate}
          className="flex min-h-11 items-center gap-2 rounded-2xl bg-surface-light px-3 py-2.5 text-xs font-bold text-brand-dark transition-colors hover:bg-brand-light"
        >
          <GridIcon className="h-4 w-4" />
          پنل مدیریت
        </Link>
      )}

      <button
        type="button"
        onClick={onLogout}
        disabled={isLoggingOut}
        className="mt-1 flex min-h-11 items-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-bold text-rose-text transition-colors hover:bg-rose-soft disabled:opacity-60"
      >
        <LogOutIcon className="h-4 w-4" />
        {isLoggingOut ? "در حال خروج…" : "خروج از حساب"}
      </button>
    </nav>
  );
}

/** Support CTA shown under the profile card on desktop. */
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
