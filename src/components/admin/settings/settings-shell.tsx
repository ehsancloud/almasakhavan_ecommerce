"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ChevronLeftIcon } from "@/components/icons";
import { AdminIcon } from "@/components/admin/ui/admin-icon";
import { useAdminAuth } from "@/lib/admin/auth";
import { getAllowedSettingsItems } from "@/lib/admin/permissions";
import { cn } from "@/lib/cn";

/**
 * Shared settings layout chrome:
 * Displays an internal side menu card with ONLY the sub-sections allowed for the current role,
 * and renders the active sub-section content beside it.
 */
export function AdminSettingsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/admin/settings";
  const { user } = useAdminAuth();
  const allowedItems = user ? getAllowedSettingsItems(user.role) : [];

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[260px_minmax(0,1fr)] xl:gap-6">
      {/* Internal settings navigation card */}
      <aside className="xl:sticky xl:top-[88px]">
        <div className="rounded-[24px] border border-border-subtle bg-surface-card p-3 shadow-card sm:p-3.5">
          <p className="px-3 pt-1.5 pb-2.5 text-xs font-bold text-text-muted">
            بخش‌های تنظیمات
          </p>
          <nav
            aria-label="منوی داخلی تنظیمات سایت"
            className="flex gap-1.5 overflow-x-auto pb-1 xl:flex-col xl:gap-1 xl:overflow-visible xl:pb-0"
          >
            {allowedItems.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex shrink-0 items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-xs font-bold transition-colors xl:w-full",
                    active
                      ? "bg-brand-primary text-white shadow-sm"
                      : "text-text-primary hover:bg-surface-light hover:text-brand-dark",
                  )}
                >
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <AdminIcon
                      name={item.icon}
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-white" : "text-brand-primary",
                      )}
                    />
                    {item.label}
                  </span>
                  <ChevronLeftIcon
                    className={cn(
                      "hidden h-3.5 w-3.5 shrink-0 xl:block",
                      active ? "opacity-90" : "opacity-40",
                    )}
                  />
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Active settings sub-section content */}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
