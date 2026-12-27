"use client";

import { PRICE_MAX, PRICE_MIN, PRICE_STEP } from "@/data/products";
import { cn } from "@/lib/cn";
import { formatPrice } from "@/lib/format";

export interface PriceRangeSliderProps {
  min?: number;
  max?: number;
  step?: number;
  value: [number, number];
  onChange: (nextValue: [number, number]) => void;
  className?: string;
}

/**
 * Interactive dual-handle price range slider with Persian numeral pill readouts.
 */
export function PriceRangeSlider({
  min = PRICE_MIN,
  max = PRICE_MAX,
  step = PRICE_STEP,
  value,
  onChange,
  className,
}: PriceRangeSliderProps) {
  const [minVal, maxVal] = value;
  const span = max - min;
  const minPercent = ((minVal - min) / span) * 100;
  const maxPercent = ((maxVal - min) / span) * 100;

  const handleMinChange = (nextRaw: number) => {
    const clamped = Math.min(nextRaw, maxVal - step);
    onChange([Math.max(min, clamped), maxVal]);
  };

  const handleMaxChange = (nextRaw: number) => {
    const clamped = Math.max(nextRaw, minVal + step);
    onChange([minVal, Math.min(max, clamped)]);
  };

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {/* LTR slider geometry keeps min thumb on left and max thumb on right reliably */}
      <div dir="ltr" className="relative flex h-6 items-center">
        <div className="h-1 w-full rounded-full bg-brand-primary/20" />
        <div
          className="absolute h-1 rounded-full bg-brand-primary"
          style={{
            left: `${minPercent}%`,
            width: `${Math.max(0, maxPercent - minPercent)}%`,
          }}
        />

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={minVal}
          aria-label="حداقل قیمت"
          onChange={(e) => handleMinChange(Number(e.target.value))}
          className="price-range-input absolute inset-0 z-10 w-full"
        />

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={maxVal}
          aria-label="حداکثر قیمت"
          onChange={(e) => handleMaxChange(Number(e.target.value))}
          className="price-range-input absolute inset-0 z-20 w-full"
        />
      </div>

      <div dir="ltr" className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-[74px] items-center justify-center rounded-full border border-border-subtle bg-background px-2.5 py-1 text-xs font-bold text-text-primary tabular-nums">
          {formatPrice(minVal)}
        </span>
        <span className="inline-flex min-w-[74px] items-center justify-center rounded-full border border-border-subtle bg-background px-2.5 py-1 text-xs font-bold text-text-primary tabular-nums">
          {formatPrice(maxVal)}
        </span>
      </div>
    </div>
  );
}
