"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  BellIcon,
  CloseIcon,
  ExternalLinkIcon,
  MenuIcon,
  SearchIcon,
} from "@/components/icons";
import { AdminIcon } from "@/components/admin/ui/admin-icon";
import { useToast } from "@/components/admin/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { switchAdminRoleDev } from "@/lib/admin/auth";
import { formatJalaliDateTime } from "@/lib/admin/format";
import { MOCK_ADMIN_NOTIFICATIONS } from "@/lib/admin/notifications";
import {
  canPerform,
  getSearchableSections,
  ROLE_LABELS,
} from "@/lib/admin/permissions";
import type { AdminRole, AdminUser } from "@/lib/admin/types";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";

const IS_DEV = process.env.NODE_ENV === "development";

const DEV_ROLE_OPTIONS: AdminRole[] = ["super_admin", "writer", "support"];

export interface AdminTopbarProps {
  user: AdminUser;
  onOpenMenu: () => void;
}

/**
 * Sticky admin top bar featuring:
 * - Global role-filtered section search ("جستجو در پنل ...")
 * - "مشاهده سایت" action
 * - "اطلاعات نمونه" badge (mock mode only; hidden against the live API)
 * - Role-filtered notifications popover with unread indicator dot
 * - Dynamic current user name & role
 * - Dev-only role switcher for rapid Stage 1 RBAC testing
 */
export function AdminTopbar({ user, onOpenMenu }: AdminTopbarProps) {
  const router = useRouter();
  const toast = useToast();
  const listboxId = useId();
  const searchRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [notifOpen, setNotifOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);

  const searchableSections = useMemo(
    () => getSearchableSections(user.role),
    [user.role],
  );

  const searchResults = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return searchableSections.slice(0, 6);
    return searchableSections.filter((section) => {
      const hay = [
        section.label,
        section.parentLabel ?? "",
        section.description,
        ...section.keywords,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(trimmed);
    });
  }, [query, searchableSections]);

  const roleNotifications = useMemo(
    () =>
      // Live mode has no notifications endpoint yet — never show mock ones.
      IS_LIVE_API
        ? []
        : MOCK_ADMIN_NOTIFICATIONS.filter((item) =>
            canPerform(user.role, item.requiredPermission),
          ),
    [user.role],
  );

  const unreadCount = roleNotifications.filter(
    (item) => !item.read && !readIds.includes(item.id),
  ).length;

  useEffect(() => {
    if (!searchOpen && !notifOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (searchOpen && !searchRef.current?.contains(target)) {
        setSearchOpen(false);
      }
      if (notifOpen && !notifRef.current?.contains(target)) {
        setNotifOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [searchOpen, notifOpen]);

  const navigateToSection = (href: string) => {
    setSearchOpen(false);
    setQuery("");
    setHighlighted(-1);
    router.push(href);
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!searchOpen) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSearchOpen(true);
      }
      return;
    }

    if (searchResults.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlighted((prev) => (prev + 1) % searchResults.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlighted((prev) => (prev <= 0 ? searchResults.length - 1 : prev - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target =
        highlighted >= 0 ? searchResults[highlighted] : searchResults[0];
      if (target) navigateToSection(target.href);
    }
  };

  const handleRoleSwitch = (nextRole: AdminRole) => {
    if (nextRole === user.role) return;
    const switched = switchAdminRoleDev(nextRole);
    if (switched) {
      toast.info(
        `نقش دمو به «${ROLE_LABELS[nextRole]}» تغییر کرد`,
        `کاربر فعال: ${switched.displayName}`,
      );
    }
  };

  const markAllRead = () => {
    setReadIds(roleNotifications.map((item) => item.id));
  };

  const userInitial = user.displayName.trim().slice(0, 1) || "م";

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-surface-card/95 backdrop-blur-md print:hidden">
      <div className="flex min-h-[72px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        {/* Right side (RTL start): Mobile menu button + Global Search */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="باز کردن منوی پنل"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-border-subtle bg-background text-brand-dark transition-colors hover:bg-surface-light lg:hidden cursor-pointer"
          >
            <MenuIcon className="h-5 w-5" />
          </button>

          <div ref={searchRef} className="relative w-full max-w-md">
            <div
              className={cn(
                "flex h-10 items-center gap-2 rounded-full border bg-background/75 px-3.5 transition-colors",
                searchOpen
                  ? "border-brand-primary/40 bg-white shadow-card"
                  : "border-border-subtle focus-within:border-brand-primary/40 focus-within:bg-white",
              )}
            >
              <SearchIcon className="h-4 w-4 shrink-0 text-text-muted" />
              <input
                type="search"
                value={query}
                role="combobox"
                aria-label="جستجو در بخش‌های مجاز پنل"
                aria-expanded={searchOpen}
                aria-controls={listboxId}
                aria-autocomplete="list"
                placeholder="جستجو در پنل ..."
                onFocus={() => setSearchOpen(true)}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSearchOpen(true);
                  setHighlighted(-1);
                }}
                onKeyDown={handleSearchKeyDown}
                className="w-full min-w-0 bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none sm:text-[13px]"
              />
              {query && (
                <button
                  type="button"
                  aria-label="پاک کردن جستجو"
                  onClick={() => {
                    setQuery("");
                    setHighlighted(-1);
                  }}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-surface-light hover:text-brand-dark cursor-pointer"
                >
                  <CloseIcon className="h-3 w-3" />
                </button>
              )}
            </div>

            {searchOpen && (
              <div
                id={listboxId}
                role="listbox"
                aria-label="نتایج جستجو در پنل"
                className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-[22px] border border-brand-primary/12 bg-surface-card p-2 shadow-card-hover animate-[search-dropdown_180ms_ease-out]"
              >
                <p className="px-3 pt-1.5 pb-2 text-[11px] font-bold text-text-muted">
                  بخش‌های مجاز برای «{ROLE_LABELS[user.role]}»
                </p>

                {searchResults.length === 0 ? (
                  <p className="px-3 py-5 text-center text-xs text-text-muted">
                    بخش مجازی مطابق «{query.trim()}» یافت نشد.
                  </p>
                ) : (
                  <ul className="panel-scroll panel-scroll-light max-h-72 overflow-y-auto">
                    {searchResults.map((section, index) => (
                      <li key={section.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={index === highlighted}
                          onMouseEnter={() => setHighlighted(index)}
                          onClick={() => navigateToSection(section.href)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start transition-colors cursor-pointer",
                            index === highlighted
                              ? "bg-surface-light"
                              : "hover:bg-surface-light/70",
                          )}
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-light/70 text-brand-dark">
                            <AdminIcon name={section.icon} className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold text-brand-dark sm:text-[13px]">
                              {section.label}
                              {section.parentLabel && (
                                <span className="ms-1.5 text-[10px] font-normal text-text-muted">
                                  ({section.parentLabel})
                                </span>
                              )}
                            </span>
                            <span className="block truncate text-[11px] text-text-muted">
                              {section.description}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Left side (RTL end): Actions, sample badge, dev switcher, notifications, user */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {!IS_LIVE_API && (
            <Badge
              variant="surface"
              size="sm"
              className="hidden border-warning-text/15 bg-warning-soft text-warning-text md:inline-flex"
            >
              اطلاعات نمونه
            </Badge>
          )}

          {IS_DEV && !IS_LIVE_API && (
            <div className="hidden items-center gap-1.5 rounded-full border border-dashed border-brand-primary/35 bg-surface-light px-2.5 py-1 xl:flex">
              <span className="text-[10px] font-bold text-brand-dark">دمو:</span>
              <select
                aria-label="تغییر سریع نقش دمو"
                value={user.role}
                onChange={(event) => handleRoleSwitch(event.target.value as AdminRole)}
                className="cursor-pointer bg-transparent text-[11px] font-bold text-brand-primary focus:outline-none"
              >
                {DEV_ROLE_OPTIONS.map((roleOption) => (
                  <option key={roleOption} value={roleOption}>
                    {ROLE_LABELS[roleOption]}
                  </option>
                ))}
              </select>
            </div>
          )}

          <Button
            href="/"
            variant="outline"
            size="xs"
            startIcon={<ExternalLinkIcon className="h-3.5 w-3.5" />}
            className="hidden h-9 border-brand-primary/25 sm:inline-flex"
          >
            مشاهده سایت
          </Button>

          {/* Notifications button + popover */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-expanded={notifOpen}
              aria-haspopup="menu"
              aria-label="اعلان‌ها"
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-border-subtle bg-background text-brand-dark transition-colors hover:bg-surface-light cursor-pointer"
            >
              <BellIcon className="h-4.5 w-4.5" />
              {unreadCount > 0 && (
                <span
                  aria-label="اعلان خوانده‌نشده"
                  className="absolute top-2 end-2 h-2 w-2 rounded-full bg-rose-text ring-2 ring-surface-card"
                />
              )}
            </button>

            {notifOpen && (
              <div
                role="menu"
                className="absolute end-0 top-full z-50 mt-2 w-[300px] overflow-hidden rounded-[22px] border border-border-subtle bg-surface-card shadow-card-hover sm:w-[340px] animate-[search-dropdown_180ms_ease-out]"
              >
                <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-3">
                  <p className="text-xs font-bold text-brand-dark">اعلان‌ها</p>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-[11px] font-bold text-brand-primary hover:text-brand-dark cursor-pointer"
                    >
                      خوانده شدن همه
                    </button>
                  )}
                </div>

                {roleNotifications.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-text-muted">
                    اعلان جدیدی وجود ندارد.
                  </p>
                ) : (
                  <ul className="panel-scroll panel-scroll-light max-h-80 divide-y divide-border-subtle overflow-y-auto">
                    {roleNotifications.map((item) => {
                      const isUnread = !item.read && !readIds.includes(item.id);
                      return (
                        <li key={item.id}>
                          <Link
                            href={item.href}
                            onClick={() => {
                              setReadIds((prev) =>
                                prev.includes(item.id) ? prev : [...prev, item.id],
                              );
                              setNotifOpen(false);
                            }}
                            className={cn(
                              "flex items-start gap-2.5 px-4 py-3 transition-colors hover:bg-surface-light/60",
                              isUnread && "bg-background/80",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                                isUnread ? "bg-brand-primary" : "bg-disabled-bg",
                              )}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-bold text-brand-dark">
                                {item.title}
                              </span>
                              <span className="mt-0.5 block text-[11px] leading-5 text-text-muted">
                                {item.description}
                              </span>
                              <span className="mt-1 block text-[10px] text-text-muted/80 tabular-nums">
                                {formatJalaliDateTime(item.createdAt)}
                              </span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Current user info */}
          <div className="flex items-center gap-2.5 rounded-full border border-border-subtle bg-background/60 py-1 ps-1.5 pe-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-primary text-xs font-bold text-white">
              {userInitial}
            </span>
            <div className="hidden min-w-0 text-start sm:block">
              <p className="truncate text-xs font-bold leading-tight text-brand-dark">
                {user.displayName}
              </p>
              <p className="truncate text-[10px] leading-tight text-text-muted">
                {ROLE_LABELS[user.role]}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Compact dev-only role switcher row on mobile/tablet */}
      {IS_DEV && (
        <div className="flex items-center justify-between gap-2 border-t border-dashed border-brand-primary/20 bg-surface-light/60 px-4 py-1.5 xl:hidden">
          <span className="text-[11px] font-bold text-brand-dark">
            سوئیچ دمو (محیط توسعه)
          </span>
          <div className="flex items-center gap-1">
            {DEV_ROLE_OPTIONS.map((roleOption) => {
              const active = user.role === roleOption;
              return (
                <button
                  key={roleOption}
                  type="button"
                  onClick={() => handleRoleSwitch(roleOption)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer",
                    active
                      ? "bg-brand-primary text-white"
                      : "bg-white text-brand-dark hover:bg-brand-light",
                  )}
                >
                  {ROLE_LABELS[roleOption]}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
