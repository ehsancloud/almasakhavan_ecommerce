import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Reusable skeleton primitives.
 *
 * Every block is decorative (`aria-hidden`) so screen readers skip the noise; wrap a group in
 * `SkeletonRegion` to expose a single polite "loading" status instead. Shapes deliberately
 * mirror the real components (radii, aspect ratios, paddings) to avoid layout shift.
 */

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  /** Inline style override, e.g. width/height for one-off blocks. */
  style?: CSSProperties;
}

/** Base shimmer block. */
export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-xl bg-surface-light", className)}
      {...props}
    />
  );
}

export interface SkeletonTextProps {
  lines?: number;
  /** Makes the last line shorter, like a real paragraph. */
  lastLineWidth?: string;
  lineClassName?: string;
  className?: string;
}

/** Stack of text lines. */
export function SkeletonText({
  lines = 3,
  lastLineWidth = "60%",
  lineClassName,
  className,
}: SkeletonTextProps) {
  return (
    <div aria-hidden="true" className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }).map((_, index) => (
        <span
          key={index}
          style={index === lines - 1 ? { width: lastLineWidth } : undefined}
          className={cn(
            "block h-3 w-full animate-pulse rounded-full bg-surface-light",
            lineClassName,
          )}
        />
      ))}
    </div>
  );
}

/** Circular block for avatars and icons. */
export function SkeletonCircle({ className, ...props }: SkeletonProps) {
  return <Skeleton className={cn("rounded-full", className)} {...props} />;
}

/** Button-sized block matching the shared Button heights. */
export function SkeletonButton({ className, ...props }: SkeletonProps) {
  return <Skeleton className={cn("h-11 w-32 rounded-full", className)} {...props} />;
}

/** Small pill block for badges and tags. */
export function SkeletonPill({ className, ...props }: SkeletonProps) {
  return <Skeleton className={cn("h-6 w-20 rounded-full", className)} {...props} />;
}

export interface SkeletonRegionProps {
  children: ReactNode;
  /** Persian status text read by assistive tech. */
  label?: string;
  className?: string;
}

/** Accessible wrapper: one polite status for the whole skeleton group. */
export function SkeletonRegion({
  children,
  label = "در حال بارگذاری…",
  className,
}: SkeletonRegionProps) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/**
 * Mirrors the fixed floating header so the page does not jump when the real one mounts.
 * The cart chip is intentionally number-less: skeletons cannot know the cart count.
 */
export function HeaderSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-50 pt-5 sm:pt-7",
        className,
      )}
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10">
        {/* Desktop: split logo / nav / actions, like the real header */}
        <div className="hidden items-center justify-between gap-5 lg:flex">
          <Skeleton className="h-[62px] w-[190px] rounded-full bg-white/95" />
          <div className="flex flex-1 items-center justify-center gap-2">
            {[72, 64, 88, 56].map((width, index) => (
              <Skeleton
                key={index}
                style={{ width }}
                className="h-9 rounded-full bg-white/80"
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <SkeletonCircle className="h-10 w-10 bg-white/90" />
            <SkeletonCircle className="h-10 w-10 bg-white/90" />
            <SkeletonCircle className="h-10 w-10 bg-white/90" />
            <Skeleton className="h-10 w-[118px] rounded-full bg-white/90" />
          </div>
        </div>

        {/* Mobile bar */}
        <div className="flex items-center justify-between gap-2 rounded-full border border-transparent bg-white/95 px-3.5 py-2 shadow-[0_8px_24px_rgba(23,70,21,0.08)] sm:px-4 lg:hidden">
          <Skeleton className="h-6 w-[104px] rounded-full bg-surface-light" />
          <div className="flex items-center gap-1 sm:gap-1.5">
            <SkeletonCircle className="h-9 w-9" />
            <SkeletonCircle className="h-9 w-9" />
            <SkeletonCircle className="h-9 w-9" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Wide page banner placeholder (products / blog / contact / cart). */
export function PageBannerSkeleton({
  aspect = "aspect-[1899/512]",
  className,
}: {
  aspect?: string;
  className?: string;
}) {
  return (
    <Skeleton
      className={cn(
        "w-full rounded-[18px] sm:rounded-[26px] lg:rounded-[30px] bg-[#EDF4E0]",
        aspect,
        className,
      )}
    />
  );
}

/** Breadcrumb strip placeholder. */
export function BreadcrumbSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex w-full max-w-md items-center gap-2 rounded-2xl border border-brand-primary/10 bg-[#EEF4E5] px-3.5 py-3",
        className,
      )}
    >
      <Skeleton className="h-3 w-16 rounded-full bg-brand-primary/10" />
      <Skeleton className="h-3 w-2 rounded-full bg-brand-primary/10" />
      <Skeleton className="h-3 w-24 rounded-full bg-brand-primary/10" />
    </div>
  );
}


export type SkeletonProductCardSize = "sm" | "md" | "lg";

const PRODUCT_CARD_SIZE: Record<
  SkeletonProductCardSize,
  {
    radius: string;
    imagePadding: string;
    imageRadius: string;
    body: string;
    badgeHeight: string;
    titleHeight: string;
    subtitleHeight: string;
    priceHeight: string;
    actionHeight: string;
  }
> = {
  sm: {
    radius: "rounded-[18px] sm:rounded-[20px]",
    imagePadding: "p-1.5 sm:p-2 pb-0",
    imageRadius: "rounded-[14px]",
    body: "px-2.5 sm:px-3 pt-2 pb-2.5 sm:pb-3",
    badgeHeight: "min-h-[20px]",
    titleHeight: "min-h-[36px] sm:min-h-[39px]",
    subtitleHeight: "min-h-[14px] sm:min-h-[15px]",
    priceHeight: "h-[48px] sm:h-[52px]",
    actionHeight: "h-7 sm:h-8",
  },
  md: {
    radius: "rounded-[24px]",
    imagePadding: "p-2.5 pb-0",
    imageRadius: "rounded-[18px]",
    body: "px-3.5 sm:px-4 pt-2 pb-3 sm:pb-3.5",
    badgeHeight: "min-h-[22px]",
    titleHeight: "min-h-[47px]",
    subtitleHeight: "min-h-[17px]",
    priceHeight: "h-[57px]",
    actionHeight: "h-9",
  },
  lg: {
    radius: "rounded-[28px]",
    imagePadding: "p-3 pb-0",
    imageRadius: "rounded-[20px]",
    body: "px-5 pt-2.5 pb-4",
    badgeHeight: "min-h-[22px]",
    titleHeight: "min-h-[55px]",
    subtitleHeight: "min-h-[20px]",
    priceHeight: "h-[62px]",
    actionHeight: "h-10",
  },
};

export interface ProductCardSkeletonProps {
  size?: SkeletonProductCardSize;
  layout?: "vertical" | "horizontal";
  /** Tailwind aspect class for the image, e.g. "aspect-[4/3]". */
  imageAspect?: string;
  className?: string;
}

/** Mirrors `ProductCard`: image, badge, title, subtitle, price and cart capsule. */
export function ProductCardSkeleton({
  size = "md",
  layout = "vertical",
  imageAspect = "aspect-[4/3]",
  className,
}: ProductCardSkeletonProps) {
  const styles = PRODUCT_CARD_SIZE[size];

  if (layout === "horizontal") {
    return (
      <div
        aria-hidden="true"
        className={cn(
          "flex flex-row items-stretch gap-3.5 rounded-[24px] border border-border-subtle bg-surface-card p-2.5 shadow-card",
          className,
        )}
      >
        <Skeleton className="h-[116px] w-28 shrink-0 rounded-[16px] sm:w-36" />
        <div className="flex min-w-0 flex-1 flex-col justify-between py-1 pe-1.5">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3.5 w-4/5 rounded-full" />
            <Skeleton className="h-2.5 w-1/2 rounded-full" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-20 rounded-full" />
            <Skeleton className="h-9 w-10 rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex flex-col overflow-hidden border border-border-subtle bg-surface-card shadow-card",
        styles.radius,
        className,
      )}
    >
      <div className={cn("relative shrink-0", styles.imagePadding)}>
        <Skeleton className={cn("w-full", imageAspect, styles.imageRadius)} />
      </div>

      <div className={cn("flex flex-1 flex-col justify-between", styles.body)}>
        <div>
          <div className={cn("relative z-10 -mt-5 mb-1.5 flex items-center", styles.badgeHeight)}>
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <div className={cn("flex flex-col justify-center gap-1.5", styles.titleHeight)}>
            <Skeleton className="h-3.5 w-3/4 rounded-full" />
            <Skeleton className="h-3.5 w-1/2 rounded-full" />
          </div>
          <div className={cn("mt-0.5 flex items-center", styles.subtitleHeight)}>
            <Skeleton className="h-2.5 w-1/2 rounded-full" />
          </div>
        </div>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
          <div className={cn("flex flex-col justify-end gap-1.5", styles.priceHeight)}>
            <Skeleton className="h-3 w-16 rounded-full" />
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
          <Skeleton className={cn("w-10 shrink-0 rounded-full", styles.actionHeight)} />
        </div>
      </div>
    </div>
  );
}

export interface ProductGridSkeletonProps {
  count?: number;
  size?: SkeletonProductCardSize;
  className?: string;
  gridClassName?: string;
}

/** Mirrors the catalog grid: 2 / 3 / 4 columns with the same gaps. */
export function ProductGridSkeleton({
  count = 8,
  size = "sm",
  className,
  gridClassName = "grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4",
}: ProductGridSkeletonProps) {
  return (
    <div aria-hidden="true" className={cn(gridClassName, className)}>
      {Array.from({ length: count }).map((_, index) => (
        <ProductCardSkeleton key={index} size={size} />
      ))}
    </div>
  );
}

/** Mirrors the product detail card: gallery column + info column, then the tabs card. */
export function ProductDetailSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("flex flex-col gap-8 sm:gap-10", className)}>
      <div className="rounded-[26px] border border-border-subtle bg-surface-card p-4 shadow-card sm:rounded-[30px] sm:p-6 lg:p-8">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-9">
          {/* Gallery (left on desktop in RTL via order) */}
          <div className="order-1 flex flex-col gap-3 lg:order-2 lg:col-span-6">
            <Skeleton className="aspect-square w-full rounded-[22px]" />
            <div className="flex gap-2.5">
              {[0, 1, 2, 3].map((index) => (
                <Skeleton key={index} className="h-16 w-16 rounded-2xl sm:h-20 sm:w-20" />
              ))}
            </div>
          </div>

          {/* Info */}
          <div className="order-2 flex flex-col gap-5 lg:order-1 lg:col-span-6">
            <div className="flex flex-col gap-3">
              <SkeletonPill className="w-24" />
              <Skeleton className="h-8 w-4/5 rounded-2xl" />
              <Skeleton className="h-3 w-1/2 rounded-full" />
              <SkeletonText lines={2} lastLineWidth="70%" className="mt-1" />
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-brand-primary/10 bg-surface-light p-3">
              {[0, 1, 2].map((index) => (
                <div key={index} className="flex flex-col items-center gap-2">
                  <SkeletonCircle className="h-6 w-6 bg-white/80" />
                  <Skeleton className="h-2.5 w-14 rounded-full bg-white/80" />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
              <Skeleton className="h-7 w-32 rounded-full" />
              <SkeletonPill className="w-16" />
            </div>

            <div className="flex items-center gap-2.5">
              <Skeleton className="h-12 flex-1 rounded-full" />
              <SkeletonCircle className="h-12 w-12" />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-[26px] border border-border-subtle bg-surface-card p-5 shadow-card sm:p-7">
        <div className="flex gap-3">
          {[88, 96, 72].map((width, index) => (
            <Skeleton key={index} style={{ width }} className="h-8 rounded-full" />
          ))}
        </div>
        <SkeletonText lines={4} lastLineWidth="45%" className="mt-6" />
      </div>
    </div>
  );
}

export interface ListRowsSkeletonProps {
  rows?: number;
  /** `table` = desktop account/cart table, `cards` = mobile card list. */
  variant?: "table" | "cards";
  className?: string;
}

/** Mirrors the account orders table on desktop and the stacked cards on mobile. */
export function ListRowsSkeleton({
  rows = 4,
  variant = "table",
  className,
}: ListRowsSkeletonProps) {
  if (variant === "cards") {
    return (
      <div aria-hidden="true" className={cn("flex flex-col gap-3", className)}>
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="flex items-center gap-3 rounded-[20px] border border-border-subtle bg-white p-3.5 shadow-card"
          >
            <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-3.5 w-2/3 rounded-full" />
              <Skeleton className="h-2.5 w-1/3 rounded-full" />
            </div>
            <SkeletonPill className="w-16" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        "overflow-hidden rounded-[22px] border border-border-subtle bg-white shadow-card",
        className,
      )}
    >
      <div className="flex items-center gap-4 border-b border-border-subtle bg-background/60 px-4 py-3.5">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-2.5 flex-1 rounded-full" />
        ))}
        <Skeleton className="h-2.5 w-8 rounded-full" />
      </div>
      <div className="divide-y divide-border-subtle">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 px-4 py-4">
            <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
            <Skeleton className="h-3.5 flex-1 rounded-full" />
            <Skeleton className="h-3.5 w-20 rounded-full" />
            <Skeleton className="h-3.5 w-24 rounded-full" />
            <SkeletonPill className="w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}


export interface PanelPageSkeletonProps {
  /** Number of content rows under the header banner. */
  rows?: number;
  className?: string;
}

/** Mirrors the account shell: breadcrumb, sidebar card, dark welcome banner, content rows. */
export function PanelPageSkeleton({ rows = 3, className }: PanelPageSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "mx-auto w-full max-w-7xl px-4 pt-[92px] pb-14 sm:px-6 sm:pt-[110px] sm:pb-20 lg:px-10",
        className,
      )}
    >
      <BreadcrumbSkeleton className="mb-4" />

      <div className="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[286px_minmax(0,1fr)] lg:gap-6">
        {/* Sidebar (hidden on mobile, like the real shell) */}
        <aside className="hidden flex-col gap-4 lg:flex">
          <div className="flex flex-col gap-3 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card">
            <div className="flex items-center gap-3 border-b border-border-subtle pb-3.5">
              <SkeletonCircle className="h-11 w-11" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3.5 w-28 rounded-full" />
                <Skeleton className="h-2.5 w-20 rounded-full" />
              </div>
            </div>
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-9 w-full rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-28 w-full rounded-[22px]" />
        </aside>

        <div className="flex min-w-0 flex-col gap-5">
          <Skeleton className="h-32 w-full rounded-[24px] bg-gradient-to-l from-[#1D4016] to-[#2a5a22] sm:h-36" />

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="flex items-center gap-3 rounded-[20px] border border-border-subtle bg-white p-3.5 shadow-card"
              >
                <Skeleton className="h-9 w-9 rounded-xl" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-2.5 w-14 rounded-full" />
                  <Skeleton className="h-4 w-10 rounded-full" />
                </div>
              </div>
            ))}
          </div>

          <ListRowsSkeleton rows={rows} />
        </div>
      </div>
    </div>
  );
}

export interface SearchResultsSkeletonProps {
  rows?: number;
  className?: string;
}

/** Mirrors the header search dropdown rows (thumb + two lines + price). */
export function SearchResultsSkeleton({
  rows = 3,
  className,
}: SearchResultsSkeletonProps) {
  return (
    <div aria-hidden="true" className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-2xl p-2">
          <Skeleton className="h-12 w-12 shrink-0 rounded-xl" />
          <span className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3 w-2/3 rounded-full" />
            <Skeleton className="h-2.5 w-1/3 rounded-full" />
          </span>
          <Skeleton className="h-3 w-16 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export interface AuthFormSkeletonProps {
  /** Number of field rows inside the form card. */
  fields?: number;
  className?: string;
}

/** Mirrors the inner content of the auth card (used inside `AuthShell` as a Suspense fallback). */
export function AuthFormSkeleton({ fields = 2, className }: AuthFormSkeletonProps) {
  return (
    <div aria-hidden="true" className={cn("flex w-full flex-col gap-6", className)}>
      <div className="flex flex-col items-center gap-3">
        <SkeletonCircle className="h-12 w-12" />
        <Skeleton className="h-5 w-40 rounded-full" />
        <Skeleton className="h-3 w-56 rounded-full" />
      </div>
      {Array.from({ length: fields }).map((_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <Skeleton className="h-3 w-20 rounded-full" />
          <Skeleton className="h-12 w-full rounded-2xl" />
        </div>
      ))}
      <Skeleton className="h-12 w-full rounded-2xl bg-brand-primary/25" />
    </div>
  );
}

export interface FormPanelSkeletonProps {
  /** Number of field rows inside the form card. */
  fields?: number;
  className?: string;
}

/** Mirrors auth / track pages: brand artwork panel + white form card. */
export function FormPanelSkeleton({ fields = 3, className }: FormPanelSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "grid w-full items-stretch gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)] lg:gap-6",
        className,
      )}
    >
      {/* Brand artwork panel */}
      <Skeleton className="order-1 aspect-[16/10] w-full rounded-[26px] bg-[#E4EED4] sm:aspect-[16/9] lg:order-2 lg:aspect-auto lg:min-h-[560px] lg:rounded-[30px]" />

      {/* Form card */}
      <div className="order-2 flex items-center justify-center rounded-[26px] border border-border-subtle bg-white p-5 shadow-card sm:rounded-[30px] sm:p-8 lg:order-1 lg:p-10">
        <div className="flex w-full max-w-[400px] flex-col gap-5">
          <div className="flex flex-col items-center gap-3">
            <SkeletonCircle className="h-12 w-12" />
            <Skeleton className="h-5 w-40 rounded-full" />
            <Skeleton className="h-3 w-56 rounded-full" />
          </div>
          {Array.from({ length: fields }).map((_, index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-20 rounded-full" />
              <Skeleton className="h-12 w-full rounded-2xl" />
            </div>
          ))}
          <Skeleton className="h-12 w-full rounded-2xl bg-brand-primary/25" />
        </div>
      </div>
    </div>
  );
}
