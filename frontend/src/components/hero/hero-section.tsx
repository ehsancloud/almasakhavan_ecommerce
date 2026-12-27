"use client";

import { useRef, useState } from "react";
import type { HeroFeaturedProduct } from "@/components/hero/hero-product-card";
import {
  HeroSinceBadge,
  HeroSloganBox,
  type TrustFeatureItem,
} from "@/components/hero/hero-trust-strip";
import { ArrowLeftIcon, PauseIcon, PlayIcon } from "@/components/icons";
import { Header, type NavItem } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export interface HeroSectionProps {
  videoSrc?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
  /** @deprecated The hero product card was removed; kept for API compatibility. */
  featuredProducts?: HeroFeaturedProduct[];
  /** @deprecated The hero trust strip became the slogan box; kept for API compatibility. */
  trustItems?: TrustFeatureItem[];
  navItems?: NavItem[];
  activePath?: string;
  cartCount?: number;
  showHeader?: boolean;
  onSearchSubmit?: (query: string) => void;
  className?: string;
}

/**
 * Full-bleed responsive Hero: background video, headline + CTA, and compact slogan/since pills directly
 * under the CTA («سه نسل در مسیر اصالت و اعتماد» + «از سال ۱۳۰۵»).
 * The former bestseller product card, trust strip, bottom slogan boxes
 * floating rice-bowl visual and floating product drift are removed.
 */
export function HeroSection({
  videoSrc = "/hero.mp4",
  eyebrow = "برنج ایرانی، کیفیت ماندگار",
  title = "الماس اخوان",
  subtitle = "طعم اصیل برنج ایرانی",
  description = "تضمین کیفیت، عطر و طعم دلنشین از دل شالیزارهای سرسبز شمال ایران",
  ctaLabel = "مشاهده محصولات",
  ctaHref = "/products",
  navItems,
  activePath = "/",
  cartCount = 0,
  showHeader = true,
  onSearchSubmit,
  className,
}: HeroSectionProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);

  const toggleVideoPlayback = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      void video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  return (
    <section
      className={cn(
        "relative flex min-h-[780px] lg:min-h-[740px] xl:min-h-[800px] w-full flex-col justify-between overflow-hidden bg-[#E9F1DA]",
        className,
      )}
    >
      {/* Live Background Video */}
      <video
        ref={videoRef}
        src={videoSrc}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />

      {/* Foreground Content Container */}
      <div
        className={cn(
          "relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-between gap-8 px-4 pb-6 sm:px-6 sm:pb-8 lg:px-10",
          showHeader ? "pt-5 sm:pt-7" : "pt-24 sm:pt-28 lg:pt-28",
        )}
      >
        {/* Header */}
        {showHeader && (
          <Header
            navItems={navItems}
            activePath={activePath}
            cartCount={cartCount}
            sticky={false}
            onSearchSubmit={onSearchSubmit}
          />
        )}

        {/* Hero Headline & Actions (Positioned on the left open area away from the cottage) */}
        <div className="my-auto ms-auto flex w-full max-w-[460px] flex-col items-end text-end py-4 lg:py-6">
          <p className="text-sm sm:text-base lg:text-lg font-medium text-text-primary">
            {eyebrow}
          </p>

          <h1 className="mt-2 text-[44px] sm:text-[56px] lg:text-[66px] font-bold text-brand-dark leading-[1.12] tracking-tight">
            {title}
          </h1>

          <p className="mt-2 text-[26px] sm:text-[34px] lg:text-[40px] font-bold text-brand-dark leading-[1.22]">
            {subtitle}
          </p>

          <p className="mt-3.5 max-w-[340px] sm:max-w-[400px] text-sm sm:text-base lg:text-[17px] font-medium text-text-primary leading-relaxed">
            {description}
          </p>

          <div className="mt-7 flex items-center gap-3.5">
            <Button
              href={ctaHref}
              variant="primary"
              size="lg"
              className="h-12 sm:h-[52px] px-6 sm:px-7 text-sm sm:text-base shadow-[0_8px_22px_-4px_rgba(38,117,15,0.42)]"
            >
              <span className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/40">
                <ArrowLeftIcon className="h-4 w-4" />
              </span>
              <span>{ctaLabel}</span>
              <ArrowLeftIcon className="h-4 w-4 sm:hidden" />
            </Button>

            <button
              type="button"
              onClick={toggleVideoPlayback}
              aria-label={isPlaying ? "توقف ویدیوی پس‌زمینه" : "پخش ویدیوی پس‌زمینه"}
              title={isPlaying ? "توقف ویدیو" : "پخش ویدیو"}
              className="hidden sm:inline-flex h-12 w-12 sm:h-[52px] sm:w-[52px] items-center justify-center rounded-full bg-white/95 text-brand-dark shadow-card backdrop-blur-md transition-colors hover:bg-surface-light cursor-pointer"
            >
              {isPlaying ? (
                <PauseIcon className="h-[18px] w-[18px]" />
              ) : (
                <PlayIcon className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>

          {/* Slogan + since pills directly under the CTA row
              (reference design, Rubik 2026-12-27): wide cream slogan
              pill beside the dark green «از سال ۱۳۰۵» pill. In RTL the
              slogan renders first (right), the year pill at the left
              edge, matching the reference. */}
          <div className="mt-3.5 flex w-full items-center gap-2 sm:gap-2.5">
            <HeroSloganBox className="min-w-0 flex-1" />
            <HeroSinceBadge className="shrink-0" />
          </div>
        </div>
      </div>
    </section>
  );
}
