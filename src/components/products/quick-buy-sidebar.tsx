"use client";

import Image from "next/image";
import {
  ArrowLeftIcon,
  AwardIcon,
  BoltIcon,
  CheckIcon,
  LeafIcon,
  ScaleIcon,
  SproutIcon,
  TagIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { CatalogProduct } from "@/data/products";
import { cn } from "@/lib/cn";

export interface QuickBuySidebarProps {
  /** Undefined while the live catalog is loading or empty. */
  recommendedProduct?: CatalogProduct;
  onGuideClick?: () => void;
  className?: string;
}

const GUIDE_STEPS = [
  {
    id: "type",
    title: "چه محصولی علاقه دارید؟",
    description: "برنج، زعفران یا چای",
    icon: <SproutIcon className="h-5 w-5 text-brand-primary" />,
  },
  {
    id: "quality",
    title: "چه درجه کیفیتی می‌خواهید؟",
    description: "درجه یک یا اقتصادی",
    icon: <AwardIcon className="h-5 w-5 text-brand-primary" />,
  },
  {
    id: "weight",
    title: "چه مقدار نیاز دارید؟",
    description: "از ۱ گرم تا ۱۰ کیلوگرم",
    icon: <ScaleIcon className="h-5 w-5 text-brand-primary" />,
  },
  {
    id: "budget",
    title: "بودجه شما چقدر است؟",
    description: "از اقتصادی تا ممتاز",
    icon: <TagIcon className="h-5 w-5 text-brand-primary" />,
  },
];

/**
 * Sticky quick-buy guide sidebar with recommended product highlight.
 */
export function QuickBuySidebar({
  recommendedProduct,
  onGuideClick,
  className,
}: QuickBuySidebarProps) {
  return (
    <aside
      className={cn(
        "flex flex-col gap-5 rounded-[28px] border border-brand-primary/10 bg-[#E8F4D8] p-4 sm:p-5",
        className,
      )}
    >
      {/* Header */}
      <div className="text-center">
        <h2 className="inline-flex items-center justify-center gap-1.5 text-base sm:text-lg font-bold text-brand-dark">
          <BoltIcon className="h-5 w-5 text-brand-primary" />
          <span>راهنمای خرید فوری</span>
        </h2>
        <p className="mt-1 text-xs text-text-muted">
          در چند قدم، بهترین محصول را انتخاب کنید!
        </p>
      </div>

      {/* 4 Interactive Guide Steps */}
      <div className="flex flex-col divide-y divide-brand-primary/12">
        {GUIDE_STEPS.map((step) => (
          <button
            key={step.id}
            type="button"
            onClick={onGuideClick}
            className="flex items-start gap-3 py-3.5 text-start transition-opacity hover:opacity-80 cursor-pointer"
          >
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/85 shadow-xs">
              {step.icon}
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-[13px] font-bold text-brand-dark leading-snug">
                {step.title}
              </p>
              <p className="mt-0.5 text-[11px] text-text-muted leading-relaxed">
                {step.description}
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Recommended Product Card (hidden while loading/empty) */}
      {recommendedProduct ? (
      <div className="rounded-[22px] bg-[#CFE8B3] p-3.5 text-center">
        <p className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-brand-dark/85">
          <CheckIcon className="h-3.5 w-3.5 text-brand-primary" />
          <span>پیشنهاد به شما:</span>
        </p>

        <h3 className="mt-1 text-base font-bold text-brand-dark line-clamp-1">
          {recommendedProduct.title}
        </h3>
        <p className="mt-0.5 text-[11px] text-brand-dark/75">
          بهترین انتخاب برای خانواده‌ها
        </p>

        <div className="relative mx-auto mt-3 aspect-[4/3] w-full overflow-hidden rounded-[16px] bg-white/85">
          <Image
            src={recommendedProduct.image}
            alt={recommendedProduct.title}
            fill
            sizes="240px"
            className="object-contain p-2.5 mix-blend-multiply"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-2 end-2 flex h-7 w-7 items-center justify-center rounded-full bg-brand-light text-brand-primary shadow-xs"
          >
            <LeafIcon className="h-4 w-4" />
          </span>
        </div>

        <Button
          href={recommendedProduct.href}
          variant="primary"
          size="sm"
          fullWidth
          className="mt-3"
          endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
        >
          مشاهده محصول
        </Button>
      </div>
      ) : null}
    </aside>
  );
}
