"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { useCarouselAutoplay } from "@/components/ui/use-carousel-autoplay";

export interface HorizontalScrollTrackProps {
  children: ReactNode;
  trackClassName?: string;
  desktopControls?: "always" | "overflow" | "none";
  /** Shows prev/next arrow buttons under the track on mobile. */
  mobileControls?: boolean;
  /** Changing this value resets the horizontal scroll position to the start. */
  resetKey?: string | number;
  /** Auto-advance one page every 4s, looping to the start. Default true. */
  autoplay?: boolean;
  className?: string;
}

/**
 * RTL-aware horizontal scroll track with native swipe + scroll snapping,
 * desktop edge arrow controls and mobile arrow buttons.
 */
export function HorizontalScrollTrack({
  children,
  trackClassName,
  desktopControls = "overflow",
  mobileControls = false,
  resetKey,
  autoplay = true,
  className,
}: HorizontalScrollTrackProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollStart, setCanScrollStart] = useState(false);
  const [canScrollEnd, setCanScrollEnd] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const offset = Math.abs(el.scrollLeft);

    setCanScrollStart(offset > 8);
    setCanScrollEnd(maxScroll > 8 && offset < maxScroll - 8);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    updateScrollState();
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(el);
    el.addEventListener("scroll", updateScrollState, { passive: true });

    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", updateScrollState);
    };
  }, [updateScrollState]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ left: 0, behavior: "auto" });
    updateScrollState();
  }, [resetKey, updateScrollState]);

  const scrollByDirection = useCallback((direction: "prev" | "next") => {
    const el = scrollRef.current;
    if (!el) return;

    const distance = Math.max(260, Math.round(el.clientWidth * 0.72));
    // In RTL, forward ("next") moves left (negative scrollLeft).
    el.scrollBy({
      left: direction === "next" ? -distance : distance,
      behavior: "smooth",
    });
  }, []);

  const advance = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll <= 8) return;
    if (Math.abs(el.scrollLeft) >= maxScroll - 8) {
      // Loop back to the start (RTL start is scrollLeft 0).
      el.scrollTo({ left: 0, behavior: "smooth" });
    } else {
      scrollByDirection("next");
    }
  }, [scrollByDirection]);

  const { handlers, restart } = useCarouselAutoplay(advance, autoplay);

  const manualScroll = (direction: "prev" | "next") => {
    scrollByDirection(direction);
    restart();
  };

  const hasOverflow = canScrollStart || canScrollEnd;
  const showDesktopArrows =
    desktopControls === "always" || (desktopControls === "overflow" && hasOverflow);
  const showMobileArrows = mobileControls && hasOverflow;

  return (
    <div className={cn("relative", className)} {...handlers}>
      <div
        ref={scrollRef}
        className={cn(
          "flex snap-x snap-mandatory scroll-smooth overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          trackClassName,
        )}
      >
        {children}
      </div>

      {/* Desktop Arrow Controls */}
      {showDesktopArrows && (
        <>
          <button
            type="button"
            disabled={!canScrollStart}
            aria-label="مشاهده کارت‌های قبلی"
            onClick={() => manualScroll("prev")}
            className={cn(
              "absolute -start-4 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-brand-primary/15 bg-white/95 text-brand-dark shadow-card backdrop-blur-sm transition-all duration-200 hover:bg-brand-primary hover:text-white lg:flex",
              !canScrollStart && "pointer-events-none opacity-0",
            )}
          >
            <ChevronRightIcon className="h-5 w-5" />
          </button>

          <button
            type="button"
            disabled={!canScrollEnd}
            aria-label="مشاهده کارت‌های بعدی"
            onClick={() => manualScroll("next")}
            className={cn(
              "absolute -end-4 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-brand-primary/15 bg-white/95 text-brand-dark shadow-card backdrop-blur-sm transition-all duration-200 hover:bg-brand-primary hover:text-white lg:flex",
              !canScrollEnd && "pointer-events-none opacity-0",
            )}
          >
            <ChevronLeftIcon className="h-5 w-5" />
          </button>
        </>
      )}

      {/* Mobile Arrow Controls */}
      {showMobileArrows && (
        <div className="mt-1 flex items-center justify-center gap-2 lg:hidden">
          <button
            type="button"
            aria-label="مشاهده کارت‌های قبلی"
            disabled={!canScrollStart}
            onClick={() => manualScroll("prev")}
            className={cn(
              "flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-brand-primary/15 bg-white text-brand-dark shadow-xs transition-all duration-200 active:scale-95",
              !canScrollStart && "pointer-events-none opacity-35",
            )}
          >
            <ChevronRightIcon className="h-4 w-4" />
          </button>

          <button
            type="button"
            aria-label="مشاهده کارت‌های بعدی"
            disabled={!canScrollEnd}
            onClick={() => manualScroll("next")}
            className={cn(
              "flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-brand-primary/15 bg-white text-brand-dark shadow-xs transition-all duration-200 active:scale-95",
              !canScrollEnd && "pointer-events-none opacity-35",
            )}
          >
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

