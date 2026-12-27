"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftIcon,
  BarChartIcon,
  BoxIcon,
  CloseIcon,
  CreditCardIcon,
  GridIcon,
  HandshakeIcon,
  LogOutIcon,
  SettingsIcon,
  StoreIcon,
  TruckIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/icons";
import { formatAdminNumber } from "@/lib/in-store/format";
import {
  getAllowedInStoreNavItems,
  type InStoreResource,
} from "@/lib/in-store/permissions";
import {
  countNewWholesaleRequests,
  useWholesaleRequests,
} from "@/lib/wholesale/store";
import type { AdminRole } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { LOGO_SRC } from "@/config/brand";

function renderInStoreIcon(key: InStoreResource, className: string) {
  switch (key) {
    case "dashboard":
      return <GridIcon className={className} />;
    case "sales":
      return <StoreIcon className={className} />;
    case "purchases":
      return <TruckIcon className={className} />;
    case "inventory":
      return <BoxIcon className={className} />;
    case "checks":
      return <CreditCardIcon className={className} />;
    case "payments":
      return <WalletIcon className={className} />;
    case "customers":
      return <UsersIcon className={className} />;
    case "wholesale":
      return <HandshakeIcon className={className} />;
    case "reports":
      return <BarChartIcon className={className} />;
    case "settings":
      return <SettingsIcon className={className} />;
  }
}

export interface InStoreSidebarProps {
  role: AdminRole;
  onLogout: () => void;
  onNavigate?: () => void;
  showCloseButton?: boolean;
  onClose?: () => void;
  className?: string;
}

/**
 * Right-hand sidebar for the in-store management panel (`/in-store`).
 * Intentionally contains only the brand box, 8 menu links, and logout action.
 */
export function InStoreSidebar({
  role,
  onLogout,
  onNavigate,
  showCloseButton = false,
  onClose,
  className,
}: InStoreSidebarProps) {
  const pathname = usePathname() || "/in-store";
  const navItems = getAllowedInStoreNavItems(role);
  const { requests: wholesaleRequests } = useWholesaleRequests();
  const newWholesaleCount = countNewWholesaleRequests(wholesaleRequests);

  return (
    <div
      className={cn(
        "relative flex h-full w-full flex-col bg-gradient-to-b from-brand-surface-from via-brand-dark to-brand-deep text-white",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_top,rgba(215,240,186,0.16),transparent_68%)]"
      />

      {/* Brand box */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-4 pt-5 pb-5">
        <Link
          href="/in-store"
          onClick={onNavigate}
          className="flex min-w-0 flex-1 flex-col gap-2.5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-light"
        >
          <span className="flex w-fit items-center justify-center rounded-2xl bg-white px-3.5 py-2.5 shadow-card">
            <Image
              src={LOGO_SRC}
              alt="الماس اخوان"
              width={136}
              height={34}
              className="h-7 w-auto object-contain"
              preload
            />
          </span>
          <span className="flex items-center gap-1.5 text-xs font-bold text-brand-light">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-light" aria-hidden="true" />
            پنل مدیریت حضوری
          </span>
        </Link>

        {showCloseButton && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن منو"
            className="flex h-10 w-10 shrink-0 self-start items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation menu */}
      <nav
        aria-label="منوی پنل مدیریت حضوری"
        className="panel-scroll relative z-10 min-h-0 flex-1 overflow-y-auto px-3 pb-4"
      >
        <ul className="flex flex-col gap-1">
          {navItems.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13px] font-bold transition-colors",
                    active
                      ? "bg-brand-light text-brand-dark shadow-sm"
                      : "text-white/80 hover:bg-white/10 hover:text-white",
                  )}
                >
                  {renderInStoreIcon(
                    item.key,
                    cn(
                      "h-4.5 w-4.5 shrink-0",
                      active ? "text-brand-dark" : "text-white/75",
                    ),
                  )}
                  <span className="truncate">{item.label}</span>
                  {item.key === "wholesale" && newWholesaleCount > 0 && (
                    <span className="ms-auto rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-bold tabular-nums text-warning-text">
                      {formatAdminNumber(newWholesaleCount)}
                    </span>
                  )}
                  {active && !(item.key === "wholesale" && newWholesaleCount > 0) && (
                    <span
                      aria-hidden="true"
                      className="ms-auto h-1.5 w-1.5 rounded-full bg-brand-primary"
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Cross-link back to the main admin dashboard */}
      <div className="relative z-10 border-t border-white/12 p-3.5 pb-0">
        <Link
          href="/admin"
          onClick={onNavigate}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-brand-light px-3.5 py-2.5 text-xs font-bold text-brand-dark transition-colors hover:bg-white"
        >
          <GridIcon className="h-4 w-4" />
          پنل مدیریت اصلی
          <ArrowLeftIcon className="h-3.5 w-3.5 opacity-70" />
        </Link>
      </div>

      {/* Bottom logout button */}
      <div className="relative z-10 p-3.5">
        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-rose-text hover:text-white cursor-pointer"
        >
          <LogOutIcon className="h-4 w-4" />
          خروج از پنل
        </button>
      </div>
    </div>
  );
}
