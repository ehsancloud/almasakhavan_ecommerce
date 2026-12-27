"use client";

import Link from "next/link";
import { ArrowLeftIcon } from "@/components/icons";
import { ProductCard } from "@/components/product/product-card";
import { HorizontalScrollTrack } from "@/components/ui/horizontal-scroll-track";
import { SectionHeading } from "@/components/ui/section-heading";
import {
  BEST_SELLER_PRODUCTS,
  HOME_BEST_SELLERS_COUNT,
  type HomeProductItem,
} from "@/data/home";
import { cn } from "@/lib/cn";
import { formatWeight } from "@/data/products";

export interface BestSellersSectionProps {
  title?: string;
  actionLabel?: string;
  actionHref?: string;
  products?: HomeProductItem[];
  quantities?: Record<string, number>;
  onQuantityChange?: (productId: string, nextQuantity: number) => void;
  className?: string;
}

/**
 * Best-selling products showcase: swipeable carousel with arrow controls on mobile, 4-column grid on desktop.
 */
export function BestSellersSection({
  title = "محصولات پرفروش",
  actionLabel = "مشاهده همه محصولات",
  actionHref = "/products",
  products = BEST_SELLER_PRODUCTS,
  quantities,
  onQuantityChange,
  className,
}: BestSellersSectionProps) {
  // Out-of-stock last, original order kept inside each group.
  const orderedProducts = [...products]
    .sort((a, b) => Number(a.inStock === false) - Number(b.inStock === false))
    .slice(0, HOME_BEST_SELLERS_COUNT);
  return (
    <section className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10", className)}>
      <SectionHeading
        title={title}
        actionLabel={actionLabel}
        actionHref={actionHref}
      />

      <HorizontalScrollTrack
        className="mt-6 sm:mt-8"
        desktopControls="none"
        mobileControls
        trackClassName="-mx-4 px-4 sm:mx-0 sm:px-0 gap-3.5 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:pb-0"
      >
        {orderedProducts.map((product) => (
          <ProductCard
            key={product.id}
            id={product.id}
            title={product.title}
            subtitle={product.subtitle}
            price={product.price}
            unit={product.weightLabel ?? formatWeight(product.weightGrams ?? 5000)}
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
            className="w-[262px] sm:w-[274px] shrink-0 snap-start lg:w-auto"
          />
        ))}
      </HorizontalScrollTrack>

      {actionLabel && actionHref && (
        <div className="mt-3 flex justify-end lg:hidden">
          <Link
            href={actionHref}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-text-primary transition-colors hover:text-brand-primary"
          >
            <span>{actionLabel}</span>
            <ArrowLeftIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </section>
  );
}
