import type { ReactNode } from "react";
import { TrendingDownIcon, TrendingUpIcon } from "@/components/icons";
import { formatAdminNumber, formatPercent } from "@/lib/admin/format";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";

export type AdminStatTone = "primary" | "dark" | "info" | "warning" | "rose";

const TONE_MAP: Record<
  AdminStatTone,
  {
    cardBorder: string;
    iconWrap: string;
    barTrack: string;
    barFill: string;
  }
> = {
  primary: {
    cardBorder: "border-brand-primary/15",
    iconWrap: "bg-brand-light text-brand-dark",
    barTrack: "bg-surface-light",
    barFill: "bg-brand-primary",
  },
  dark: {
    cardBorder: "border-brand-dark/12",
    iconWrap: "bg-brand-dark text-white",
    barTrack: "bg-surface-light",
    barFill: "bg-brand-dark",
  },
  info: {
    cardBorder: "border-info-text/15",
    iconWrap: "bg-info-soft text-info-text",
    barTrack: "bg-info-soft/60",
    barFill: "bg-info-text",
  },
  warning: {
    cardBorder: "border-warning-text/15",
    iconWrap: "bg-warning-soft text-warning-text",
    barTrack: "bg-warning-soft/80",
    barFill: "bg-warning-text",
  },
  rose: {
    cardBorder: "border-rose-text/15",
    iconWrap: "bg-rose-soft text-rose-text",
    barTrack: "bg-rose-soft/75",
    barFill: "bg-rose-text",
  },
};

export interface AdminStatCardProps {
  title: string;
  /** Numeric value (formatted automatically in Persian digits) or pre-formatted Persian string. */
  value: number | string;
  /** Optional unit label displayed next to the value (e.g. "تومان"). */
  unit?: string;
  /** Percentage growth vs last month; negative numbers show a downward trend. */
  growthPercent?: number;
  /** Override growth caption. Defaults to "رشد X٪ نسبت به ماه قبل". */
  growthLabel?: string;
  icon: ReactNode;
  /** Progress bar percentage from 0 to 100. */
  progress?: number;
  tone?: AdminStatTone;
  className?: string;
}

/**
 * KPI stat card used in the 4-card grid at the top of list pages and dashboards.
 */
export function AdminStatCard({
  title,
  value,
  unit,
  growthPercent = 0,
  growthLabel,
  icon,
  progress = 68,
  tone = "primary",
  className,
}: AdminStatCardProps) {
  const styles = TONE_MAP[tone];
  const clampedProgress = Math.min(100, Math.max(0, progress));
  const isNegative = growthPercent < 0;
  const formattedValue = typeof value === "number" ? formatAdminNumber(value) : value;

  const resolvedGrowthText =
    growthLabel ??
    (growthPercent === 0
      ? "بدون تغییر نسبت به ماه قبل"
      : `${isNegative ? "کاهش" : "رشد"} ${formatPercent(growthPercent)} نسبت به ماه قبل`);

  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-[22px] border bg-surface-card p-4 shadow-card transition-shadow duration-200 hover:shadow-card-hover sm:p-5",
        styles.cardBorder,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-text-muted">{title}</p>
          {/* proportional-nums, not tabular: Modam's tnum centres the small
              Persian-zero glyph (۰) in a wide advance, so KPI zeros looked
              like a tiny dot. Same fix in InStoreStatCard + POS total. */}
          <p className="mt-2 flex flex-wrap items-baseline gap-1.5 text-2xl font-bold leading-none proportional-nums text-brand-dark sm:text-[26px]">
            <span>{formattedValue}</span>
            {unit && (
              <span className="text-[11px] font-normal text-text-muted">{unit}</span>
            )}
          </p>
        </div>

        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
            styles.iconWrap,
          )}
        >
          {icon}
        </span>
      </div>

      {/* Growth/progress figures are sample data — hidden against the live API */}
      {!IS_LIVE_API && (
        <>
      <div className="flex items-center gap-1.5 text-[11px] font-bold">
        {isNegative ? (
          <TrendingDownIcon className="h-3.5 w-3.5 shrink-0 text-rose-text" />
        ) : (
          <TrendingUpIcon
            className={cn(
              "h-3.5 w-3.5 shrink-0",
              growthPercent === 0 ? "text-text-muted" : "text-brand-primary",
            )}
          />
        )}
        <span
          className={cn(
            "truncate",
            isNegative
              ? "text-rose-text"
              : growthPercent === 0
                ? "text-text-muted"
                : "text-brand-primary",
          )}
        >
          {resolvedGrowthText}
        </span>
      </div>

      <div
        aria-hidden="true"
        className={cn("h-1.5 w-full overflow-hidden rounded-full", styles.barTrack)}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            styles.barFill,
          )}
          style={{ width: `${clampedProgress}%` }}
        />
      </div>
        </>
      )}
    </article>
  );
}
