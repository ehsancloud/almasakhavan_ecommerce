"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";
import {
  CAROUSEL_AUTOPLAY_MS,
  useCarouselAutoplay,
} from "@/components/ui/use-carousel-autoplay";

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
 * Rounded top banner slider for the Products page across both desktop and
 * mobile. Slides crossfade with a gentle RTL slide (the next banner enters
 * from the left, the previous one leaves to the right); all slides stay
 * mounted and preloaded so a change never flashes or shifts layout. The
 * active dot morphs into a line whose fill progresses over the autoplay
 * interval like Instagram stories — it freezes while autoplay is paused
 * (hover/focus/touch) and resumes from the same point.
 */
export function ProductsBanner({
  slides = BANNER_SLIDES,
  className,
}: ProductsBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const { handlers, restart, paused, reducedMotion, restartTick } =
    useCarouselAutoplay(
      () => setActiveIndex((index) => (index + 1) % slides.length),
      slides.length > 1,
    );

  return (
    <section className={cn("w-full", className)} {...handlers}>
      <div className="relative aspect-[1899/512] w-full overflow-hidden rounded-[18px] sm:rounded-[26px] lg:rounded-[30px] bg-[#E8F1D5] shadow-card">
        {slides.map((slide, index) => {
          const isActive = index === activeIndex;
          return (
            <Link
              key={slide.id}
              href={slide.href}
              aria-hidden={!isActive}
              tabIndex={isActive ? undefined : -1}
              className={cn(
                "absolute inset-0 block h-full w-full",
                "transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                isActive
                  ? "z-[1] translate-x-0 opacity-100"
                  : cn(
                      "pointer-events-none opacity-0",
                      // RTL flow: upcoming slides wait on the left,
                      // already-shown slides rest on the right.
                      index > activeIndex ? "-translate-x-10" : "translate-x-10",
                    ),
              )}
            >
              <Image
                src={slide.image}
                alt={isActive ? slide.alt : ""}
                fill
                sizes="(max-width: 1360px) 100vw, 1280px"
                preload
                className="object-cover"
              />
            </Link>
          );
        })}

        {slides.length > 1 && (
          <div
            aria-label="اسلایدر بنر محصولات"
            className="absolute inset-x-0 bottom-2 sm:bottom-3.5 z-10 flex items-center justify-center gap-1.5 sm:gap-2"
          >
            {slides.map((slide, index) => {
              const isActive = index === activeIndex;
              const isCompleted = index < activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`نمایش بنر ${index + 1}`}
                  aria-current={isActive ? "true" : undefined}
                  onClick={() => {
                    setActiveIndex(index);
                    restart();
                  }}
                  className={cn(
                    "relative h-1.5 sm:h-2 overflow-hidden rounded-full transition-all duration-300 cursor-pointer",
                    isActive
                      ? "w-5 sm:w-7 bg-white/35 shadow-xs"
                      : isCompleted
                        ? "w-1.5 sm:w-2 bg-white hover:bg-white/80"
                        : "w-1.5 sm:w-2 border border-white/80 bg-white/30 hover:bg-white/60",
                  )}
                >
                  {isActive && (
                    <span
                      // Remount on every slide change / manual restart so
                      // the fill always starts from zero with the timer.
                      key={`${activeIndex}-${restartTick}`}
                      aria-hidden
                      className="banner-progress-fill absolute inset-y-0 start-0 rounded-full bg-white"
                      style={{
                        animationDuration: `${CAROUSEL_AUTOPLAY_MS}ms`,
                        animationPlayState:
                          paused || reducedMotion ? "paused" : "running",
                        // No autoplay under reduced motion: show the line
                        // fully filled instead of a frozen empty track.
                        width: reducedMotion ? "100%" : undefined,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
