"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { HeroSection } from "@/components/hero/hero-section";
import { BestSellersSection } from "@/components/home/best-sellers-section";
import { CategoriesSection } from "@/components/home/categories-section";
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

  const categoryProducts = useMemo(
    () => getHomeProductsByCategory(activeCategory),
    [activeCategory],
  );

  const categorySectionQuantities: Record<string, number> = {};
  for (const product of categoryProducts) {
    categorySectionQuantities[product.id] =
      quantitiesById[resolveCanonicalId(product.id)] ?? 0;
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
      ALL_HOME_PRODUCTS.find((item) => item.id === productId);
    if (!product) return;

    setItemQuantity(
      {
        id: resolveCanonicalId(product.id),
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
        quantities={quantitiesById}
        onQuantityChange={handleQuantityChange}
      />

      {promoBannersSlot}

      {categoriesSlot ?? (
        <CategoriesSection
          activeCategoryId={activeCategory}
          onSelectCategory={handleSelectCategory}
        />
      )}

      <CategoryProductsSection
        activeCategory={activeCategory}
        isLoading={isSwitchingCategory}
        quantities={categorySectionQuantities}
        onQuantityChange={handleQuantityChange}
      />

      {wholesaleBannerSlot}

      {aboutSlot}
    </>
  );
}

