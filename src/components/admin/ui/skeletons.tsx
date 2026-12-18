import {
  Skeleton,
  SkeletonButton,
  SkeletonCircle,
  SkeletonPill,
  SkeletonRegion,
  SkeletonText,
} from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

/**
 * Mirrors the 4 KPI stat cards at the top of list pages and dashboards.
 */
export function AdminStatCardsSkeleton({
  count = 4,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4",
        className,
      )}
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col gap-3 rounded-[22px] border border-border-subtle bg-surface-card p-5 shadow-card"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-1 flex-col gap-2.5">
              <Skeleton className="h-3 w-20 rounded-full" />
              <Skeleton className="h-7 w-28 rounded-xl" />
            </div>
            <Skeleton className="h-11 w-11 shrink-0 rounded-2xl" />
          </div>
          <Skeleton className="h-3 w-36 rounded-full" />
          <Skeleton className="h-1.5 w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}

/**
 * Mirrors the page header: breadcrumb + title/subtitle + primary button.
 */
export function AdminPageHeaderSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center gap-2">
        <Skeleton className="h-3 w-16 rounded-full" />
        <Skeleton className="h-3 w-2 rounded-full" />
        <Skeleton className="h-3 w-24 rounded-full" />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-44 rounded-xl" />
          <Skeleton className="h-3 w-64 max-w-full rounded-full" />
        </div>
        <SkeletonButton className="h-10 w-32" />
      </div>
    </div>
  );
}

/**
 * Mirrors the table rows + pagination footer inside a list page card.
 */
export function AdminTableSkeleton({
  rows = 5,
  columns = 5,
  className,
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <SkeletonRegion label="در حال بارگذاری جدول…" className={cn("flex flex-col", className)}>
      <div className="overflow-x-auto">
        <div className="min-w-[600px]">
          <div className="flex items-center gap-4 border-y border-border-subtle bg-background/60 px-5 py-3.5">
            {Array.from({ length: columns }).map((_, index) => (
              <Skeleton
                key={index}
                className={cn("h-3 rounded-full", index === 0 ? "w-1/4" : "flex-1")}
              />
            ))}
          </div>
          <div className="divide-y divide-border-subtle">
            {Array.from({ length: rows }).map((_, rowIndex) => (
              <div key={rowIndex} className="flex items-center gap-4 px-5 py-4">
                <div className="flex w-1/4 items-center gap-3">
                  <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
                  <Skeleton className="h-3.5 flex-1 rounded-full" />
                </div>
                {Array.from({ length: Math.max(1, columns - 2) }).map((_, colIndex) => (
                  <Skeleton key={colIndex} className="h-3.5 flex-1 rounded-full" />
                ))}
                <SkeletonPill className="w-20 shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-between gap-3 border-t border-border-subtle px-5 py-3.5 sm:flex-row">
        <Skeleton className="h-3 w-36 rounded-full" />
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-8 w-14 rounded-full" />
          <SkeletonCircle className="h-8 w-8" />
          <SkeletonCircle className="h-8 w-8" />
          <Skeleton className="h-8 w-14 rounded-full" />
        </div>
      </div>
    </SkeletonRegion>
  );
}

/**
 * Full list-page skeleton matching the Stage 1 list pattern.
 */
export function AdminListPageSkeleton({
  rows = 5,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <SkeletonRegion
      label="در حال بارگذاری صفحه…"
      className={cn("flex flex-col gap-5 sm:gap-6", className)}
    >
      <AdminPageHeaderSkeleton />
      <AdminStatCardsSkeleton />
      <div className="overflow-hidden rounded-[24px] border border-border-subtle bg-surface-card shadow-card">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-32 rounded-full" />
            <Skeleton className="h-3 w-48 rounded-full" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-10 w-52 rounded-2xl" />
            <Skeleton className="h-10 w-36 rounded-2xl" />
          </div>
        </div>
        <AdminTableSkeleton rows={rows} />
      </div>
    </SkeletonRegion>
  );
}

/**
 * Full form-page skeleton matching the 2-column form pattern.
 */
export function AdminFormPageSkeleton({ className }: { className?: string }) {
  return (
    <SkeletonRegion
      label="در حال بارگذاری فرم…"
      className={cn("flex flex-col gap-5 sm:gap-6", className)}
    >
      <AdminPageHeaderSkeleton />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-8">
          {[0, 1].map((card) => (
            <div
              key={card}
              className="flex flex-col gap-4 rounded-[24px] border border-border-subtle bg-surface-card p-5 shadow-card sm:p-6"
            >
              <Skeleton className="h-4 w-32 rounded-full" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Skeleton className="h-11 w-full rounded-2xl" />
                <Skeleton className="h-11 w-full rounded-2xl" />
              </div>
              <Skeleton className="h-24 w-full rounded-2xl" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-5 lg:col-span-4">
          <div className="flex flex-col gap-4 rounded-[24px] border border-border-subtle bg-surface-card p-5 shadow-card">
            <Skeleton className="h-4 w-28 rounded-full" />
            <Skeleton className="h-11 w-full rounded-2xl" />
            <SkeletonText lines={3} />
          </div>
        </div>
      </div>
    </SkeletonRegion>
  );
}

/**
 * Shell skeleton displayed briefly while client storage resolves the admin session.
 */
export function AdminShellSkeleton() {
  return (
    <SkeletonRegion
      label="در حال بررسی نشست مدیریت…"
      className="flex min-h-dvh w-full bg-background"
    >
      <aside className="hidden w-[272px] shrink-0 flex-col gap-4 bg-brand-dark p-4 lg:flex">
        <Skeleton className="h-16 w-full rounded-2xl bg-white/15" />
        <div className="mt-2 flex flex-col gap-2">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-2xl bg-white/10" />
          ))}
        </div>
        <Skeleton className="mt-auto h-28 w-full rounded-2xl bg-white/10" />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-[72px] items-center justify-between border-b border-border-subtle bg-surface-card px-4 sm:px-6 lg:px-8">
          <Skeleton className="h-10 w-64 max-w-[60vw] rounded-full" />
          <div className="flex items-center gap-2.5">
            <SkeletonPill className="hidden w-24 sm:inline-flex" />
            <SkeletonCircle className="h-10 w-10" />
            <Skeleton className="h-10 w-28 rounded-full" />
          </div>
        </div>
        <div className="p-4 sm:p-6 lg:p-8">
          <AdminListPageSkeleton rows={4} />
        </div>
      </div>
    </SkeletonRegion>
  );
}
