import type { ReactNode } from "react";
import { formatAdminNumber } from "@/lib/in-store/format";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";

export type InStoreStatVariant = "green" | "blue" | "amber" | "purple";

const VARIANT_CLASSES: Record<
  InStoreStatVariant,
  { card: string; iconWrap: string; value: string }
> = {
  green: {
    card: "border-brand-primary/15 bg-surface-card",
    iconWrap: "bg-brand-light text-brand-dark",
    value: "text-brand-dark",
  },
  blue: {
    card: "border-info-text/15 bg-surface-card",
    iconWrap: "bg-info-soft text-info-text",
    value: "text-info-text",
  },
  amber: {
    card: "border-warning-text/15 bg-surface-card",
    iconWrap: "bg-warning-soft text-warning-text",
    value: "text-warning-text",
  },
  purple: {
    card: "border-accent-purple-text/15 bg-surface-card",
    iconWrap: "bg-accent-purple-soft text-accent-purple-text",
    value: "text-accent-purple-text",
  },
};

export interface InStoreStatCardProps {
  title: string;
  value: number | string;
  /** Unit caption underneath the number (e.g. "تومان", "فقره", "فاکتور", "نفر"). */
  unit: string;
  /** Optional compact dashboard-only growth pill (e.g. "رشد ۱۲٪"). */
  growthLabel?: string;
  /** Visual tone of the optional growth pill. */
  growthTone?: "positive" | "warning";
  variant?: InStoreStatVariant;
  icon?: ReactNode;
  className?: string;
}

/**
 * In-store KPI card: title, large Persian figure, and unit subtitle.
 * Intentionally excludes progress bars and monthly growth sentences.
 */
export function InStoreStatCard({
  title,
  value,
  unit,
  growthLabel,
  growthTone = "positive",
  variant = "green",
  icon,
  className,
}: InStoreStatCardProps) {
  const styles = VARIANT_CLASSES[variant];
  const displayValue = typeof value === "number" ? formatAdminNumber(value) : value;

  return (
    <article
      className={cn(
        "flex flex-col gap-2.5 rounded-[22px] border p-4 shadow-card sm:p-5",
        styles.card,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="truncate text-xs font-bold text-text-muted">{title}</p>
        {icon && (
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
              styles.iconWrap,
            )}
          >
            {icon}
          </span>
        )}
      </div>

      <p
        className={cn(
          "text-2xl font-bold leading-none proportional-nums sm:text-[26px]",
          styles.value,
        )}
      >
        {displayValue}
      </p>

      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold text-text-muted">{unit}</p>
        {!IS_LIVE_API && growthLabel && (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums",
              growthTone === "warning"
                ? "bg-warning-soft text-warning-text"
                : "bg-surface-light text-brand-primary",
            )}
          >
            {growthLabel}
          </span>
        )}
      </div>
    </article>
  );
}
