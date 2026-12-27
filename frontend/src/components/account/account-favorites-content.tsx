"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AccountShell } from "@/components/account/account-shell";
import { HeartIcon } from "@/components/icons";
import { ProductCard } from "@/components/product/product-card";
import { useCart } from "@/context/cart-context";
import { IS_LIVE_API } from "@/config/env";
import {
  CATALOG_PRODUCTS,
  getCheapestCardVariant,
  type CatalogProduct,
} from "@/data/products";
import { useFavorites } from "@/lib/favorites";
import { toPersianDigits } from "@/lib/format";
import { fetchLiveProducts } from "@/lib/live-api";

/**
 * علاقه‌مندی‌ها (/account/favorites) — replaces the old پیگیری سفارش
 * sidebar entry (the header tracking button already covers that).
 * Favorites come from the shared store (lib/favorites.ts): guests'
 * local picks merge into the account wishlist on login, and every
 * heart on the storefront toggles this same list.
 */
export function AccountFavoritesContent() {
  const { slugs, count } = useFavorites();
  const { quantitiesById, setItemQuantity } = useCart();
  const [liveProducts, setLiveProducts] = useState<CatalogProduct[] | null>(
    null,
  );
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveProducts()
      .then((products) => {
        if (!cancelled) setLiveProducts(products);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const catalog = IS_LIVE_API ? (liveProducts ?? []) : CATALOG_PRODUCTS;
  const loading = IS_LIVE_API && liveProducts === null && !loadFailed;
  // Keep the order favorites were added (newest first in the store).
  const favorites = slugs
    .map((slug) => catalog.find((product) => product.id === slug))
    .filter((product) => product !== undefined);

  return (
    <AccountShell
      subtitle="محصولاتی که با قلب نشانه‌گذاری کرده‌اید؛ از اینجا می‌توانید آن‌ها را به سبد خرید اضافه یا حذف کنید."
      breadcrumb="علاقه‌مندی‌ها"
    >
      <section
        aria-labelledby="favorites-page-title"
        className="flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            id="favorites-page-title"
            className="text-sm font-bold text-brand-dark"
          >
            علاقه‌مندی‌های من
          </h2>
          <span className="rounded-full bg-surface-light px-3 py-1 text-[10px] font-bold text-brand-dark">
            {toPersianDigits(count)} محصول
          </span>
        </div>

        {loading ? (
          <div
            aria-busy="true"
            className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3"
          >
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="aspect-[3/4] animate-pulse rounded-[22px] bg-surface-light"
              />
            ))}
          </div>
        ) : loadFailed && favorites.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-[26px] border border-rose-text/25 bg-rose-soft/40 px-6 py-14 text-center shadow-card">
            <p className="text-base font-bold text-rose-text">
              دریافت علاقه‌مندی‌ها ناموفق بود.
            </p>
            <p className="text-xs sm:text-sm text-text-muted">
              اتصال به سرور برقرار نشد؛ صفحه را دوباره بارگذاری کنید.
            </p>
          </div>
        ) : favorites.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-[26px] border border-border-subtle bg-white px-6 py-14 text-center shadow-card">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-soft text-rose-text">
              <HeartIcon className="h-6 w-6" />
            </span>
            <p className="text-base font-bold text-brand-dark">
              هنوز محصولی به علاقه‌مندی‌ها اضافه نکرده‌اید.
            </p>
            <p className="max-w-sm text-xs leading-6 text-text-muted sm:text-sm">
              روی قلب هر محصول بزنید تا اینجا نگه داشته شود و بعداً راحت‌تر
              پیدایش کنید.
            </p>
            <Link
              href="/products"
              className="mt-1 inline-flex h-11 items-center justify-center rounded-full bg-brand-primary px-6 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
            >
              مشاهده محصولات
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
            {favorites.map((product) => {
              const card = getCheapestCardVariant(product);
              return (
                <ProductCard
                  key={product.id}
                  id={product.id}
                  size="sm"
                  title={product.title}
                  subtitle={product.subtitle}
                  price={card.price}
                  unit={card.weightLabel}
                  originalPrice={card.originalPrice}
                  image={product.image}
                  imageFit={product.imageFit ?? "contain"}
                  imageWrapperClassName="bg-[#EEF3E4]"
                  href={product.href}
                  badge={product.badge}
                  inStock={card.inStock}
                  quantity={
                    quantitiesById[card.variantId ?? product.id] ?? 0
                  }
                  onQuantityChange={(next) =>
                    setItemQuantity(
                      {
                        id: card.variantId ?? product.id,
                        productId: product.id,
                        variantId: card.variantId,
                        sku: card.sku,
                        maxStock: card.stock,
                        title: product.title,
                        weightLabel: card.weightLabel,
                        unitPrice: card.price,
                        image: product.image,
                        href: product.href,
                      },
                      next,
                    )
                  }
                />
              );
            })}
          </div>
        )}
      </section>
    </AccountShell>
  );
}
