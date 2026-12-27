import type { ReactNode } from "react";
import {
  BreadcrumbSkeleton,
  FormPanelSkeleton,
  HeaderSkeleton,
  PageBannerSkeleton,
  PanelPageSkeleton,
  ProductCardSkeleton,
  ProductDetailSkeleton,
  ProductGridSkeleton,
  Skeleton,
  SkeletonButton,
  SkeletonCircle,
  SkeletonPill,
  SkeletonRegion,
  SkeletonText,
} from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

/**
 * Composed page skeletons for route-level `loading.tsx` files and Suspense fallbacks.
 * Each one reuses the real page's container width, top padding, aspect ratios and grid
 * templates so the swap to real content does not shift layout.
 */

/** Shared page shell: fixed header skeleton + main container. */
function PageShell({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  /** Apply the standard content-page padding (default true). */
  padded?: boolean;
}) {
  return (
    <SkeletonRegion className="flex flex-1 flex-col">
      <HeaderSkeleton />
      <main
        className={cn(
          padded &&
            "mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-[92px] pb-14 sm:px-6 sm:pt-[110px] sm:pb-20 lg:px-10",
          className,
        )}
      >
        {children}
      </main>
    </SkeletonRegion>
  );
}

/** Home page: hero band, best sellers row, promo, category selector, product row, banner. */
export function HomePageSkeleton() {
  return (
    <PageShell padded={false} className="gap-0">
      <section className="relative flex min-h-[780px] w-full flex-col justify-end overflow-hidden bg-[#E9F1DA] px-4 pb-8 sm:px-6 lg:min-h-[740px] lg:px-10 xl:min-h-[800px]">
        <div className="mx-auto w-full max-w-7xl">
          <div className="ms-auto flex w-full max-w-[460px] flex-col items-end gap-4 py-6">
            <Skeleton className="h-4 w-40 rounded-full bg-white/70" />
            <Skeleton className="h-12 w-full rounded-2xl bg-white/80" />
            <Skeleton className="h-10 w-4/5 rounded-2xl bg-white/80" />
            <SkeletonText lines={2} lastLineWidth="65%" className="w-full" />
            <div className="flex gap-3">
              <SkeletonButton className="bg-brand-primary/25" />
              <SkeletonButton className="bg-white/70" />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-4 py-12 sm:gap-16 sm:px-6 lg:px-10">
        <section className="flex flex-col gap-6">
          <Skeleton className="mx-auto h-7 w-56 rounded-full" />
          <div className="flex gap-4 overflow-hidden">
            {[0, 1, 2, 3].map((index) => (
              <ProductCardSkeleton
                key={index}
                className="w-[262px] shrink-0 sm:w-[274px] lg:w-[calc((100%-60px)/4.18)]"
              />
            ))}
          </div>
        </section>

        <Skeleton className="aspect-[5/1] w-full rounded-[26px] bg-[#E5EECA]" />

        <section className="flex flex-col gap-6">
          <Skeleton className="mx-auto h-7 w-56 rounded-full" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((index) => (
              <Skeleton key={index} className="aspect-square w-full rounded-[22px]" />
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <Skeleton className="mx-auto h-7 w-64 rounded-full" />
          <div className="flex gap-4 overflow-hidden">
            {[0, 1, 2, 3].map((index) => (
              <ProductCardSkeleton
                key={index}
                className="w-[262px] shrink-0 sm:w-[274px] lg:w-[calc((100%-60px)/4.18)]"
              />
            ))}
          </div>
        </section>

        <Skeleton className="h-[132px] w-full rounded-[20px] bg-[#DDE9BD] md:aspect-[5/1] md:h-auto md:rounded-[26px]" />
      </div>
    </PageShell>
  );
}

/** About page: dark hero, story split, timeline, values, process, stats, team, testimonials, CTA. */
export function AboutPageSkeleton() {
  return (
    <SkeletonRegion className="flex flex-1 flex-col">
      <HeaderSkeleton />

      <section className="relative isolate overflow-hidden bg-[#122c10] pt-[104px] pb-14 sm:pt-[132px] sm:pb-20 lg:pt-[150px]">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:px-10">
          <Skeleton className="h-9 w-48 rounded-2xl bg-white/10" />
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="flex flex-col gap-5 lg:col-span-7">
              <SkeletonPill className="w-32 bg-white/10" />
              <Skeleton className="h-12 w-full max-w-xl rounded-2xl bg-white/15" />
              <Skeleton className="h-8 w-2/3 max-w-sm rounded-2xl bg-white/10" />
              <SkeletonText
                lines={2}
                lastLineWidth="70%"
                className="max-w-xl"
                lineClassName="h-3.5 bg-white/10"
              />
              <div className="flex gap-3">
                <SkeletonButton className="bg-white/20" />
                <SkeletonButton className="bg-white/10" />
              </div>
            </div>
            <Skeleton className="aspect-[4/3] w-full rounded-[26px] bg-white/10 sm:rounded-[30px] lg:col-span-5" />
          </div>
          <div className="grid grid-cols-1 gap-4 border-t border-white/12 pt-6 sm:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-12 w-full rounded-2xl bg-white/8" />
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:px-10">
        <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-14">
          <Skeleton className="aspect-[4/5] w-full rounded-[26px] sm:rounded-[30px] lg:col-span-5" />
          <div className="flex flex-col gap-4 lg:col-span-7">
            <SkeletonPill className="w-28" />
            <Skeleton className="h-9 w-3/4 rounded-2xl" />
            <SkeletonText lines={3} lastLineWidth="55%" />
            <Skeleton className="h-24 w-full rounded-[22px]" />
          </div>
        </section>

        <section className="flex flex-col items-center gap-6">
          <SkeletonPill className="w-24" />
          <Skeleton className="h-8 w-64 rounded-2xl" />
          <div className="flex w-full max-w-3xl flex-col gap-4">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-24 w-full rounded-[20px]" />
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-40 w-full rounded-[24px]" />
          ))}
        </section>

        <section className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:gap-10">
          <Skeleton className="aspect-[4/3] w-full rounded-[24px] sm:rounded-[26px] lg:col-span-5" />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:col-span-7">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-36 w-full rounded-[22px]" />
            ))}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3.5 rounded-[26px] bg-[#122c10] p-6 sm:gap-5 sm:p-10 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-24 w-full rounded-[22px] bg-white/10" />
          ))}
        </section>

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          <Skeleton className="aspect-[4/3] w-full rounded-[26px] sm:rounded-[30px] lg:col-span-5" />
          <div className="flex flex-col gap-4 lg:col-span-7">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-24 w-full rounded-[22px]" />
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-44 w-full rounded-[24px]" />
          ))}
        </section>

        <Skeleton className="h-56 w-full rounded-[26px] bg-gradient-to-l from-[#1D4016] to-[#2a5a22] sm:rounded-[30px]" />
      </div>
    </SkeletonRegion>
  );
}


/** Products catalog: banner, sort bar, filter toggle, 2-column catalog + quick-buy sidebar. */
export function ProductsCatalogSkeleton() {
  return (
    <PageShell className="max-w-[1360px] gap-6 sm:gap-8">
      <BreadcrumbSkeleton />
      <PageBannerSkeleton aspect="aspect-[1899/512]" />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_272px]">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="rounded-[24px] border border-border-subtle bg-white px-3.5 py-2.5 shadow-card sm:px-5 lg:rounded-full">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Skeleton className="h-3.5 w-28 rounded-full" />
                {[56, 48, 40].map((width, index) => (
                  <Skeleton key={index} style={{ width }} className="h-7 rounded-full" />
                ))}
              </div>
              <Skeleton className="h-9 w-full rounded-full sm:w-28" />
            </div>
          </div>

          <ProductGridSkeleton count={8} />
        </div>

        <div className="flex flex-col gap-4">
          <Skeleton className="h-11 w-full rounded-full" />
          <Skeleton className="h-64 w-full rounded-[24px]" />
          <Skeleton className="h-52 w-full rounded-[24px]" />
        </div>
      </div>
    </PageShell>
  );
}

/** Product detail: breadcrumb + gallery/info card + tabs card. */
export function ProductPageSkeleton() {
  return (
    <PageShell>
      <BreadcrumbSkeleton />
      <ProductDetailSkeleton />
    </PageShell>
  );
}

/** Blog listing: banner, sort bar, article cards column + sidebar. */
export function BlogListingPageSkeleton() {
  return (
    <PageShell>
      <BreadcrumbSkeleton />
      <PageBannerSkeleton aspect="aspect-[1968/512]" />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="rounded-[24px] border border-border-subtle bg-white px-4 py-2.5 shadow-card sm:rounded-full sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Skeleton className="h-3.5 w-28 rounded-full" />
                {[56, 44, 64].map((width, index) => (
                  <Skeleton key={index} style={{ width }} className="h-7 rounded-full" />
                ))}
              </div>
              <Skeleton className="h-8 w-24 rounded-full" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <div
                key={index}
                className="flex flex-col overflow-hidden rounded-[24px] border border-border-subtle bg-white shadow-card"
              >
                <Skeleton className="aspect-[16/10] w-full rounded-none" />
                <div className="flex flex-col gap-2.5 p-4">
                  <SkeletonPill className="w-20" />
                  <Skeleton className="h-4 w-full rounded-full" />
                  <SkeletonText lines={2} lastLineWidth="70%" />
                  <div className="mt-1 flex items-center justify-between">
                    <Skeleton className="h-3 w-24 rounded-full" />
                    <Skeleton className="h-3 w-16 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <Skeleton className="h-56 w-full rounded-[24px]" />
          <Skeleton className="h-64 w-full rounded-[24px]" />
        </div>
      </div>
    </PageShell>
  );
}

/** Blog post: breadcrumb, title block, cover, article body + sidebar. */
export function BlogPostPageSkeleton() {
  return (
    <PageShell>
      <BreadcrumbSkeleton />

      <div className="flex flex-col gap-4">
        <SkeletonPill className="w-24" />
        <Skeleton className="h-10 w-4/5 rounded-2xl" />
        <div className="flex items-center gap-3">
          <SkeletonCircle className="h-9 w-9" />
          <Skeleton className="h-3 w-28 rounded-full" />
          <Skeleton className="h-3 w-20 rounded-full" />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-8">
        <div className="flex flex-col gap-5">
          <Skeleton className="aspect-[16/9] w-full rounded-[26px]" />
          <SkeletonText lines={6} lastLineWidth="40%" />
          <Skeleton className="h-6 w-48 rounded-2xl" />
          <SkeletonText lines={4} lastLineWidth="55%" />
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-64 w-full rounded-[24px]" />
          <Skeleton className="h-40 w-full rounded-[24px]" />
        </div>
      </div>
    </PageShell>
  );
}


/** Cart: banner, items table/cards column + order summary aside. */
export function CartPageSkeleton() {
  return (
    <PageShell>
      <PageBannerSkeleton aspect="aspect-[2240/448]" />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="overflow-hidden rounded-[24px] border border-border-subtle bg-white shadow-card">
          <div className="hidden items-center gap-3 bg-[#F4F7EF] px-5 py-3.5 md:flex">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-2.5 flex-1 rounded-full" />
            ))}
            <Skeleton className="h-2.5 w-10 rounded-full" />
          </div>

          <div className="divide-y divide-border-subtle">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex items-center gap-3.5 p-4 sm:p-5">
                <Skeleton className="h-20 w-20 shrink-0 rounded-2xl" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-2/3 rounded-full" />
                  <Skeleton className="h-3 w-1/3 rounded-full" />
                </div>
                <Skeleton className="hidden h-9 w-24 rounded-full sm:block" />
                <Skeleton className="h-9 w-10 rounded-full" />
              </div>
            ))}
          </div>
        </div>

        <aside className="flex flex-col gap-5 rounded-[24px] border border-brand-primary/10 bg-[#EEF4E5] p-5 sm:p-6">
          <Skeleton className="mx-auto h-5 w-32 rounded-full bg-white/70" />
          <div className="flex flex-col gap-3">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex items-center justify-between gap-2">
                <Skeleton className="h-3 w-20 rounded-full bg-white/70" />
                <Skeleton className="h-3 w-24 rounded-full bg-white/70" />
              </div>
            ))}
          </div>
          <Skeleton className="h-12 w-full rounded-full bg-brand-primary/25" />
          <Skeleton className="h-24 w-full rounded-2xl bg-white/60" />
        </aside>
      </div>
    </PageShell>
  );
}

/** Checkout: steps indicator, form sections column + summary aside. */
export function CheckoutPageSkeleton() {
  return (
    <PageShell>
      <Skeleton className="mx-auto h-14 w-full max-w-3xl rounded-[22px]" />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-5">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="flex flex-col gap-4 rounded-[24px] border border-border-subtle bg-white p-5 shadow-card sm:p-6"
            >
              <div className="flex items-center gap-2.5">
                <SkeletonCircle className="h-7 w-7" />
                <Skeleton className="h-4 w-32 rounded-full" />
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {[0, 1, 2, 3].map((field) => (
                  <div key={field} className="flex flex-col gap-2">
                    <Skeleton className="h-3 w-16 rounded-full" />
                    <Skeleton className="h-12 w-full rounded-2xl" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <aside className="flex flex-col gap-4">
          <Skeleton className="h-72 w-full rounded-[24px]" />
          <Skeleton className="h-40 w-full rounded-[24px]" />
        </aside>
      </div>
    </PageShell>
  );
}

/** Payment result: steps indicator + centered receipt card. */
export function PaymentResultPageSkeleton() {
  return (
    <SkeletonRegion className="flex flex-1 flex-col">
      <HeaderSkeleton />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 pt-[92px] pb-14 sm:gap-8 sm:px-6 sm:pt-[110px] sm:pb-20">
        <Skeleton className="mx-auto h-14 w-full rounded-[22px]" />

        <div className="flex flex-col items-center gap-4 rounded-[26px] border border-border-subtle bg-white p-6 text-center shadow-card sm:p-9">
          <SkeletonCircle className="h-16 w-16" />
          <Skeleton className="h-7 w-52 rounded-2xl" />
          <Skeleton className="h-3 w-64 rounded-full" />
          <div className="mt-2 flex w-full flex-col gap-2.5">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-3 rounded-2xl bg-surface-light px-4 py-3"
              >
                <Skeleton className="h-3 w-20 rounded-full bg-white/80" />
                <Skeleton className="h-3 w-32 rounded-full bg-white/80" />
              </div>
            ))}
          </div>
          <div className="mt-2 flex w-full flex-wrap justify-center gap-3">
            <SkeletonButton className="bg-brand-primary/25" />
            <SkeletonButton />
          </div>
        </div>
      </main>
    </SkeletonRegion>
  );
}


/** Contact: banner, contact info cards column + form aside, map strip. */
export function ContactPageSkeleton() {
  return (
    <PageShell>
      <PageBannerSkeleton aspect="aspect-[1968/512]" />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          {[0, 1, 2, 3].map((index) => (
            <div
              key={index}
              className="flex items-start gap-3.5 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card"
            >
              <Skeleton className="h-11 w-11 shrink-0 rounded-2xl" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3.5 w-24 rounded-full" />
                <Skeleton className="h-3 w-full rounded-full" />
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-5 rounded-[26px] border border-border-subtle bg-white p-5 shadow-card sm:p-8 lg:col-span-7">
          <Skeleton className="h-7 w-48 rounded-2xl" />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {[0, 1].map((index) => (
              <div key={index} className="flex flex-col gap-2">
                <Skeleton className="h-3 w-20 rounded-full" />
                <Skeleton className="h-12 w-full rounded-2xl" />
              </div>
            ))}
          </div>
          {[0, 1].map((index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-24 rounded-full" />
              <Skeleton className="h-12 w-full rounded-2xl" />
            </div>
          ))}
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3 w-20 rounded-full" />
            <Skeleton className="h-32 w-full rounded-2xl" />
          </div>
          <SkeletonButton className="w-40" />
        </div>
      </div>

      <Skeleton className="h-64 w-full rounded-[26px]" />
    </PageShell>
  );
}

/** Account panel pages (dashboard, orders, order detail, profile). */
export function AccountPageSkeleton({ rows = 3 }: { rows?: number }) {
  return <PanelPageSkeleton rows={rows} />;
}

/** Track order: brand artwork panel + lookup form card (same shell as the auth pages). */
export function TrackPageSkeleton() {
  return (
    <SkeletonRegion className="flex min-h-dvh flex-col bg-[#fbfcf7]">
      <main className="mx-auto flex w-full max-w-[1180px] flex-1 items-stretch px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <FormPanelSkeleton fields={2} />
      </main>
    </SkeletonRegion>
  );
}

/** Auth pages (login / register): brand artwork panel + form card. */
export function AuthPageSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <SkeletonRegion className="flex flex-1 flex-col">
      <HeaderSkeleton />
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 pt-[108px] pb-14 sm:px-6 sm:pt-[124px] sm:pb-20 lg:px-10">
        <FormPanelSkeleton fields={fields} />
      </main>
    </SkeletonRegion>
  );
}

/** Design-system showcase: component preview grid (no site header on this route). */
export function DesignSystemSkeleton() {
  return (
    <SkeletonRegion className="flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-10 sm:px-8">
        <div className="flex flex-col gap-3">
          <SkeletonPill className="w-28" />
          <Skeleton className="h-9 w-64 rounded-2xl" />
          <SkeletonText lines={2} lastLineWidth="60%" className="max-w-2xl" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <Skeleton key={index} className="h-56 w-full rounded-[24px]" />
          ))}
        </div>
      </main>
    </SkeletonRegion>
  );
}
