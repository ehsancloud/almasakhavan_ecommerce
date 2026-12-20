"use client";

import Link from "next/link";
import { ArrowLeftIcon } from "@/components/icons";
import { ProductCard } from "@/components/product/product-card";
import { HorizontalScrollTrack } from "@/components/ui/horizontal-scroll-track";
import { SectionHeading } from "@/components/ui/section-heading";
import {
  getHomeCategoryAction,
  getHomeProductsByCategory,
  type HomeCategoryFilter,
  type HomeProductItem,
} from "@/data/home";
import { cn } from "@/lib/cn";
import { formatWeight } from "@/data/products";

export interface CategoryProductsSectionProps {
  title?: string;
  /** Selected homepage category ("all" shows a mixed selection). */
  activeCategory?: HomeCategoryFilter;
  /** Explicit products override (skips category resolution). */
  products?: HomeProductItem[];
  /** Shows skeleton cards while the category products are switching. */
  isLoading?: boolean;
  quantities?: Record<string, number>;
  onQuantityChange?: (productId: string, nextQuantity: number) => void;
  className?: string;
}

function SkeletonCard() {
  return (
    <div className="w-[262px] shrink-0 snap-start overflow-hidden rounded-[24px] border border-border-subtle bg-white p-2.5 shadow-card sm:w-[274px] lg:w-[calc((100%-60px)/4.18)]">
      <div className="aspect-[4/3] w-full animate-pulse rounded-[18px] bg-surface-light" />
      <div className="flex flex-col gap-2 px-2 pb-2 pt-4">
        <span className="h-3.5 w-3/4 animate-pulse rounded-full bg-surface-light" />
        <span className="h-2.5 w-1/2 animate-pulse rounded-full bg-surface-light" />
        <div className="mt-2 flex items-center justify-between">
          <span className="h-5 w-24 animate-pulse rounded-full bg-surface-light" />
          <span className="h-9 w-10 animate-pulse rounded-full bg-surface-light" />
        </div>
      </div>
    </div>
  );
}

/**
 * Horizontal product showcase linked to the homepage category selector,
 * with skeleton loading, fade-in swap animation, and desktop/mobile arrow controls.
 */
export function CategoryProductsSection({
  title = "محصولات بر اساس دسته‌بندی",
  activeCategory = "all",
  products,
  isLoading = false,
  quantities,
  onQuantityChange,
  className,
}: CategoryProductsSectionProps) {
  const resolvedProducts = [
    ...(products ?? getHomeProductsByCategory(activeCategory)),
  ].sort(
    (a, b) => Number(a.inStock === false) - Number(b.inStock === false),
  );
  const action = getHomeCategoryAction(activeCategory);

  return (
    <section
      className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10", className)}
      aria-busy={isLoading}
      aria-live="polite"
    >
      <SectionHeading title={title} actionLabel={action.label} actionHref={action.href} />

      <div className="mt-3 flex justify-end lg:hidden">
        <Link
          href={action.href}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-text-primary transition-colors hover:text-brand-primary sm:text-sm"
        >
          <span>{action.label}</span>
          <ArrowLeftIcon className="h-3.5 w-3.5" />
        </Link>
      </div>

      <HorizontalScrollTrack
        className="mt-4 sm:mt-6"
        desktopControls="overflow"
        mobileControls
        resetKey={`${activeCategory}-${isLoading ? "loading" : "ready"}`}
        trackClassName="-mx-4 px-4 sm:mx-0 sm:px-0 gap-3.5 lg:gap-5"
      >
        {isLoading
          ? [0, 1, 2, 3].map((item) => <SkeletonCard key={`skeleton-${item}`} />)
          : resolvedProducts.map((product) => (
              <ProductCard
                key={product.id}
                id={product.id}
                title={product.title}
                subtitle={product.subtitle}
                price={product.price}
                unit={formatWeight(product.weightGrams ?? 5000)}
                originalPrice={product.originalPrice}
                image={product.image}
                imageFit={product.imageFit ?? "contain"}
                imageWrapperClassName="bg-[#EEF3E4]"
                href={product.href}
                badge={product.badge}
            inStock={product.inStock ?? true}
                quantity={quantities?.[product.id]}
                onQuantityChange={
                  onQuantityChange
                    ? (next) => onQuantityChange(product.id, next)
                    : undefined
                }
                className="w-[262px] shrink-0 snap-start animate-[section-swap_320ms_ease-out] sm:w-[274px] lg:w-[calc((100%-60px)/4.18)]"
              />
            ))}
      </HorizontalScrollTrack>
    </section>
  );
}

