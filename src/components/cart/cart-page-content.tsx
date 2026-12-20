"use client";

import Image from "next/image";
import Link from "next/link";
import { CartTrustStrip } from "@/components/cart/cart-trust-strip";
import { OrderSummaryCard } from "@/components/cart/order-summary-card";
import {
  ArrowLeftIcon,
  LeafIcon,
  MinusIcon,
  PlusIcon,
  StarIcon,
  TrashIcon,
} from "@/components/icons";
import { Header } from "@/components/layout/header";
import { ProductCard } from "@/components/product/product-card";
import { Button } from "@/components/ui/button";
import { HorizontalScrollTrack } from "@/components/ui/horizontal-scroll-track";
import { useEffect, useState } from "react";
import { useCart, type CartItem } from "@/context/cart-context";
import { formatPrice, toPersianDigits } from "@/lib/format";
import { formatWeight, getBaseWeight } from "@/data/products";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveProducts } from "@/lib/live-api";
import {
  getEffectiveShippingCost,
  useShippingMethods,
} from "@/lib/shipping/store";

interface RecommendedProduct {
  id: string;
  title: string;
  weightLabel: string;
  price: number;
  originalPrice?: number;
  rating: number;
  image: string;
  href: string;
  variantId?: string;
  sku?: string;
  maxStock?: number;
}

const RECOMMENDED_PRODUCTS: RecommendedProduct[] = [
  {
    id: "tarom-hashemi",
    title: "برنج طارم هاشمی",
    weightLabel: "۵ کیلوگرم",
    price: 328000,
    rating: 4.8,
    image: "/دسته بندی (1).png",
    href: "/products/tarom-hashemi",
  },
  {
    id: "hashemi-momtaz",
    title: "برنج هاشمی ممتاز",
    weightLabel: "۵ کیلوگرم",
    price: 365000,
    rating: 4.7,
    image: "/دسته بندی (4).png",
    href: "/products/hashemi-momtaz",
  },
  {
    id: "sadri",
    title: "برنج صدری",
    weightLabel: "۵ کیلوگرم",
    price: 344000,
    rating: 4.5,
    image: "/دسته بندی (3).png",
    href: "/products/sadri",
  },
  {
    id: "fajr-grade-1",
    title: "برنج فجر",
    weightLabel: "۵ کیلوگرم",
    price: 298000,
    rating: 4.6,
    image: "/دسته بندی (2).png",
    href: "/products/fajr-grade-1",
  },
  {
    id: "smoked-momtaz",
    title: "برنج دودی ممتاز",
    weightLabel: "۵ کیلوگرم",
    price: 365000,
    rating: 4.7,
    image: "/دسته بندی (5).png",
    href: "/products/smoked-momtaz",
  },
];

interface QuantityPillProps {
  quantity: number;
  onIncrease: () => void;
  onDecrease: () => void;
}

function CartQuantityPill({
  quantity,
  onIncrease,
  onDecrease,
}: QuantityPillProps) {
  return (
    <div className="inline-flex h-9 items-center justify-between gap-2 rounded-full border border-brand-primary/15 bg-surface-light px-1.5">
      <button
        type="button"
        aria-label="افزایش تعداد"
        onClick={onIncrease}
        className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-brand-dark shadow-xs transition-colors hover:bg-brand-primary hover:text-white cursor-pointer"
      >
        <PlusIcon className="h-3.5 w-3.5" />
      </button>

      <span className="min-w-5 text-center text-sm font-bold text-brand-dark tabular-nums">
        {toPersianDigits(quantity)}
      </span>

      <button
        type="button"
        aria-label="کاهش تعداد"
        onClick={onDecrease}
        className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-brand-dark shadow-xs transition-colors hover:bg-brand-primary hover:text-white cursor-pointer"
      >
        <MinusIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center justify-center gap-1 text-xs">
      <div className="flex items-center gap-0.5 text-amber-400" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, index) => (
          <StarIcon key={index} className="h-3.5 w-3.5" />
        ))}
      </div>
      <span className="text-[11px] font-bold text-text-muted tabular-nums">
        ({toPersianDigits(rating)})
      </span>
    </div>
  );
}

interface CartDesktopRowProps {
  item: CartItem;
  onUpdateQty: (nextQty: number) => void;
  onRemove: () => void;
}

function CartDesktopRow({
  item,
  onUpdateQty,
  onRemove,
}: CartDesktopRowProps) {
  const lineTotal = item.unitPrice * item.quantity;

  return (
    <div className="hidden md:grid grid-cols-[minmax(220px,1.8fr)_1fr_1fr_1fr_56px] items-center gap-3 border-t border-border-subtle px-5 py-4 first:border-t-0">
      {/* Product Info */}
      <div className="flex items-center gap-3.5 min-w-0">
        <Link
          href={item.href}
          className="relative h-16 w-20 shrink-0 overflow-hidden rounded-2xl bg-[#EEF3E4]"
        >
          <Image
            src={item.image}
            alt={item.title}
            fill
            sizes="80px"
            className="object-contain p-1.5 mix-blend-multiply"
          />
        </Link>

        <div className="min-w-0">
          <Link
            href={item.href}
            className="block truncate text-sm font-bold text-text-primary transition-colors hover:text-brand-primary"
          >
            {item.title}
          </Link>
          <p className="mt-1 text-xs text-text-muted">
            وزن : {item.weightLabel}
          </p>
        </div>
      </div>

      {/* Unit Price */}
      <div className="text-center text-sm text-text-primary tabular-nums">
        {formatPrice(item.unitPrice)} تومان
      </div>

      {/* Quantity */}
      <div className="flex justify-center">
        <CartQuantityPill
          quantity={item.quantity}
          onIncrease={() => onUpdateQty(item.quantity + 1)}
          onDecrease={() => onUpdateQty(item.quantity - 1)}
        />
      </div>

      {/* Line Total */}
      <div className="text-center text-sm sm:text-[15px] font-bold text-brand-primary tabular-nums">
        {formatPrice(lineTotal)} تومان
      </div>

      {/* Delete */}
      <div className="flex justify-center">
        <button
          type="button"
          aria-label={`حذف ${item.title} از سبد خرید`}
          onClick={onRemove}
          className="flex h-8 w-8 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-rose-soft hover:text-rose-text cursor-pointer"
        >
          <TrashIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function CartMobileItemCard({
  item,
  onUpdateQty,
  onRemove,
}: CartDesktopRowProps) {
  const lineTotal = item.unitPrice * item.quantity;

  return (
    <div className="flex md:hidden flex-col gap-3 border-t border-border-subtle p-4 first:border-t-0">
      <div className="flex items-start gap-3">
        <Link
          href={item.href}
          className="relative h-16 w-20 shrink-0 overflow-hidden rounded-2xl bg-[#EEF3E4]"
        >
          <Image
            src={item.image}
            alt={item.title}
            fill
            sizes="80px"
            className="object-contain p-1.5 mix-blend-multiply"
          />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={item.href}
              className="text-sm font-bold text-text-primary hover:text-brand-primary line-clamp-1"
            >
              {item.title}
            </Link>

            <button
              type="button"
              aria-label={`حذف ${item.title} از سبد خرید`}
              onClick={onRemove}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-rose-soft hover:text-rose-text cursor-pointer"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-0.5 text-xs text-text-muted">
            وزن : {item.weightLabel}
          </p>
          <p className="mt-1 text-xs text-text-muted tabular-nums">
            قیمت واحد: {formatPrice(item.unitPrice)} تومان
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <CartQuantityPill
          quantity={item.quantity}
          onIncrease={() => onUpdateQty(item.quantity + 1)}
          onDecrease={() => onUpdateQty(item.quantity - 1)}
        />

        <div className="text-sm font-bold text-brand-primary tabular-nums">
          {formatPrice(lineTotal)} تومان
        </div>
      </div>
    </div>
  );
}

/**
 * Full responsive shopping cart page connected to shared CartContext.
 */
export function CartPageContent() {
  const {
    items,
    totalCount,
    subtotal,
    quantitiesById,
    setItemQuantity,
    updateQuantityById,
    removeItem,
    clearCart,
  } = useCart();
  const { activeMethods } = useShippingMethods();

  // Same default checkout picks before an address is known: first active
  // method without a province/city restriction, with its free threshold.
  const defaultMethod =
    activeMethods.find((m) => !m.allowedProvince && !m.allowedCity) ??
    activeMethods[0] ??
    null;
  const shippingCost = defaultMethod
    ? getEffectiveShippingCost(defaultMethod, subtotal)
    : null;

  // Live recommendations use the same base-variant (۵ کیلوگرم) pricing as
  // the catalog cards; the hardcoded list is the mock fallback only.
  const [liveRecommended, setLiveRecommended] = useState<
    RecommendedProduct[] | null
  >(null);
  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveProducts()
      .then((products) => {
        if (cancelled || products.length === 0) return;
        setLiveRecommended(
          products.slice(0, 8).map((product) => {
            const baseWeight = getBaseWeight(product);
            const variant = product.variants?.find(
              (v) => v.weight === baseWeight,
            );
            return {
              id: product.id,
              title: product.title,
              weightLabel: formatWeight(baseWeight),
              price: variant?.price ?? product.price,
              originalPrice: variant?.originalPrice ?? product.originalPrice,
              rating: product.rating,
              image: product.image,
              href: product.href,
              variantId: variant?.id,
              sku: variant?.sku,
              maxStock: variant?.stock,
            };
          }),
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const recommendedProducts = liveRecommended ?? RECOMMENDED_PRODUCTS;

  return (
    <>
      <Header activePath="/cart" cartCount={totalCount} sticky />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 sm:gap-8 px-4 pt-[92px] pb-14 sm:px-6 sm:pt-[110px] sm:pb-20 lg:px-10">
        {/* Top Hero Banner */}
        <section aria-label="بنر سبد خرید">
          <div className="relative aspect-[2240/448] w-full overflow-hidden rounded-[18px] sm:rounded-[26px] lg:rounded-[30px] bg-[#F1F6E4] shadow-card">
            <Image
              src="/سبد خمرید .jpeg"
              alt="سبد خرید - محصولات انتخابی شما در سبد خرید قرار دارند"
              fill
              sizes="(max-width: 1280px) 100vw, 1200px"
              preload
              className="object-cover"
            />
          </div>
        </section>

        {/* Cart Items + Order Summary */}
        <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Right Column (RTL Start): Cart Items */}
          <div className="overflow-hidden rounded-[24px] border border-border-subtle bg-white shadow-card">
            {items.length > 0 ? (
              <>
                {/* Desktop Table Header */}
                <div className="hidden md:grid grid-cols-[minmax(220px,1.8fr)_1fr_1fr_1fr_56px] items-center gap-3 bg-[#F4F7EF] px-5 py-3.5 text-xs font-bold text-text-muted">
                  <span>محصول</span>
                  <span className="text-center">قیمت واحد</span>
                  <span className="text-center">تعداد</span>
                  <span className="text-center">قیمت کل</span>
                  <span className="text-center">حذف</span>
                </div>

                <div>
                  {items.map((item) => (
                    <div key={item.id}>
                      <CartDesktopRow
                        item={item}
                        onUpdateQty={(nextQty) => {
                          updateQuantityById(item.id, nextQty);
                        }}
                        onRemove={() => {
                          removeItem(item.id);
                        }}
                      />
                      <CartMobileItemCard
                        item={item}
                        onUpdateQty={(nextQty) => {
                          updateQuantityById(item.id, nextQty);
                        }}
                        onRemove={() => {
                          removeItem(item.id);
                        }}
                      />
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-border-subtle bg-background/50 px-5 py-3">
                  <span className="text-xs text-text-muted">
                    {toPersianDigits(items.length)} ردیف کالا در سبد خرید
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearCart();
                    }}
                    className="text-xs font-bold text-text-muted transition-colors hover:text-rose-text cursor-pointer"
                  >
                    خالی کردن سبد خرید
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
                <p className="text-base font-bold text-brand-dark">
                  سبد خرید شما در حال حاضر خالی است.
                </p>
                <p className="text-xs sm:text-sm text-text-muted">
                  می‌توانید از فروشگاه برنج‌های اصیل الماس اخوان محصول مورد نظر خود را انتخاب کنید.
                </p>
                <Button
                  href="/products"
                  variant="primary"
                  size="sm"
                  className="mt-1 px-6"
                  endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
                >
                  مشاهده محصولات
                </Button>
              </div>
            )}
          </div>

          {/* Left Column (RTL End): Order Summary */}
          <OrderSummaryCard
            subtotal={subtotal}
            itemCount={totalCount}
            shippingCost={shippingCost}
            className="lg:sticky lg:top-24"
          />
        </section>

        {/* 4-Item Trust Strip */}
        <CartTrustStrip />

        {/* Related / Recommended Products */}
        <section className="flex flex-col gap-5 pt-2">
          <div className="flex items-center gap-2">
            <LeafIcon className="h-5 w-5 text-brand-primary shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-brand-dark">
              شاید به این محصولات علاقه‌مند باشید
            </h2>
          </div>

          <HorizontalScrollTrack
            desktopControls="overflow"
            mobileControls
            trackClassName="-mx-4 px-4 sm:mx-0 sm:px-0 gap-3.5 lg:gap-5"
          >
            {recommendedProducts.map((product) => (
              <ProductCard
                key={product.id}
                id={product.id}
                size="sm"
                title={product.title}
                price={product.price}
                originalPrice={product.originalPrice}
                unit={product.weightLabel}
                image={product.image}
                imageFit="contain"
                imageWrapperClassName="bg-[#EEF3E4]"
                imageFade={false}
                href={product.href}
                actionMode="button"
                actionPlacement="below"
                quantity={
                  quantitiesById[product.variantId ?? product.id] ?? 0
                }
                onQuantityChange={(next) => {
                  setItemQuantity(
                    {
                      id: product.variantId ?? product.id,
                      productId: product.id,
                      variantId: product.variantId,
                      sku: product.sku,
                      maxStock: product.maxStock,
                      title: product.title,
                      weightLabel: product.weightLabel,
                      unitPrice: product.price,
                      image: product.image,
                      href: product.href,
                    },
                    next,
                  );
                }}
                footerSlot={<StarRating rating={product.rating} />}
                align="center"
                className="w-[210px] sm:w-[235px] lg:w-[calc((100%-60px)/4)] shrink-0 snap-start"
              />
            ))}
          </HorizontalScrollTrack>
        </section>
      </main>
    </>
  );
}
