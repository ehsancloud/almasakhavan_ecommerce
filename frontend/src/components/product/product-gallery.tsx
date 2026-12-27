"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@/components/icons";
import { cn } from "@/lib/cn";
import { toPersianDigits } from "@/lib/format";
import { PRODUCT_PLACEHOLDER_SRC } from "@/config/brand";

export interface ProductGalleryProps {
  title: string;
  images: string[];
  className?: string;
}

const FALLBACK_IMAGE = PRODUCT_PLACEHOLDER_SRC;
/** Horizontal travel (px) that counts as a swipe rather than a tap. */
const SWIPE_THRESHOLD = 42;

function isCutoutAsset(src: string) {
  return src.endsWith(".png") || src.endsWith(".svg");
}

/**
 * Product image gallery: sliding main image (RTL-aware swipe + keyboard),
 * counter, dots and a scrollable thumbnail strip.
 *
 * RTL direction: the sequence flows right-to-left, so the *next* image
 * sits to the LEFT of the current one. Dragging/swiping RIGHT pulls it
 * into view (= next), swiping LEFT goes back (= previous) — matching the
 * arrows (next = left arrow on the left edge) and ArrowLeft = next.
 */
export function ProductGallery({
  title,
  images,
  className,
}: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<ReadonlySet<string>>(new Set());
  const dragStart = useRef<{ x: number; y: number; pointerId: number } | null>(
    null,
  );
  const thumbsRef = useRef<HTMLDivElement | null>(null);

  // New product / new image set: start from the primary image again.
  const imagesKey = images.join("\n");
  const [prevImagesKey, setPrevImagesKey] = useState(imagesKey);
  if (prevImagesKey !== imagesKey) {
    setPrevImagesKey(imagesKey);
    setActiveIndex(0);
    setFailedSrcs(new Set());
  }

  const count = images.length;
  const safeIndex = count === 0 ? 0 : Math.min(activeIndex, count - 1);
  const hasMultiple = count > 1;

  const goTo = useCallback(
    (index: number) => {
      if (count === 0) return;
      setActiveIndex(((index % count) + count) % count);
    },
    [count],
  );
  const goNext = useCallback(() => goTo(safeIndex + 1), [goTo, safeIndex]);
  const goPrev = useCallback(() => goTo(safeIndex - 1), [goTo, safeIndex]);

  // Keep the active thumbnail visible inside its own strip (never scrolls
  // the page: only the strip's scrollLeft is adjusted).
  useEffect(() => {
    const strip = thumbsRef.current;
    const thumb = strip?.children[safeIndex] as HTMLElement | undefined;
    if (!strip || !thumb) return;
    strip.scrollTo({
      left: thumb.offsetLeft - strip.clientWidth / 2 + thumb.clientWidth / 2,
      behavior: "smooth",
    });
  }, [safeIndex]);

  if (count === 0) {
    return (
      <div
        className={cn(
          "relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[22px] bg-[#EEF3E4] sm:aspect-[5/4]",
          className,
        )}
      >
        <Image
          src={FALLBACK_IMAGE}
          alt="بدون تصویر"
          width={320}
          height={240}
          unoptimized
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!hasMultiple || (event.pointerType === "mouse" && event.button !== 0)) return;
    dragStart.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
    setIsDragging(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    // Vertical intent wins: let the page scroll instead of dragging.
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 12) {
      dragStart.current = null;
      setIsDragging(false);
      setDragX(0);
      return;
    }
    setDragX(dx);
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    dragStart.current = null;
    setIsDragging(false);
    setDragX(0);
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) < SWIPE_THRESHOLD) return;
    // RTL: swipe right pulls the next image (on the left) into view.
    if (dx > 0) goNext();
    else goPrev();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!hasMultiple) return;
    // RTL: ArrowLeft points at the next image, ArrowRight at the previous.
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goNext();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goPrev();
    } else if (event.key === "Home") {
      event.preventDefault();
      goTo(0);
    } else if (event.key === "End") {
      event.preventDefault();
      goTo(count - 1);
    }
  };

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {/* Main Photo */}
      <div
        role="region"
        aria-roledescription="گالری تصاویر"
        aria-label={`تصاویر ${title}`}
        tabIndex={hasMultiple ? 0 : undefined}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={cn(
          "relative aspect-[4/3] w-full touch-pan-y overflow-hidden rounded-[22px] bg-[#EEF3E4] select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary sm:aspect-[5/4]",
          hasMultiple && (isDragging ? "cursor-grabbing" : "cursor-grab"),
        )}
      >
        {images.map((src, index) => {
          const failed = failedSrcs.has(src);
          const displaySrc = failed ? FALLBACK_IMAGE : src;
          return (
            <div
              key={`${src}-${index}`}
              aria-hidden={index !== safeIndex}
              className={cn(
                "absolute inset-0",
                !isDragging &&
                  "transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              )}
              style={{
                // RTL strip: next image waits at -100% (left), previous at +100%.
                transform: `translateX(calc(${(safeIndex - index) * 100}% + ${dragX}px))`,
              }}
            >
              <Image
                src={displaySrc}
                alt={index === safeIndex ? title : ""}
                fill
                sizes="(max-width: 1024px) 100vw, 560px"
                preload={index === 0}
                unoptimized={failed}
                draggable={false}
                onError={() =>
                  setFailedSrcs((prev) => new Set(prev).add(src))
                }
                className={cn(
                  failed || isCutoutAsset(displaySrc)
                    ? "object-contain p-5 mix-blend-multiply sm:p-7"
                    : "object-cover",
                )}
              />
            </div>
          );
        })}

        {hasMultiple && (
          <>
            {/* Prev / Next Arrows (RTL: prev on the right, next on the left) */}
            <button
              type="button"
              aria-label="تصویر قبلی"
              onClick={goPrev}
              onPointerDown={(event) => event.stopPropagation()}
              className="absolute top-1/2 start-3 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-brand-dark shadow-card transition-colors hover:bg-brand-primary hover:text-white cursor-pointer"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="تصویر بعدی"
              onClick={goNext}
              onPointerDown={(event) => event.stopPropagation()}
              className="absolute top-1/2 end-3 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-brand-dark shadow-card transition-colors hover:bg-brand-primary hover:text-white cursor-pointer"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </button>

            {/* Counter */}
            <span
              aria-live="polite"
              className="absolute bottom-3 end-3 z-10 rounded-full bg-brand-dark/70 px-2.5 py-1 text-[11px] font-bold text-white tabular-nums backdrop-blur-sm"
            >
              {toPersianDigits(safeIndex + 1)} از {toPersianDigits(count)}
            </span>

            {/* Dots */}
            <div className="absolute bottom-3.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5">
              {images.map((src, index) => (
                <button
                  key={`dot-${src}-${index}`}
                  type="button"
                  aria-label={`نمایش تصویر ${toPersianDigits(index + 1)}`}
                  aria-current={index === safeIndex ? "true" : undefined}
                  onClick={() => goTo(index)}
                  onPointerDown={(event) => event.stopPropagation()}
                  className={cn(
                    "h-2 rounded-full shadow-card transition-all duration-300 cursor-pointer",
                    index === safeIndex
                      ? "w-6 bg-brand-primary"
                      : "w-2 bg-white/85 hover:bg-white",
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Thumbnails (horizontally scrollable) */}
      {hasMultiple && (
        <div
          ref={thumbsRef}
          className="flex snap-x gap-2.5 overflow-x-auto pb-1 sm:gap-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((src, index) => {
            const isActive = index === safeIndex;
            const displaySrc = failedSrcs.has(src) ? FALLBACK_IMAGE : src;
            return (
              <button
                key={`${src}-${index}`}
                type="button"
                aria-label={`نمایش تصویر ${toPersianDigits(index + 1)}`}
                aria-current={isActive ? "true" : undefined}
                onClick={() => goTo(index)}
                className={cn(
                  "relative aspect-[4/3] w-20 shrink-0 snap-start overflow-hidden rounded-[14px] border-2 bg-[#EEF3E4] transition-all cursor-pointer sm:w-24",
                  isActive
                    ? "border-brand-primary opacity-100 ring-2 ring-brand-primary/20"
                    : "border-transparent opacity-75 hover:opacity-100",
                )}
              >
                <Image
                  src={displaySrc}
                  alt=""
                  fill
                  sizes="120px"
                  unoptimized={failedSrcs.has(src)}
                  draggable={false}
                  className={cn(
                    isCutoutAsset(displaySrc)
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
