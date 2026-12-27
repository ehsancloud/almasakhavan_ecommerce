import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import {
  calculateDiscountPercent,
  formatPrice,
  toPersianDigits,
} from "@/lib/format";

export type PriceSize = "sm" | "md" | "lg";
export type PriceLayout = "stacked" | "inline";

const AMOUNT_SIZE_CLASSES: Record<PriceSize, string> = {
  sm: "text-[14px] sm:text-lg leading-none",
  md: "text-[22px] sm:text-2xl leading-none",
  lg: "text-2xl sm:text-[26px] leading-none",
};

const CURRENCY_SIZE_CLASSES: Record<PriceSize, string> = {
  sm: "text-[10px] sm:text-xs leading-none",
  md: "text-[15px] sm:text-base leading-none",
  lg: "text-base sm:text-[17px] leading-none",
};

const ORIGINAL_SIZE_CLASSES: Record<PriceSize, string> = {
  sm: "text-[11px]",
  md: "text-xs",
  lg: "text-[13px]",
};

export interface PriceProps {
  amount: number;
  originalPrice?: number;
  discountPercent?: number;
  showDiscountBadge?: boolean;
  currency?: string;
  prefix?: string;
  unit?: string;
  size?: PriceSize;
  layout?: PriceLayout;
  persianDigits?: boolean;
  className?: string;
  amountClassName?: string;
}

/**
 * Displays formatted product price with optional strikethrough original price and discount badge.
 */
export function Price({
  amount,
  originalPrice,
  discountPercent,
  showDiscountBadge = false,
  currency = "تومان",
  prefix,
  unit,
  size = "md",
  layout = "stacked",
  persianDigits = true,
  className,
  amountClassName,
}: PriceProps) {
  const hasOriginalPrice =
    originalPrice !== undefined && originalPrice > amount;

  // Compare-at vs price is authoritative; a passed percent is only a
  // fallback for prices shown without an original price.
  const resolvedDiscount = hasOriginalPrice
    ? calculateDiscountPercent(amount, originalPrice)
    : (discountPercent ?? null);

  const shouldShowDiscount =
    showDiscountBadge && resolvedDiscount !== null && resolvedDiscount > 0;

  return (
    <div
      className={cn(
        "inline-flex max-w-full flex-wrap items-center gap-2",
        className,
      )}
    >
      <div
        className={cn(
          "flex min-w-0 max-w-full",
          layout === "stacked"
            ? "flex-col items-start gap-1"
            : "flex-row flex-wrap items-baseline gap-2",
        )}
      >
        {hasOriginalPrice && (
          <span
            className={cn(
              "text-text-muted line-through decoration-text-muted/70 leading-tight tabular-nums whitespace-nowrap",
              ORIGINAL_SIZE_CLASSES[size],
            )}
          >
            {formatPrice(originalPrice, persianDigits)} {currency}
          </span>
        )}

        {/* With a unit (e.g. «/ ۵ کیلوگرم») the currency+unit move to their
            own line under the amount: inline, the suffix overflowed the
            price column and was clipped behind the cart/quantity capsule
            in both add and quantity states. Stacked it is always fully
            visible; the card reserves the height (priceMinHeight) so
            there is no layout shift between states. */}
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <div className="inline-flex items-baseline gap-1 whitespace-nowrap">
            {prefix && (
              <span className="text-[11px] font-bold text-text-muted">
                {prefix}
              </span>
            )}
            <span
              className={cn(
                "font-bold text-brand-primary tabular-nums",
                AMOUNT_SIZE_CLASSES[size],
                amountClassName,
              )}
            >
              {formatPrice(amount, persianDigits)}
            </span>
            {currency && !unit && (
              <span
                className={cn(
                  "font-normal text-text-muted",
                  CURRENCY_SIZE_CLASSES[size],
                )}
              >
                {currency}
              </span>
            )}
          </div>
          {unit && (
            <span className="whitespace-nowrap text-[11px] font-normal leading-tight text-text-muted">
              {currency ? `${currency} / ${unit}` : `/ ${unit}`}
            </span>
          )}
        </div>
      </div>

      {shouldShowDiscount && (
        <Badge variant="discount" size="xs" className="px-2.5 py-1 shrink-0 tabular-nums">
          {persianDigits
            ? `${toPersianDigits(resolvedDiscount)}٪`
            : `${resolvedDiscount}%`}
        </Badge>
      )}
    </div>
  );
}
