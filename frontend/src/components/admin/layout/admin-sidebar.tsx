"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeftIcon,
  ChevronDownIcon,
  CloseIcon,
  LogOutIcon,
  StoreIcon,
} from "@/components/icons";
import { AdminIcon } from "@/components/admin/ui/admin-icon";
import { getAllowedNavItems } from "@/lib/admin/permissions";
import { canAccessInStorePath } from "@/lib/in-store/permissions";
import type { AdminNavItem, AdminRole } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { LOGO_SRC } from "@/config/brand";

export interface AdminSidebarProps {
  role: AdminRole;
  onLogout: () => void;
  onNavigate?: () => void;
  showCloseButton?: boolean;
  onClose?: () => void;
  className?: string;
}

function isNavItemActive(item: AdminNavItem, pathname: string): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/**
 * Right-hand admin navigation sidebar (RTL start edge) shared by desktop rail and mobile drawer.
 * Displays strictly the sections and settings sub-items allowed for `role`.
 */
export function AdminSidebar({
  role,
  onLogout,
  onNavigate,
  showCloseButton = false,
  onClose,
  className,
}: AdminSidebarProps) {
  const pathname = usePathname() || "/admin";
  const navItems = getAllowedNavItems(role);
  const inSettings = pathname === "/admin/settings" || pathname.startsWith("/admin/settings/");
  const [settingsExpanded, setSettingsExpanded] = useState(inSettings);

  // Auto-expand settings submenu when navigating into a settings page (adjust during render).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (pathname.startsWith("/admin/settings")) {
      setSettingsExpanded(true);
    }
  }

  return (
    <div
      className={cn(
        "relative flex h-full w-full flex-col bg-gradient-to-b from-brand-surface-from via-brand-dark to-brand-deep text-white",
        className,
      )}
    >
      {/* Subtle brand-light radial accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_at_top,rgba(215,240,186,0.16),transparent_68%)]"
      />

      {/* Brand box */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-4 pt-5 pb-4">
        <Link
          href="/admin"
          onClick={onNavigate}
          className="flex min-w-0 flex-1 flex-col gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-light rounded-2xl"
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
            پنل مدیریت سایت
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
        aria-label="منوی اصلی پنل مدیریت"
        className="panel-scroll relative z-10 min-h-0 flex-1 overflow-y-auto px-3 pb-4"
      >
        <ul className="flex flex-col gap-1">
          {navItems.map((item) => {
            const active = isNavItemActive(item, pathname);
            const hasChildren = Boolean(item.children && item.children.length > 0);

            if (hasChildren && item.children) {
              return (
                <li key={item.key} className="flex flex-col gap-1">
                  <div
                    className={cn(
                      "flex min-h-11 items-center gap-1 rounded-2xl transition-colors",
                      active
                        ? "bg-white/15 text-white"
                        : "text-white/80 hover:bg-white/10 hover:text-white",
                    )}
                  >
                    <Link
                      href={item.href}
                      onClick={() => {
                        setSettingsExpanded(true);
                        onNavigate?.();
                      }}
                      aria-current={pathname === item.href ? "page" : undefined}
                      className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2.5 text-[13px] font-bold"
                    >
                      <AdminIcon
                        name={item.icon}
                        className={cn("h-4.5 w-4.5 shrink-0", active ? "text-brand-light" : "text-white/75")}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => setSettingsExpanded((prev) => !prev)}
                      aria-expanded={settingsExpanded}
                      aria-label={settingsExpanded ? "بستن زیرمنوی تنظیمات" : "باز کردن زیرمنوی تنظیمات"}
                      className="me-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white/75 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <ChevronDownIcon
                        className={cn(
                          "h-4 w-4 transition-transform duration-200",
                          settingsExpanded && "rotate-180",
                        )}
                      />
                    </button>
                  </div>

                  {settingsExpanded && (
                    <ul
                      aria-label="زیرمنوی تنظیمات سایت"
                      className="ms-4 flex flex-col gap-0.5 border-s border-white/15 ps-2.5 pb-1"
                    >
                      {item.children.map((child) => {
                        const childActive =
                          pathname === child.href || pathname.startsWith(`${child.href}/`);
                        return (
                          <li key={child.key}>
                            <Link
                              href={child.href}
                              onClick={onNavigate}
                              aria-current={childActive ? "page" : undefined}
                              className={cn(
                                "flex min-h-9 items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold transition-colors",
                                childActive
                                  ? "bg-brand-light text-brand-dark shadow-sm"
                                  : "text-white/75 hover:bg-white/10 hover:text-white",
                              )}
                            >
                              <AdminIcon name={child.icon} className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{child.label}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            }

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
                  <AdminIcon
                    name={item.icon}
                    className={cn(
                      "h-4.5 w-4.5 shrink-0",
                      active ? "text-brand-dark" : "text-white/75",
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="ms-auto h-1.5 w-1.5 rounded-full bg-brand-primary"
                    />
                  )}
                </Link>
              </li>
            );
          })}

          {/* Cross-link to the in-store (POS) panel, gated by its own RBAC */}
          {canAccessInStorePath(role, "/in-store") && (
            <li className="mt-2 border-t border-white/12 pt-2">
              <Link
                href="/in-store"
                onClick={onNavigate}
                className="flex min-h-11 items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[13px] font-bold text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <StoreIcon className="h-4.5 w-4.5 shrink-0 text-white/75" />
                <span className="min-w-0 leading-snug" title="فروشگاه حضوری (پنل حضوری)">پنل فروش حضوری</span>
                <ArrowLeftIcon className="ms-auto h-3.5 w-3.5 shrink-0 opacity-70" />
              </Link>
            </li>
          )}
        </ul>
      </nav>

      {/* Bottom visual storefront card + logout */}
      <div className="relative z-10 flex flex-col gap-2.5 border-t border-white/12 p-3.5">
        <div className="relative overflow-hidden rounded-2xl border border-white/15">
          <Image
            src="/77.jpeg"
            alt="فروشگاه برنج الماس اخوان"
            fill
            sizes="244px"
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-brand-deep/95 via-brand-dark/75 to-brand-dark/45"
          />
          <div className="relative z-10 flex flex-col gap-2 p-3.5">
            <p className="text-xs font-bold leading-5 text-white">
              نمای زنده فروشگاه
            </p>
            <p className="text-[11px] leading-4 text-white/80">
              تغییرات را مستقیماً در سایت ببینید.
            </p>
            <Link
              href="/"
              onClick={onNavigate}
              className="mt-1 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-white px-3 text-xs font-bold text-brand-dark transition-colors hover:bg-brand-light"
            >
              مشاهده فروشگاه
              <ArrowLeftIcon className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-10 w-full items-center justify-between gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-rose-text hover:text-white cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <LogOutIcon className="h-4 w-4" />
            خروج از پنل
          </span>
          <ArrowLeftIcon className="h-3.5 w-3.5 opacity-80" />
        </button>
      </div>
    </div>
  );
}
