"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";

export interface ProductsBannerSlide {
  id: string;
  image: string;
  alt: string;
  href: string;
}

const BANNER_SLIDES: ProductsBannerSlide[] = [
  {
    id: "main-products",
    image: "/صفحه محصولات (2).jpeg",
    alt: "محصولات برنج الماس اخوان - کیفیت برتر، طعم اصیل",
    href: "#catalog-grid",
  },
  {
    id: "wholesale-banner",
    image: "/صفحه محصولات (1).jpeg",
    alt: "فروش عمده برنج - همکاری مطمئن برای کسب‌وکار شما",
    href: "/wholesale",
  },
];

export interface ProductsBannerProps {
  slides?: ProductsBannerSlide[];
  className?: string;
}

/**
 * Rounded top banner slider for the Products page across both desktop and mobile.
 */
export function ProductsBanner({
  slides = BANNER_SLIDES,
  className,
}: ProductsBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = slides[activeIndex % slides.length];

  return (
    <section className={cn("w-full", className)}>
      <div className="relative aspect-[1899/512] w-full overflow-hidden rounded-[18px] sm:rounded-[26px] lg:rounded-[30px] bg-[#E8F1D5] shadow-card">
        <Link href={current.href} className="block h-full w-full">
          <Image
            key={current.id}
            src={current.image}
            alt={current.alt}
            fill
            sizes="(max-width: 1360px) 100vw, 1280px"
            preload
            className="object-cover transition-opacity duration-300"
          />
        </Link>

        {slides.length > 1 && (
          <div
            aria-label="اسلایدر بنر محصولات"
            className="absolute inset-x-0 bottom-2 sm:bottom-3.5 z-10 flex items-center justify-center gap-1.5 sm:gap-2"
          >
            {slides.map((slide, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`نمایش بنر ${index + 1}`}
                  aria-current={isActive ? "true" : undefined}
                  onClick={() => setActiveIndex(index)}
                  className={cn(
                    "h-1.5 sm:h-2 rounded-full transition-all duration-300 cursor-pointer",
                    isActive
                      ? "w-5 sm:w-7 bg-white shadow-xs"
                      : "w-1.5 sm:w-2 border border-white/80 bg-white/30 hover:bg-white/60",
                  )}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
