"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { HeroSection } from "@/components/hero/hero-section";
import { BestSellersSection } from "@/components/home/best-sellers-section";
import { Header } from "@/components/layout/header";
import { useCart } from "@/context/cart-context";
import { BEST_SELLER_PRODUCTS, type HomeProductItem } from "@/data/home";
import { formatWeight } from "@/data/products";
import { IS_LIVE_API } from "@/config/env";
import { catalogToHomeItem, fetchLiveProducts } from "@/lib/live-api";

export interface HomePageContentProps {
  categoryGridSlot?: ReactNode;
  promoBannersSlot?: ReactNode;
  wholesaleBannerSlot?: ReactNode;
  aboutSlot?: ReactNode;
  blogSlot?: ReactNode;
}

function resolveCanonicalId(productId: string) {
  return productId.startsWith("cat-") ? productId.slice(4) : productId;
}

/**
 * Homepage order (Rubik, 2026-12-26 round 2): hero → four hardcoded
 * categories 2×2 grid → bestsellers → promo cards (تخفیف ویژه / فروش
 * عمده, back in their original spot) → wholesale → blog scroller →
 * about (blog moved above about, Rubik 2026-12-27). The old category selector + products-by-category scroller
 * were removed (replaced by the 2×2 category grid).
 */
export function HomePageContent({
  categoryGridSlot,
  promoBannersSlot,
  wholesaleBannerSlot,
  aboutSlot,
  blogSlot,
}: HomePageContentProps) {
  const { totalCount, quantitiesById, setItemQuantity } = useCart();
  const [liveProducts, setLiveProducts] = useState<HomeProductItem[] | null>(
    null,
  );
  const [liveLoadFailed, setLiveLoadFailed] = useState(false);

  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveProducts()
      .then((products) => {
        if (!cancelled) setLiveProducts(products.map(catalogToHomeItem));
      })
      .catch(() => {
        if (!cancelled) setLiveLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Live mode: empty (loading) instead of flashing sample products/prices;
  // static content only returns on a hard fetch failure.
  const bestSellers =
    liveProducts ?? (IS_LIVE_API && !liveLoadFailed ? [] : BEST_SELLER_PRODUCTS);
  const bestSellerQuantities: Record<string, number> = {};
  for (const product of bestSellers) {
    bestSellerQuantities[product.id] =
      quantitiesById[product.variantId ?? product.id] ?? 0;
  }

  const handleQuantityChange = (productId: string, nextQuantity: number) => {
    const product = bestSellers.find((item) => item.id === productId);
    if (!product) return;

    setItemQuantity(
      {
        id: product.variantId ?? resolveCanonicalId(product.id),
        productId: resolveCanonicalId(product.id),
        variantId: product.variantId,
        sku: product.sku,
        maxStock: product.maxStock,
        title: product.title,
        weightLabel: product.weightLabel ?? formatWeight(product.weightGrams ?? 5000),
        unitPrice: product.price,
        image: product.image,
        href: product.href,
      },
      nextQuantity,
    );
  };

  return (
    <>
      <Header cartCount={totalCount} sticky />

      <HeroSection showHeader={false} />

      {/* Four hardcoded categories, 2×2 */}
      {categoryGridSlot}

      <BestSellersSection
        products={bestSellers}
        quantities={bestSellerQuantities}
        onQuantityChange={handleQuantityChange}
      />

      {/* Promo cards back below Bestsellers (original spot) */}
      {promoBannersSlot}

      {wholesaleBannerSlot}

      {blogSlot}

      {aboutSlot}
    </>
  );
}
