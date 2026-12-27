"use client";

import Image, { type StaticImageData } from "next/image";
import Link, { type LinkProps } from "next/link";
import { useState, type ReactNode } from "react";
import {
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FlameIcon,
  LeafIcon,
} from "@/components/icons";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

export interface HeroFeaturedProduct {
  id: string | number;
  title: string;
  description: string;
  image?: string | StaticImageData | null;
  href?: LinkProps["href"];
  badgeLabel?: string;
  badgeVariant?: BadgeVariant;
  badgeIcon?: ReactNode | "flame";
}

export const DEFAULT_HERO_PRODUCTS: HeroFeaturedProduct[] = [
  {
    id: "tarom-hashemi",
    title: "برنج طارم هاشمی",
    description: "عطر دلنشین و کیفیت بی‌نظیر از شالیزارهای شمال",
    image: "/دسته بندی (1).png",
    href: "/products",
    badgeLabel: "پرفروش‌ترین",
    badgeVariant: "green",
    badgeIcon: "flame",
  },
  {
    id: "sadri-domsiah",
    title: "برنج صدری دم‌سیاه",
    description: "دانه‌های کشیده و خوش‌پخت، محصول برگزیده گیلان",
    image: "/دسته بندی (3).png",
    href: "/products",
    badgeLabel: "انتخاب محبوب",
    badgeVariant: "green",
  },
  {
    id: "hashemi-momtaz",
    title: "برنج هاشمی ممتاز",
    description: "بوجاری‌شده، یکدست و سرشار از عطر اصیل ایرانی",
    image: "/دسته بندی (2).png",
    href: "/products",
    badgeLabel: "تخفیف ویژه",
    badgeVariant: "green",
  },
];

export interface HeroProductCardProps {
  items?: HeroFeaturedProduct[];
  className?: string;
}

function RiceBowlFallback({ title }: { title: string }) {
  return (
    <div
      role="img"
      aria-label={title}
      className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-[#EDF5DF] via-[#DFECCB] to-[#C8DFA8]"
    >
      <svg
        viewBox="0 0 200 150"
        className="h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="riceGlow" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#E6EEDA" />
          </radialGradient>
        </defs>
        <ellipse cx="100" cy="120" rx="56" ry="12" fill="#174615" opacity="0.14" />
        <path
          d="M44 76c0 28 24 44 56 44s56-16 56-44H44Z"
          fill="#263329"
        />
        <ellipse cx="100" cy="76" rx="56" ry="11" fill="#3A4A3E" />
        <path
          d="M52 74c6-24 26-38 48-38s42 14 48 38c-16 7-80 7-96 0Z"
          fill="url(#riceGlow)"
        />
        <g fill="#FFFFFF" opacity="0.9">
          <ellipse cx="86" cy="54" rx="5" ry="2.2" transform="rotate(-18 86 54)" />
          <ellipse cx="104" cy="50" rx="5" ry="2.2" transform="rotate(14 104 50)" />
          <ellipse cx="115" cy="60" rx="5" ry="2.2" transform="rotate(-12 115 60)" />
          <ellipse cx="77" cy="64" rx="5" ry="2.2" transform="rotate(20 77 64)" />
          <ellipse cx="97" cy="63" rx="5" ry="2.2" transform="rotate(-8 97 63)" />
        </g>
        <path
          d="M100 39c-5-8-14-10-18-7 2 6 8 10 18 7Z"
          fill="#26750F"
        />
        <path
          d="M100 39c4-9 13-11 18-8-2 6-8 10-18 8Z"
          fill="#3E9423"
        />
        <path
          d="M100 39c-1-7 1-14 4-17 3 4 3 10-4 17Z"
          fill="#174615"
        />
      </svg>
    </div>
  );
}

/**
 * Frosted featured product slider card displayed inside the Hero section.
 */
export function HeroProductCard({
  items = DEFAULT_HERO_PRODUCTS,
  className,
}: HeroProductCardProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  if (items.length === 0) return null;

  const safeIndex = activeIndex % items.length;
  const current = items[safeIndex];
  const imageKey = String(current.id);
  const hasValidImage = Boolean(current.image) && !failedImages[imageKey];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % items.length);
  };

  const badgeIcon =
    current.badgeIcon === "flame" ? (
      <FlameIcon className="h-3.5 w-3.5" />
    ) : (
      current.badgeIcon
    );

  return (
    <div
      className={cn(
        "flex items-stretch gap-3.5 sm:gap-4 rounded-[28px] bg-[#F7FAEE]/95 p-3.5 sm:p-4 shadow-[0_14px_36px_rgba(23,70,21,0.12)] backdrop-blur-md border border-white/70",
        className,
      )}
    >
      {/* Product Thumbnail */}
      <div className="relative w-32 sm:w-44 aspect-[4/3] shrink-0 overflow-hidden rounded-[20px] bg-[#EEF3E4]">
        {hasValidImage && current.image ? (
          <Image
            src={current.image}
            alt={current.title}
            fill
            sizes="(max-width: 640px) 128px, 176px"
            onError={() =>
              setFailedImages((prev) => ({ ...prev, [imageKey]: true }))
            }
            className="object-contain p-2 mix-blend-multiply"
          />
        ) : (
          <RiceBowlFallback title={current.title} />
        )}

        <span
          aria-hidden="true"
          className="absolute bottom-2 end-2 flex h-7 w-7 items-center justify-center rounded-full bg-brand-light text-brand-primary shadow-xs"
        >
          <LeafIcon className="h-4 w-4" />
        </span>
      </div>

      {/* Product Details & Controls */}
      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div>
          {current.badgeLabel && (
            <Badge
              variant={current.badgeVariant ?? "green"}
              size="sm"
              icon={badgeIcon}
            >
              {current.badgeLabel}
            </Badge>
          )}

          <h3 className="mt-2 text-base sm:text-lg font-bold text-text-primary leading-snug line-clamp-1">
            {current.title}
          </h3>

          <p className="mt-1 text-xs text-text-muted leading-relaxed line-clamp-2">
            {current.description}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <Link
            href={current.href ?? "/products"}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-brand-primary transition-colors hover:text-brand-dark whitespace-nowrap"
          >
            <span>مشاهده جزئیات</span>
            <ArrowLeftIcon className="h-3.5 w-3.5" />
          </Link>

          {items.length > 1 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="محصول قبلی"
                onClick={handlePrev}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-brand-primary/10 bg-white text-brand-dark shadow-xs transition-colors hover:bg-brand-primary hover:text-white cursor-pointer"
              >
                <ChevronRightIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="محصول بعدی"
                onClick={handleNext}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-brand-primary/10 bg-white text-brand-dark shadow-xs transition-colors hover:bg-brand-primary hover:text-white cursor-pointer"
              >
                <ChevronLeftIcon className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
