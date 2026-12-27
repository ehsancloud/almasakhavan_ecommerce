"use client";

import Image from "next/image";
import { useState } from "react";
import { LOGO_MARK_SRC } from "@/config/brand";
import {
  Badge,
  Button,
  CartIcon,
  FlameIcon,
  Price,
  ProductCard,
} from "@/components";

const COLOR_TOKENS = [
  { name: "سبز اصلی", hex: "#26750F", bgClass: "bg-brand-primary" },
  { name: "سبز تیره", hex: "#174615", bgClass: "bg-brand-dark" },
  { name: "سبز روشن", hex: "#D7F0BA", bgClass: "bg-brand-light" },
  { name: "سطح روشن", hex: "#F2F8E4", bgClass: "bg-surface-light border border-brand-primary/10" },
  { name: "متن اصلی", hex: "#1A211C", bgClass: "bg-text-primary" },
  { name: "متن کم‌رنگ", hex: "#6B756D", bgClass: "bg-text-muted" },
];

const DEMO_PRODUCTS = [
  {
    id: 1,
    title: "برنج صدری",
    subtitle: "دانه‌های کشیده و خوش‌عطر",
    price: 336000,
    badge: { label: "تخفیف ویژه", variant: "green" as const },
  },
  {
    id: 2,
    title: "برنج ایرانی درجه یک",
    subtitle: "پخت یکدست و عطر دلپذیر",
    price: 320000,
    badge: { label: "انتخاب محبوب", variant: "green" as const },
  },
  {
    id: 3,
    title: "برنج هاشمی ممتاز",
    subtitle: "کیفیت برتر، انتخاب بهتر",
    price: 324000,
    originalPrice: 365000,
    badge: { label: "تخفیف ویژه", variant: "green" as const },
  },
  {
    id: 4,
    title: "برنج طارم هاشمی",
    subtitle: "عطر دلنشین و کیفیت بی‌نظیر",
    price: 331500,
    badge: {
      label: "پرفروش‌ترین",
      variant: "green" as const,
      icon: "flame" as const,
    },
  },
];

export function DesignSystemPreview() {
  const [quantities, setQuantities] = useState<Record<number, number>>({
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    101: 1,
    102: 2,
  });

  const updateQty = (id: number, delta: number) => {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(0, (prev[id] ?? 0) + delta),
    }));
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-10 sm:px-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-primary/10 pb-6">
        <div className="flex items-center gap-3.5">
          <Image
            src={LOGO_MARK_SRC}
            alt="لوگوی الماس خاوان"
            width={44}
            height={44}
            className="h-11 w-11 object-contain"
            preload
          />
          <div>
            <h1 className="text-2xl font-bold text-brand-dark sm:text-3xl">
              سیستم طراحی و کامپوننت‌های پایه
            </h1>
            <p className="text-sm text-text-muted">
              پیش‌نمایش رنگ‌ها، تایپوگرافی مدام، دکمه‌ها، نشان‌ها و کارت محصول
            </p>
          </div>
        </div>
        <Badge variant="surface" size="md">
          Tokens / Components
        </Badge>
      </header>

      {/* Color & Typography Tokens */}
      <section className="flex flex-col gap-5">
        <div className="flex items-center justify-between border-b border-brand-primary/10 pb-2.5">
          <h2 className="text-xl font-bold text-brand-dark">رنگ و تایپوگرافی</h2>
          <span className="text-xs text-text-muted" dir="ltr">
            Tokens / Modam
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {COLOR_TOKENS.map((token) => (
            <div key={token.hex} className="flex flex-col gap-2">
              <div className={`h-16 w-full rounded-2xl ${token.bgClass}`} />
              <div className="flex items-center justify-between px-1">
                <span className="text-sm font-bold text-text-primary">
                  {token.name}
                </span>
                <span className="text-xs text-text-muted" dir="ltr">
                  {token.hex}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4 rounded-2xl bg-surface-card p-5 border border-border-subtle">
          <p className="text-base sm:text-xl text-text-primary">
            متن / Modam Regular 24
          </p>
          <p className="text-2xl sm:text-4xl font-bold text-brand-dark">
            عنوان / Modam Bold 48
          </p>
        </div>
      </section>

      {/* Product Cards (Default Variant) */}
      <section className="flex flex-col gap-5">
        <div className="flex items-center justify-between border-b border-brand-primary/10 pb-2.5">
          <h2 className="text-xl font-bold text-brand-dark">کارت محصول (حالت پیش‌فرض)</h2>
          <span className="text-xs text-text-muted" dir="ltr">
            Product / Card
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {DEMO_PRODUCTS.map((product) => (
            <ProductCard
              key={product.id}
              title={product.title}
              subtitle={product.subtitle}
              price={product.price}
              originalPrice={product.originalPrice}
              badge={product.badge}
              quantity={quantities[product.id] ?? 0}
              onAddToCart={() => updateQty(product.id, 1)}
              onIncrease={() => updateQty(product.id, 1)}
              onDecrease={() => updateQty(product.id, -1)}
            />
          ))}
        </div>
      </section>

      {/* Configurable Product Card Modes */}
      <section className="flex flex-col gap-5">
        <div className="flex items-center justify-between border-b border-brand-primary/10 pb-2.5">
          <h2 className="text-xl font-bold text-brand-dark">
            تنوع‌های قابل تنظیم کارت محصول
          </h2>
          <span className="text-xs text-text-muted" dir="ltr">
            Variants &amp; Layouts
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <ProductCard
            title="برنج طارم هاشمی (حالت تعداد)"
            subtitle="قابلیت تغییر تعداد مستقیم روی کارت"
            price={331500}
            originalPrice={380000}
            showDiscountBadge
            unit="۵ کیلوگرم"
            badge={{ label: "پرفروش‌ترین", variant: "green", icon: "flame" }}
            actionMode="quantity"
            quantity={quantities[101] ?? 1}
            onIncrease={() => updateQty(101, 1)}
            onDecrease={() => updateQty(101, -1)}
          />

          <ProductCard
            title="برنج هاشمی ممتاز (دکمه کامل)"
            subtitle="نمایش دکمه متنی تمام‌عرض در پایین کارت"
            price={324000}
            variant="outlined"
            badge={{ label: "انتخاب محبوب", variant: "surface" }}
            actionMode="button"
            actionPlacement="below"
          />

          <ProductCard
            title="برنج دمسیاه گیلان (ناموجود)"
            subtitle="نمایش خودکار وضعیت ناموجود و دکمه غیرفعال"
            price={390000}
            inStock={false}
            actionMode="button"
            actionPlacement="below"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <ProductCard
            layout="horizontal"
            title="برنج صدری (چیدمان افقی)"
            subtitle="مناسب سبد خرید، جستجو و سایدبار"
            price={336000}
            originalPrice={390000}
            showDiscountBadge
            badge={{ label: "تخفیف ویژه", variant: "rose" }}
            actionMode="quantity"
            quantity={quantities[102] ?? 2}
            onIncrease={() => updateQty(102, 1)}
            onDecrease={() => updateQty(102, -1)}
          />

          <ProductCard
            layout="horizontal"
            variant="flat"
            title="برنج ایرانی درجه یک"
            subtitle="چیدمان افقی با پس‌زمینه سطح روشن"
            price={320000}
            badge={{ label: "انتخاب محبوب", variant: "green" }}
            actionMode="icon"
          />
        </div>
      </section>

      {/* Buttons, Badges & Price */}
      <section className="flex flex-col gap-5 pb-6">
        <div className="flex items-center justify-between border-b border-brand-primary/10 pb-2.5">
          <h2 className="text-xl font-bold text-brand-dark">
            دکمه‌ها، نشان‌ها و قیمت
          </h2>
          <span className="text-xs text-text-muted" dir="ltr">
            Button · Badge · Price
          </span>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Buttons */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">افزودن به سبد خرید</Button>
              <Button variant="outline">افزودن به سبد خرید</Button>
              <Button variant="primary" disabled>
                افزودن به سبد خرید
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" startIcon={<CartIcon className="h-4 w-4" />}>
                افزودن به سبد خرید
              </Button>
              <Button variant="dark">افزودن به سبد خرید</Button>
              <Button variant="soft">مشاهده محصولات</Button>
              <Button variant="primary" size="icon-pill" aria-label="سبد خرید">
                <CartIcon className="h-5 w-5" />
              </Button>
            </div>
          </div>

          {/* Badges */}
          <div className="flex flex-wrap items-start content-start gap-3 lg:col-span-5">
            <Badge variant="green" size="md">
              انتخاب محبوب
            </Badge>
            <Badge variant="rose" size="md">
              تخفیف ویژه
            </Badge>
            <Badge
              variant="green"
              size="md"
              icon={<FlameIcon className="h-4 w-4" />}
            >
              پرفروش‌ترین
            </Badge>
            <Badge variant="discount" size="md">
              ۱۲٪
            </Badge>
          </div>
        </div>

        {/* Prices */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="rounded-2xl bg-surface-card px-6 py-4 shadow-card border border-border-subtle">
            <Price amount={331500} size="lg" />
          </div>
          <div className="rounded-2xl bg-surface-card px-6 py-4 shadow-card border border-border-subtle">
            <Price
              amount={331500}
              originalPrice={380000}
              showDiscountBadge
              discountPercent={12}
              size="lg"
            />
          </div>
        </div>
      </section>
    </main>
  );
}
