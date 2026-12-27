"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftIcon,
  CartIcon,
  FlameIcon,
  HeadsetIcon,
  HeartIcon,
  MinusIcon,
  PlusIcon,
  ShieldCheckIcon,
  StarIcon,
  TrashIcon,
  TruckIcon,
} from "@/components/icons";
import { Header } from "@/components/layout/header";
import { ProductCard } from "@/components/product/product-card";
import {
  ProductDetailTabs,
  type ProductDetailTabKey,
} from "@/components/product/product-detail-tabs";
import { ProductGallery } from "@/components/product/product-gallery";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { HorizontalScrollTrack } from "@/components/ui/horizontal-scroll-track";
import { Price } from "@/components/ui/price";
import { SectionHeading } from "@/components/ui/section-heading";
import { useCart } from "@/context/cart-context";
import {
  CATALOG_PRODUCTS,
  formatWeight,
  getBaseWeight,
  getCategoryDisplayName,
  getCheapestCardVariant,
  getPricingForWeight,
  type CatalogProduct,
  type RiceWeight,
} from "@/data/products";
import {
  getActiveVariants,
  useAdminProducts,
} from "@/lib/admin/products-store";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveProduct, fetchLiveProducts } from "@/lib/live-api";
import { ProductPageSkeleton } from "@/components/skeletons/page-skeletons";
import { useFavorites } from "@/lib/favorites";
import { useToast } from "@/components/admin/ui/toast";
import {
  calculateDiscountPercent,
  formatPrice,
  toPersianDigits,
} from "@/lib/format";
import { useProductReviews } from "@/lib/reviews/store";

export interface ProductDetailContentProps {
  product: CatalogProduct;
}

const TRUST_ITEMS = [
  {
    id: "delivery",
    label: "ارسال سریع",
    sublabel: "به سراسر کشور",
    icon: <TruckIcon className="h-6 w-6 text-brand-primary sm:h-7 sm:w-7" />,
  },
  {
    id: "support",
    label: "پشتیبانی حرفه‌ای",
    sublabel: "همراه شما تا تحویل سفارش",
    icon: <HeadsetIcon className="h-6 w-6 text-brand-primary sm:h-7 sm:w-7" />,
  },
];

/**
 * Complete responsive single-product view with gallery, cart controls, tabs, similar products, and CTA banner.
 */
export function ProductDetailContent({
  product: initialProduct,
}: ProductDetailContentProps) {
  const [liveProduct, setLiveProduct] = useState<CatalogProduct | null>(null);
  const [liveChecked, setLiveChecked] = useState(!IS_LIVE_API);
  const [liveSimilar, setLiveSimilar] = useState<CatalogProduct[] | null>(null);
  const product = liveProduct ?? initialProduct;

  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveProduct(initialProduct.id).then((fetched) => {
      if (cancelled) return;
      if (fetched) setLiveProduct(fetched);
      setLiveChecked(true);
    });
    fetchLiveProducts()
      .then((products) => {
        if (!cancelled) setLiveSimilar(products);
      })
      .catch(() => {
        if (!cancelled) setLiveSimilar([]);
      });
    return () => {
      cancelled = true;
    };
  }, [initialProduct.id]);

  const { totalCount, quantitiesById, setItemQuantity } = useCart();
  const { products: adminProducts } = useAdminProducts();

  // Match live product & variant stock from the single shared inventory source (D12 / D15).
  const liveAdminProduct =
    adminProducts.find((p) => p.slug === product.id || p.id === product.id) ?? null;
  const liveVariants = liveAdminProduct ? getActiveVariants(liveAdminProduct) : [];

  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [selectedWeight, setSelectedWeight] = useState<RiceWeight>(() =>
    getBaseWeight(product),
  );
  // The one heart on this page (next to add-to-cart) drives the shared
  // favorites store — same state as card hearts + account favorites.
  const favorites = useFavorites();
  const toast = useToast();
  const isFavorite = favorites.isFavorite(product.id);
  const toggleFavorite = () => {
    favorites
      .toggleFavorite(product.id)
      .then((applied) => {
        toast.success(
          applied
            ? "به علاقه‌مندی‌ها اضافه شد."
            : "از علاقه‌مندی‌ها حذف شد.",
        );
      })
      .catch(() => {
        toast.error("ثبت علاقه‌مندی ناموفق بود؛ دوباره تلاش کنید.");
      });
  };
  const [activeTab, setActiveTab] = useState<ProductDetailTabKey>("description");
  const tabsSectionRef = useRef<HTMLDivElement | null>(null);

  const baseWeight = getBaseWeight(product);
  const selectedVariant =
    liveVariants.find((v) => v.id === selectedVariantId) ??
    liveVariants.find((v) => v.weightValue === baseWeight && v.stock > 0) ??
    liveVariants.find((v) => v.weightValue === baseWeight) ??
    liveVariants.find((v) => v.stock > 0) ??
    liveVariants[0] ??
    null;

  const cartLineId = selectedVariant ? selectedVariant.id : product.id;
  const currentQty = quantitiesById[cartLineId] ?? 0;
  const hasLiveStock = Boolean(selectedVariant && liveAdminProduct?.manageStock);
  const availableStock = selectedVariant ? selectedVariant.stock : 99;
  const isOutOfStock = hasLiveStock && availableStock <= 0;
  const isLowStock =
    hasLiveStock &&
    availableStock > 0 &&
    availableStock <= (selectedVariant?.lowStockThreshold ?? 10);

  // Price follows the live selected variant (falling back to static catalog pricing if unmapped).
  const fallbackPricing = getPricingForWeight(product, selectedWeight);
  const currentPrice = selectedVariant ? selectedVariant.price : fallbackPricing.price;
  const currentOriginalPrice = selectedVariant
    ? selectedVariant.originalPrice
    : fallbackPricing.originalPrice;
  const activeWeightLabel = selectedVariant
    ? selectedVariant.weightLabel
    : formatWeight(selectedWeight);
  const discountPercent = calculateDiscountPercent(
    currentPrice,
    currentOriginalPrice,
  );

  // Live: loading/empty instead of flashing sample related products.
  const similarSource = IS_LIVE_API
    ? (liveSimilar ?? [])
    : CATALOG_PRODUCTS.map((item) => {
        const admin = adminProducts.find(
          (a) => a.slug === item.id || a.id === item.id,
        );
        if (!admin) return item;
        return {
          ...item,
          variants: admin.variants.map((v) => ({
            id: v.id,
            title: v.weightLabel,
            weightLabel: v.weightLabel,
            weight: v.weightValue,
            price: v.price,
            originalPrice: v.originalPrice,
            stock: v.stock,
            sku: v.sku,
            active: v.active,
          })),
        };
      });
  const similarProducts = [
    ...similarSource.filter(
      (item) => item.id !== product.id && item.category === product.category,
    ),
    ...similarSource.filter(
      (item) => item.id !== product.id && item.category !== product.category,
    ),
  ].slice(0, 4);

  const handleSetCartQty = (targetProduct: CatalogProduct, nextQty: number, weight?: RiceWeight) => {
    if (selectedVariant && targetProduct.id === product.id) {
      const clamped = hasLiveStock ? Math.min(availableStock, nextQty) : nextQty;
      setItemQuantity(
        {
          id: selectedVariant.id,
          productId: liveAdminProduct?.id ?? targetProduct.id,
          variantId: selectedVariant.id,
          sku: selectedVariant.sku,
          maxStock: hasLiveStock ? availableStock : undefined,
          title: targetProduct.title,
          weightLabel: selectedVariant.weightLabel,
          unitPrice: selectedVariant.price,
          image: targetProduct.image,
          href: targetProduct.href,
        },
        clamped,
      );
      return;
    }

    const otherAdmin = adminProducts.find(
      (p) => p.slug === targetProduct.id || p.id === targetProduct.id,
    );
    const otherVariants = otherAdmin ? getActiveVariants(otherAdmin) : [];
    // Card add-to-cart adds the cheapest variant the card displays.
    const cheapest = getCheapestCardVariant(targetProduct);
    const otherVar =
      otherVariants.find((v) => v.id === cheapest.variantId) ??
      otherVariants
        .filter((v) => v.stock > 0)
        .sort((a, b) => a.price - b.price)[0] ??
      [...otherVariants].sort((a, b) => a.price - b.price)[0] ??
      null;
    const resolvedWeight = weight ?? (cheapest.weightGrams as RiceWeight);
    const { price: unitPrice } = getPricingForWeight(targetProduct, resolvedWeight);
    setItemQuantity(
      {
        id: otherVar ? otherVar.id : targetProduct.id,
        productId: otherAdmin?.id ?? targetProduct.id,
        variantId: otherVar?.id,
        sku: otherVar?.sku,
        maxStock: otherVar && otherAdmin?.manageStock ? otherVar.stock : undefined,
        title: targetProduct.title,
        weightLabel: otherVar ? otherVar.weightLabel : cheapest.weightLabel,
        unitPrice: otherVar ? otherVar.price : unitPrice,
        image: targetProduct.image,
        href: targetProduct.href,
      },
      nextQty,
    );
  };

  const handleJumpToReviews = () => {
    setActiveTab("reviews");
    tabsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // One consistent count everywhere. Live mode follows the API
  // (reviewCount/rating from the product payload; the reviews tab shows
  // the same count). Mock mode counts the approved reviews actually
  // listed in the tab.
  const { reviews: allReviews } = useProductReviews();
  const approvedReviewCount = IS_LIVE_API
    ? product.reviewCount
    : allReviews.filter(
        (r) => r.status === "approved" && r.productId === product.id,
      ).length;

  // Live mode: skeleton instead of flashing sample price/badge/rating.
  if (IS_LIVE_API && !liveChecked) return <ProductPageSkeleton />;

  const badgeIcon =
    product.badge?.icon === "flame" ? (
      <FlameIcon className="h-3.5 w-3.5" />
    ) : (
      product.badge?.icon
    );

  return (
    <>
      <Header activePath="/products" cartCount={totalCount} sticky />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 sm:gap-10 px-4 pt-[88px] pb-14 sm:px-6 sm:pt-[108px] sm:pb-20 lg:px-10">
        {/* Breadcrumb */}
        <Breadcrumb
          items={[
            { label: "صفحه اصلی", href: "/" },
            { label: "محصولات", href: "/products" },
            {
              label: getCategoryDisplayName(product.category),
              href: `/products?category=${product.category}`,
            },
            { label: product.title },
          ]}
          currentHref={product.href}
        />

        {/* Main Product Summary Card */}
        <section className="rounded-[26px] sm:rounded-[30px] border border-border-subtle bg-white p-4 sm:p-6 lg:p-8 shadow-card">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-9">
            {/* Gallery (Top on mobile, Left on desktop) */}
            <div className="order-1 lg:order-2 lg:col-span-6">
              <ProductGallery title={product.title} images={product.gallery} />
            </div>

            {/* Product Details & Purchase Controls (Below gallery on mobile, Right on desktop) */}
            <div className="order-2 flex h-full flex-col justify-between gap-5 lg:order-1 lg:col-span-6">
              <div>
                {product.badge && (
                  <Badge
                    variant={product.badge.variant ?? "green"}
                    size="sm"
                    icon={badgeIcon}
                  >
                    {product.badge.label}
                  </Badge>
                )}

                <h1 className="mt-2.5 text-2xl sm:text-3xl lg:text-[34px] font-bold text-brand-dark leading-tight">
                  {product.title}
                </h1>

                <button
                  type="button"
                  onClick={handleJumpToReviews}
                  className="mt-2 inline-flex items-center gap-2 text-xs text-text-muted hover:text-brand-primary transition-colors cursor-pointer"
                >
                  <span
                    className="flex items-center gap-0.5 text-amber-400"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 5 }).map((_, index) => (
                      <StarIcon key={index} className="h-3.5 w-3.5" />
                    ))}
                  </span>
                  <span className="font-bold text-text-primary tabular-nums">
                    {toPersianDigits(approvedReviewCount)} نظر مشتری
                  </span>
                  <span className="tabular-nums">
                    ({toPersianDigits(product.rating)})
                  </span>
                </button>

                <p className="mt-3 text-xs sm:text-sm text-text-muted leading-loose">
                  {product.description}
                </p>
              </div>

              {/* Return guarantee (prominent) + delivery / support */}
              <div className="flex flex-col gap-2.5 sm:gap-3">
                <div className="flex items-center gap-3.5 rounded-2xl border border-brand-primary/30 bg-brand-light/50 px-4 py-4 shadow-xs sm:gap-4 sm:px-5 sm:py-5">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-primary text-white shadow-card sm:h-16 sm:w-16">
                    <ShieldCheckIcon className="h-8 w-8 sm:h-9 sm:w-9" />
                  </span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-lg font-extrabold leading-tight text-brand-dark sm:text-xl">
                      ضمانت مرجوعی
                    </span>
                    <span className="text-xs leading-relaxed text-text-primary sm:text-sm">
                      کیفیت تضمینی الماس اخوان؛ در صورت عدم رضایت از کیفیت، تا
                      ۷ روز امکان بازگشت کالا وجود دارد.
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-2 rounded-2xl border border-brand-primary/10 bg-surface-light px-2 py-4 [&>*:not(:last-child)]:border-e [&>*:not(:last-child)]:border-brand-primary/15 sm:py-5">
                  {TRUST_ITEMS.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col items-center justify-center gap-1.5 px-2 text-center"
                    >
                      <span className="inline-flex shrink-0">{item.icon}</span>
                      <span className="text-sm font-extrabold text-text-primary sm:text-base">
                        {item.label}
                      </span>
                      <span className="text-[11px] leading-snug text-text-muted sm:text-xs">
                        {item.sublabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Packaging Weight / Variant Selector (D12) */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs sm:text-sm font-bold text-brand-dark">
                  وزن بسته‌بندی:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {liveVariants.length > 0
                    ? liveVariants.map((variant) => {
                        const isSelected = selectedVariant?.id === variant.id;
                        const varOut =
                          Boolean(liveAdminProduct?.manageStock) && variant.stock <= 0;
                        return (
                          <button
                            key={variant.id}
                            type="button"
                            onClick={() => {
                              setSelectedVariantId(variant.id);
                              setSelectedWeight(variant.weightValue);
                            }}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                              isSelected
                                ? varOut
                                  ? "border-text-muted bg-disabled-bg text-text-muted"
                                  : "border-brand-primary bg-brand-primary text-white"
                                : varOut
                                  ? "border-border-subtle bg-disabled-bg/60 text-text-muted"
                                  : "border-border-subtle bg-background text-text-primary hover:bg-surface-light",
                            )}
                          >
                            <span>{variant.weightLabel}</span>
                            {varOut && (
                              <span className="text-[10px] font-normal">(ناموجود)</span>
                            )}
                          </button>
                        );
                      })
                    : product.weights.map((weight) => {
                        const isSelected = selectedWeight === weight;
                        return (
                          <button
                            key={weight}
                            type="button"
                            onClick={() => setSelectedWeight(weight)}
                            className={cn(
                              "rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                              isSelected
                                ? "border-brand-primary bg-brand-primary text-white"
                                : "border-border-subtle bg-background text-text-primary hover:bg-surface-light",
                            )}
                          >
                            {formatWeight(weight)}
                          </button>
                        );
                      })}
                </div>
              </div>

              {/* Price & Discount — reacts to the selected pack weight */}
              <div
                className="flex flex-col items-end gap-1 border-t border-border-subtle pt-4"
                aria-live="polite"
              >
                {currentOriginalPrice !== undefined && currentOriginalPrice > currentPrice && (
                  <div className="flex items-center gap-2">
                    {discountPercent && (
                      <Badge variant="discount" size="xs" className="px-2.5 py-1">
                        {toPersianDigits(discountPercent)}٪ تخفیف
                      </Badge>
                    )}
                    <span className="text-xs sm:text-sm text-text-muted line-through tabular-nums">
                      {formatPrice(currentOriginalPrice)} تومان
                    </span>
                  </div>
                )}

                <Price amount={currentPrice} size="lg" />
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <span className="text-[11px] text-text-muted">
                    قیمت بسته {activeWeightLabel}
                  </span>
                  {isOutOfStock && (
                    <Badge variant="neutral" size="xs">
                      ناموجود
                    </Badge>
                  )}
                  {isLowStock && (
                    <Badge variant="surface" size="xs" className="bg-warning-soft text-warning-text">
                      تنها {toPersianDigits(availableStock)} عدد باقی مانده
                    </Badge>
                  )}
                </div>
              </div>

              {/* Purchase Actions */}
              <div className="flex items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  aria-label={
                    isFavorite ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"
                  }
                  aria-pressed={isFavorite}
                  onClick={toggleFavorite}
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer",
                    isFavorite
                      ? "border-rose-200 bg-rose-soft text-rose-text"
                      : "border-border-subtle bg-background text-text-muted hover:bg-rose-soft/60 hover:text-rose-text",
                  )}
                >
                  <HeartIcon filled={isFavorite} className="h-5 w-5" />
                </button>

                {/* Add button morphs into the green plus inside the qty pill */}
                <div data-cart-morph={currentQty > 0 ? "plus" : "add"} className="relative h-12 min-w-0 flex-1">
                  {/* Qty section (separate from the morphing button) */}
                  <div
                    aria-hidden={currentQty === 0}
                    className={cn(
                      "absolute inset-0 flex items-center rounded-full border border-brand-primary/25 bg-surface-light px-1.5 shadow-inner transition-[opacity,transform] duration-[420ms] ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none",
                      currentQty > 0 ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-[0.98] opacity-0",
                    )}
                  >
                    <span className="w-9 shrink-0" aria-hidden />
                    <span
                      key={currentQty}
                      aria-live="polite"
                      className="flex-1 animate-[qty-pop_220ms_cubic-bezier(0.34,1.56,0.64,1)] text-center text-sm font-bold text-brand-dark tabular-nums sm:text-base motion-reduce:animate-none"
                    >
                      {toPersianDigits(Math.max(currentQty, 1))} عدد در سبد
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      tabIndex={currentQty > 0 ? 0 : -1}
                      aria-label={currentQty === 1 ? "حذف از سبد خرید" : "کاهش تعداد"}
                      onClick={() => handleSetCartQty(product, currentQty - 1, selectedWeight)}
                      className={cn(
                        "h-9 w-9 shrink-0 transition-transform duration-200 hover:scale-105 active:scale-90 motion-reduce:transition-none",
                        currentQty === 1 ? "text-rose-text hover:bg-rose-soft/80" : "text-brand-dark hover:bg-white",
                      )}
                    >
                      {currentQty === 1 ? <TrashIcon className="h-4 w-4" /> : <MinusIcon className="h-4 w-4" />}
                    </Button>
                  </div>

                  {/* The button itself: full add pill -> green plus */}
                  <button
                    type="button"
                    data-green-plus={currentQty > 0 || undefined}
                    disabled={isOutOfStock || (currentQty > 0 && hasLiveStock && currentQty >= availableStock)}
                    aria-label={currentQty > 0 ? "افزایش تعداد" : isOutOfStock ? "ناموجود" : "افزودن به سبد خرید"}
                    onClick={() => handleSetCartQty(product, currentQty + 1, selectedWeight)}
                    className={cn(
                      "absolute z-10 flex items-center justify-center overflow-hidden rounded-full font-bold text-white transition-all duration-[420ms] ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none",
                      currentQty > 0
                        ? "start-1.5 top-1.5 h-9 w-9 bg-brand-primary shadow-card hover:scale-105 hover:bg-brand-dark active:scale-90"
                        : isOutOfStock
                          ? "start-0 top-0 h-12 w-full cursor-not-allowed bg-disabled-bg text-disabled-text"
                          : "start-0 top-0 h-12 w-full cursor-pointer bg-brand-primary text-base shadow-card hover:bg-brand-dark active:scale-[0.98]",
                    )}
                  >
                    <span
                      aria-hidden={currentQty > 0}
                      className={cn(
                        "absolute flex items-center gap-2 whitespace-nowrap transition-[opacity,transform] duration-200 motion-reduce:transition-none",
                        currentQty > 0 ? "scale-75 opacity-0" : "scale-100 opacity-100 delay-100",
                      )}
                    >
                      <CartIcon className="h-5 w-5 shrink-0" />
                      {isOutOfStock ? "ناموجود" : "افزودن به سبد خرید"}
                    </span>
                    <PlusIcon
                      aria-hidden={currentQty === 0}
                      className={cn(
                        "absolute h-4 w-4 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none",
                        currentQty > 0 ? "rotate-0 scale-100 opacity-100 delay-150" : "-rotate-90 scale-50 opacity-0",
                      )}
                    />
                  </button>
                </div>

                {/* View-cart slides in without shifting the row height */}
                <div
                  aria-hidden={currentQty === 0}
                  className={cn(
                    "shrink-0 overflow-hidden transition-[width,opacity,transform] duration-[420ms] ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none",
                    currentQty > 0 ? "w-[132px] translate-x-0 opacity-100 sm:w-[150px]" : "pointer-events-none w-0 translate-x-3 opacity-0",
                  )}
                >
                  <Button
                    href="/cart"
                    variant="outline"
                    size="lg"
                    tabIndex={currentQty > 0 ? 0 : -1}
                    className="h-12 w-[132px] whitespace-nowrap px-4 sm:w-[150px]"
                    endIcon={<ArrowLeftIcon className="h-4 w-4" />}
                  >
                    مشاهده سبد
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Tabbed Product Information */}
        <div ref={tabsSectionRef} className="scroll-mt-24">
          <ProductDetailTabs
            product={product}
            activeTab={activeTab}
            onTabChange={setActiveTab}
          />
        </div>

        {/* Similar Products */}
        <section className="flex flex-col gap-6 pt-1">
          <SectionHeading title="محصولات مشابه" />

          <HorizontalScrollTrack
            desktopControls="none"
            mobileControls
            trackClassName="-mx-4 px-4 sm:mx-0 sm:px-0 gap-3.5 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:pb-0"
          >
            {similarProducts.map((item) => {
              const card = getCheapestCardVariant(item);
              return (
                <ProductCard
                  key={item.id}
                  id={item.id}
                  title={item.title}
                  subtitle={item.subtitle}
                  price={card.price}
                  unit={card.weightLabel}
                  originalPrice={card.originalPrice}
                  image={item.image}
                  imageFit={item.imageFit ?? "contain"}
                  imageWrapperClassName="bg-[#EEF3E4]"
                  href={item.href}
                  badge={item.badge}
                  inStock={card.inStock}
                  quantity={quantitiesById[card.variantId ?? item.id] ?? 0}
                  onQuantityChange={(next) =>
                    handleSetCartQty(item, next, card.weightGrams as RiceWeight)
                  }
                  className="w-[262px] sm:w-[274px] shrink-0 snap-start lg:w-auto"
                />
              );
            })}
          </HorizontalScrollTrack>
        </section>

        {/* Bottom Promotional Banner */}
        <section aria-label="کیفیت اصیل، انتخابی مطمئن">
          <Link
            href="/products"
            className="group relative hidden md:block aspect-[5/1] w-full overflow-hidden rounded-[26px] bg-[#E5EECA] shadow-card transition-shadow duration-300 hover:shadow-card-hover"
          >
            <Image
              src="/صفحه محصول تکیپ (2).jpeg"
              alt="کیفیت اصیل، انتخابی مطمئن - محصولات الماس اخوان را با خیال راحت انتخاب کنید"
              fill
              sizes="(max-width: 1280px) 100vw, 1200px"
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.015]"
            />
          </Link>

          {/* Mobile 3-Panel Banner */}
          <div className="flex md:hidden items-stretch overflow-hidden rounded-[20px] bg-[#DDE9BD] shadow-card h-[116px]">
            <div className="relative w-[22%] shrink-0 overflow-hidden">
              <Image
                src="/صفحه محصول تکیپ (2).jpeg"
                alt=""
                fill
                sizes="100px"
                aria-hidden="true"
                className="object-cover object-[99%_center]"
              />
            </div>

            <div className="flex flex-1 flex-col items-center justify-center gap-1 px-2 text-center">
              <p className="text-sm font-bold text-brand-dark leading-tight">
                کیفیت اصیل، انتخابی مطمئن
              </p>
              <p className="text-[10px] text-brand-dark/80 leading-tight line-clamp-1">
                طعم اصیل محصولات ایرانی با الماس اخوان
              </p>
              <Button
                href="/products"
                variant="primary"
                size="xs"
                className="mt-1 h-7 px-4 text-[11px]"
                endIcon={<ArrowLeftIcon className="h-3 w-3" />}
              >
                مشاهده محصولات
              </Button>
            </div>

            <div className="relative w-[24%] shrink-0 overflow-hidden">
              <Image
                src="/صفحه محصول تکیپ (2).jpeg"
                alt=""
                fill
                sizes="110px"
                aria-hidden="true"
                className="object-cover object-[18%_center]"
              />
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
