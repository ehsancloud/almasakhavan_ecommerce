"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  LockIcon,
  RefreshIcon,
  SearchIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/lib/admin/auth";
import { getFirstAllowedRoute, ROLE_LABELS } from "@/lib/admin/permissions";
import { toPersianDigits } from "@/lib/admin/format";
import { cn } from "@/lib/cn";

export interface AdminEmptyStateProps {
  title?: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/**
 * Reusable empty state shown when tables, searches, or lists have no matching records.
 */
export function AdminEmptyState({
  title = "موردی یافت نشد",
  description = "فیلترها یا عبارت جستجو را تغییر دهید یا مورد جدیدی اضافه کنید.",
  icon,
  action,
  className,
}: AdminEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-12 text-center",
        className,
      )}
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-light text-brand-primary">
        {icon ?? <SearchIcon className="h-6 w-6" />}
      </span>
      <div className="flex max-w-md flex-col gap-1">
        <p className="text-sm font-bold text-brand-dark sm:text-base">{title}</p>
        {description && (
          <p className="text-xs leading-6 text-text-muted">{description}</p>
        )}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export interface AdminErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

/**
 * Reusable error state with optional retry action.
 */
export function AdminErrorState({
  title = "خطا در دریافت اطلاعات",
  description = "در بارگذاری داده‌ها مشکلی پیش آمد. لطفاً دوباره تلاش کنید.",
  onRetry,
  retryLabel = "تلاش مجدد",
  className,
}: AdminErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3.5 px-6 py-12 text-center",
        className,
      )}
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-soft text-rose-text">
        <AlertTriangleIcon className="h-6 w-6" />
      </span>
      <div className="flex max-w-md flex-col gap-1">
        <p className="text-sm font-bold text-brand-dark sm:text-base">{title}</p>
        {description && (
          <p className="text-xs leading-6 text-text-muted">{description}</p>
        )}
      </div>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          startIcon={<RefreshIcon className="h-4 w-4" />}
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

export interface AdminForbiddenStateProps {
  pathname?: string;
  className?: string;
}

/**
 * 403 Forbidden screen displayed by `AdminRouteGuard` when the active role lacks permission.
 */
export function AdminForbiddenState({ pathname, className }: AdminForbiddenStateProps) {
  const router = useRouter();
  const { user } = useAdminAuth();
  const fallbackHref = user ? getFirstAllowedRoute(user.role) : "/admin/login";

  return (
    <section
      className={cn(
        "mx-auto flex w-full max-w-2xl flex-col items-center gap-5 rounded-[26px] border border-border-subtle bg-surface-card px-6 py-12 text-center shadow-card sm:px-10 sm:py-16",
        className,
      )}
    >
      <div className="relative flex items-center justify-center" aria-hidden="true">
        <span className="select-none text-[84px] font-bold leading-none text-rose-text/15 sm:text-[116px]">
          {toPersianDigits(403)}
        </span>
        <span className="absolute flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-soft text-rose-text shadow-card sm:h-16 sm:w-16">
          <LockIcon className="h-7 w-7 sm:h-8 sm:w-8" />
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <h1 className="text-lg font-bold text-brand-dark sm:text-2xl">
          {toPersianDigits(403)} – شما به این بخش دسترسی ندارید
        </h1>
        <p className="max-w-[50ch] text-xs leading-6 text-text-muted sm:text-[13px]">
          {user
            ? `نقش فعلی شما (${ROLE_LABELS[user.role]}) مجوز مشاهده این صفحه را ندارد.`
            : "برای مشاهده این صفحه باید با حساب دارای مجوز وارد شوید."}
        </p>
        {pathname && (
          <p dir="ltr" className="mt-1 font-mono text-[11px] text-text-muted/80">
            {pathname}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <Button
          href={fallbackHref}
          size="md"
          endIcon={<ArrowLeftIcon className="h-4 w-4" />}
        >
          بازگشت به صفحه مجاز
        </Button>
        <Button
          variant="outline"
          size="md"
          onClick={() => router.back()}
        >
          صفحه قبلی
        </Button>
      </div>
    </section>
  );
}
