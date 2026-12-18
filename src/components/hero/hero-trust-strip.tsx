import type { ReactNode } from "react";
import {
  HeadsetIcon,
  ShieldCheckIcon,
  SproutIcon,
  TruckIcon,
} from "@/components/icons";
import { cn } from "@/lib/cn";

export interface TrustFeatureItem {
  id: string;
  label: string;
  icon: ReactNode;
}

const DEFAULT_TRUST_ITEMS: TrustFeatureItem[] = [
  {
    id: "support",
    label: "پشتیبانی واقعی",
    icon: <HeadsetIcon className="h-5 w-5 sm:h-6 sm:w-6 text-brand-primary" />,
  },
  {
    id: "delivery",
    label: "ارسال سریع",
    icon: <TruckIcon className="h-5 w-5 sm:h-6 sm:w-6 text-brand-primary" />,
  },
  {
    id: "quality",
    label: "تضمین کیفیت",
    icon: <ShieldCheckIcon className="h-5 w-5 sm:h-6 sm:w-6 text-brand-primary" />,
  },
];

export interface HeroTrustStripProps {
  items?: TrustFeatureItem[];
  className?: string;
}

/**
 * Frosted three-column value proposition strip for the Hero section.
 */
export function HeroTrustStrip({
  items = DEFAULT_TRUST_ITEMS,
  className,
}: HeroTrustStripProps) {
  return (
    <div
      className={cn(
        "flex items-center rounded-[24px] border border-white/70 bg-[#F2F8E4]/92 px-2 sm:px-5 py-3.5 shadow-[0_12px_30px_rgba(23,70,21,0.1)] backdrop-blur-md",
        className,
      )}
    >
      <div className="grid w-full grid-cols-3 [&>*:not(:last-child)]:border-e [&>*:not(:last-child)]:border-brand-primary/15">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col items-center justify-center gap-1.5 px-1.5 sm:px-3 text-center"
          >
            <span className="inline-flex shrink-0">{item.icon}</span>
            <span className="text-[11px] sm:text-xs font-bold text-text-primary whitespace-nowrap">
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface HeroQualityBadgeProps {
  titleLine1?: string;
  titleLine2?: string;
  subtitleLine1?: string;
  subtitleLine2?: string;
  className?: string;
}

/**
 * Dark green quality guarantee card positioned alongside the Hero trust strip.
 */
export function HeroQualityBadge({
  titleLine1 = "برنج ایرانی",
  titleLine2 = "با کیفیت ممتاز",
  subtitleLine1 = "خرید مطمئن",
  subtitleLine2 = "تضمین محصول",
  className,
}: HeroQualityBadgeProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[24px] bg-brand-dark/95 px-4 py-3.5 text-center text-white shadow-[0_12px_30px_rgba(23,70,21,0.16)] backdrop-blur-md border border-white/10",
        className,
      )}
    >
      <SproutIcon className="mb-1.5 h-5 w-5 text-brand-light" />
      <p className="text-xs sm:text-[13px] font-bold leading-snug">
        {titleLine1}
        <br />
        {titleLine2}
      </p>
      <p className="mt-1 text-[10px] sm:text-[11px] text-white/75 leading-tight">
        {subtitleLine1}
        <br />
        {subtitleLine2}
      </p>
    </div>
  );
}
