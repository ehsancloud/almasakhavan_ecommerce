"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { HeroSection } from "@/components/hero/hero-section";
import { BestSellersSection } from "@/components/home/best-sellers-section";
import { CategoryProductsSection } from "@/components/home/category-products-section";
import { Header } from "@/components/layout/header";
import { useCart } from "@/context/cart-context";
import {
  BEST_SELLER_PRODUCTS,
  CATEGORY_SHOWCASE_PRODUCTS,
  getHomeProductsByCategory,
  type HomeCategoryFilter,
  type HomeProductItem,
} from "@/data/home";
import { formatWeight, isProductCategory } from "@/data/products";
import { IS_LIVE_API } from "@/config/env";
import {
  catalogToHomeItem,
  fetchLiveCategories,
  fetchLiveProducts,
} from "@/lib/live-api";
import type { CategoryItem } from "@/data/home";
import { CategoriesSection } from "@/components/home/categories-section";

export interface HomePageContentProps {
  promoBannersSlot?: ReactNode;
  categoriesSlot?: ReactNode;
  wholesaleBannerSlot?: ReactNode;
  aboutSlot?: ReactNode;
}

const ALL_HOME_PRODUCTS: HomeProductItem[] = [
  ...BEST_SELLER_PRODUCTS,
  ...CATEGORY_SHOWCASE_PRODUCTS,
];

function resolveCanonicalId(productId: string) {
  return productId.startsWith("cat-") ? productId.slice(4) : productId;
}

const LOADING_DURATION_MS = 320;

/**
 * Coordinates sticky Header and shared CartContext across Hero, BestSellers, and CategoryProducts,
 * and links the category selector to the products-by-category section.
 */
export function HomePageContent({
  promoBannersSlot,
  categoriesSlot,
  wholesaleBannerSlot,
  aboutSlot,
}: HomePageContentProps) {
  const { totalCount, quantitiesById, setItemQuantity } = useCart();
  const [activeCategory, setActiveCategory] =
    useState<HomeCategoryFilter>("all");
  const [isSwitchingCategory, setIsSwitchingCategory] = useState(false);
  const loadingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (loadingTimerRef.current !== null) {
        window.clearTimeout(loadingTimerRef.current);
      }
    };
  }, []);

  const [liveProducts, setLiveProducts] = useState<HomeProductItem[] | null>(
    null,
  );
  const [liveCategories, setLiveCategories] = useState<CategoryItem[] | null>(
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
    fetchLiveCategories()
      .then((categories) => {
        if (!cancelled) setLiveCategories(categories);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Live mode: empty (loading) instead of flashing sample products/prices;
  // static content only returns on a hard fetch failure.
  const liveLoading = IS_LIVE_API && liveProducts === null && !liveLoadFailed;
  const bestSellers =
    liveProducts ?? (IS_LIVE_API && !liveLoadFailed ? [] : BEST_SELLER_PRODUCTS);
  const bestSellerQuantities: Record<string, number> = {};
  for (const product of bestSellers) {
    bestSellerQuantities[product.id] =
      quantitiesById[product.variantId ?? product.id] ?? 0;
  }
  const allHomeProducts =
    liveProducts ?? (IS_LIVE_API && !liveLoadFailed ? [] : ALL_HOME_PRODUCTS);

  const categoryProducts = useMemo(() => {
    if (liveProducts) {
      return activeCategory === "all"
        ? liveProducts
        : liveProducts.filter((p) => p.category === activeCategory);
    }
    return getHomeProductsByCategory(activeCategory);
  }, [activeCategory, liveProducts]);

  const categorySectionQuantities: Record<string, number> = {};
  for (const product of categoryProducts) {
    categorySectionQuantities[product.id] =
      quantitiesById[product.variantId ?? resolveCanonicalId(product.id)] ?? 0;
  }

  const handleSelectCategory = (categoryId: string) => {
    const next: HomeCategoryFilter = isProductCategory(categoryId)
      ? categoryId
      : "all";
    if (next === activeCategory && !isSwitchingCategory) return;

    if (loadingTimerRef.current !== null) {
      window.clearTimeout(loadingTimerRef.current);
    }

    setActiveCategory(next);
    setIsSwitchingCategory(true);
    loadingTimerRef.current = window.setTimeout(() => {
      setIsSwitchingCategory(false);
      loadingTimerRef.current = null;
    }, LOADING_DURATION_MS);
  };

  const handleQuantityChange = (productId: string, nextQuantity: number) => {
    const product =
      categoryProducts.find((item) => item.id === productId) ??
      allHomeProducts.find((item) => item.id === productId);
    if (!product) return;

    setItemQuantity(
      {
        id: product.variantId ?? resolveCanonicalId(product.id),
        productId: resolveCanonicalId(product.id),
        variantId: product.variantId,
        sku: product.sku,
        maxStock: product.maxStock,
        title: product.title,
        weightLabel: formatWeight(product.weightGrams ?? 5000),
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

      <BestSellersSection
        products={bestSellers}
        quantities={bestSellerQuantities}
        onQuantityChange={handleQuantityChange}
      />

      {promoBannersSlot}

      {categoriesSlot ?? (
        <CategoriesSection
          categories={
            liveCategories ??
            (IS_LIVE_API && !liveLoadFailed ? [] : undefined)
          }
          activeCategoryId={activeCategory}
          onSelectCategory={handleSelectCategory}
        />
      )}

      <CategoryProductsSection
        products={
          liveProducts || (IS_LIVE_API && !liveLoadFailed)
            ? categoryProducts
            : undefined
        }
        activeCategory={activeCategory}
        isLoading={isSwitchingCategory || liveLoading}
        quantities={categorySectionQuantities}
        onQuantityChange={handleQuantityChange}
      />

      {wholesaleBannerSlot}

      {aboutSlot}
    </>
  );
}

