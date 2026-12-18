"use client";

import Image from "next/image";
import { useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  HeartIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export interface ProductGalleryProps {
  title: string;
  images: string[];
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  className?: string;
}

function isCutoutAsset(src: string) {
  return src.endsWith(".png");
}

/**
 * Interactive product image gallery with prev/next arrows, wishlist toggle, and thumbnail selector.
 */
export function ProductGallery({
  title,
  images,
  isFavorite = false,
  onToggleFavorite,
  className,
}: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (images.length === 0) return null;

  const safeIndex = activeIndex % images.length;
  const activeImage = images[safeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % images.length);
  };

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {/* Main Photo */}
      <div className="relative aspect-[4/3] sm:aspect-[5/4] w-full overflow-hidden rounded-[22px] bg-[#EEF3E4]">
        <Image
          key={activeImage}
          src={activeImage}
          alt={title}
          fill
          sizes="(max-width: 1024px) 100vw, 560px"
          preload
          className={cn(
            "transition-opacity duration-300",
            isCutoutAsset(activeImage)
              ? "object-contain p-5 sm:p-7 mix-blend-multiply"
              : "object-cover",
          )}
        />

        {/* Wishlist Toggle */}
        {onToggleFavorite && (
          <div className="absolute top-3.5 end-3.5 z-10">
            <Button
              variant="glass"
              size="icon-sm"
              aria-label={
                isFavorite ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"
              }
              aria-pressed={isFavorite}
              onClick={onToggleFavorite}
              className={cn(
                "h-9 w-9",
                isFavorite
                  ? "border-rose-200 bg-white/95 text-rose-text hover:bg-white"
                  : "border-brand-primary/15 bg-white/85 text-brand-dark hover:bg-white",
              )}
            >
              <HeartIcon filled={isFavorite} className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Prev / Next Arrows */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="تصویر قبلی"
              onClick={handlePrev}
              className="absolute top-1/2 start-3 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-brand-dark shadow-card transition-colors hover:bg-brand-primary hover:text-white cursor-pointer"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              aria-label="تصویر بعدی"
              onClick={handleNext}
              className="absolute top-1/2 end-3 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-brand-dark shadow-card transition-colors hover:bg-brand-primary hover:text-white cursor-pointer"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnails */}
      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
          {images.map((src, index) => {
            const isActive = index === safeIndex;
            return (
              <button
                key={`${src}-${index}`}
                type="button"
                aria-label={`نمایش تصویر ${index + 1}`}
                aria-current={isActive ? "true" : undefined}
                onClick={() => setActiveIndex(index)}
                className={cn(
                  "relative aspect-[4/3] overflow-hidden rounded-[14px] bg-[#EEF3E4] border-2 transition-all cursor-pointer",
                  isActive
                    ? "border-brand-primary ring-2 ring-brand-primary/20 opacity-100"
                    : "border-transparent opacity-75 hover:opacity-100",
                )}
              >
                <Image
                  src={src}
                  alt={`${title} - تصویر ${index + 1}`}
                  fill
                  sizes="140px"
                  className={cn(
                    isCutoutAsset(src)
                      ? "object-contain p-1.5 mix-blend-multiply"
                      : "object-cover",
                  )}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
