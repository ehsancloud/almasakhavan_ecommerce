"use client";

import Link from "next/link";
import { ArrowLeftIcon, LeafIcon } from "@/components/icons";
import { Header } from "@/components/layout/header";
import { SearchBox } from "@/components/search/search-box";
import { Button } from "@/components/ui/button";
import { useCart } from "@/context/cart-context";
import { PRODUCT_CATEGORIES } from "@/data/home";
import { toPersianDigits } from "@/lib/format";

const QUICK_LINKS = [
  { label: "سبد خرید", href: "/cart" },
  { label: "وبلاگ", href: "/blog" },
  { label: "درباره ما", href: "/about" },
  { label: "تماس با ما", href: "/contact" },
];

/** 404 page body (used by app/not-found.tsx). */
export function NotFoundContent() {
  const { totalCount } = useCart();

  return (
    <>
      <Header activePath="" cartCount={totalCount} sticky />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-7 px-4 pt-[110px] pb-16 text-center sm:px-6 sm:pt-[140px] sm:pb-24">
        <div className="relative flex items-center justify-center" aria-hidden="true">
          <span className="select-none text-[96px] font-bold leading-none text-brand-primary/15 sm:text-[160px]">
            {toPersianDigits(404)}
          </span>
          <span className="absolute flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary text-white shadow-card sm:h-20 sm:w-20">
            <LeafIcon className="h-8 w-8 sm:h-10 sm:w-10" />
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-bold text-brand-dark sm:text-3xl">صفحه‌ی مورد نظر پیدا نشد</h1>
          <p className="text-xs leading-7 text-text-muted sm:text-sm">
            ممکن است آدرس را اشتباه وارد کرده باشید یا این صفحه دیگر وجود نداشته باشد.
            می‌توانید محصول مورد نظرتان را جست‌وجو کنید یا از لینک‌های زیر ادامه دهید.
          </p>
        </div>

        <SearchBox
          variant="inline"
          placeholder="جست‌وجوی محصولات…"
          className="mx-auto"
        />

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button href="/" size="md" endIcon={<ArrowLeftIcon className="h-4 w-4" />}>بازگشت به صفحه اصلی</Button>
          <Button href="/products" variant="outline" size="md">مشاهده محصولات</Button>
        </div>

        <nav aria-label="دسته‌بندی محصولات" className="flex flex-wrap items-center justify-center gap-2">
          {PRODUCT_CATEGORIES.map((category) => (
            <Link
              key={category.id}
              href={category.href}
              className="rounded-full bg-surface-light px-3.5 py-1.5 text-xs font-bold text-brand-dark transition-colors hover:bg-brand-light"
            >
              {category.title}
            </Link>
          ))}
        </nav>

        <nav aria-label="لینک‌های مفید" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-text-muted">
          {QUICK_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="font-bold transition-colors hover:text-brand-primary">
              {link.label}
            </Link>
          ))}
        </nav>
      </main>
    </>
  );
}
