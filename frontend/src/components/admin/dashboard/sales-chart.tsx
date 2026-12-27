"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { AdminCard } from "@/components/admin/ui/fields";
import {
  SALES_CHART_SERIES,
  SALES_RANGE_OPTIONS,
  type SalesRangeKey,
} from "@/lib/admin/dashboard-data";
import { formatAdminNumber, formatToman, toPersianDigits } from "@/lib/admin/format";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveSalesChart, type LiveSalesPoint } from "@/lib/live-mutations";

const VIEW_WIDTH = 720;
const VIEW_HEIGHT = 250;
const PAD_TOP = 24;
const PAD_BOTTOM = 38;
const PAD_LEFT = 18;
const PAD_RIGHT = 62;

function formatCompactAxis(value: number): string {
  if (value === 0) return "۰";
  if (value >= 1_000_000) {
    const millions = Math.round((value / 1_000_000) * 10) / 10;
    return `${toPersianDigits(millions)}م`;
  }
  return `${formatAdminNumber(Math.round(value / 1000))}ه`;
}

/**
 * Interactive SVG sales line/area chart using strictly existing brand tokens.
 */
export function AdminSalesChart({ className }: { className?: string }) {
  const gradientId = useId();
  const [range, setRange] = useState<SalesRangeKey>("7d");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [livePoints, setLivePoints] = useState<LiveSalesPoint[] | null>(null);

  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveSalesChart(range === "3m" ? "6m" : range)
      .then((points) => {
        if (!cancelled) setLivePoints(points);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [range]);

  const points = IS_LIVE_API
    ? livePoints && livePoints.length > 0
      ? livePoints
      : // Loading/empty in live mode: flat zero series with the range
        // labels, never the sample revenue curve.
        SALES_CHART_SERIES[range].map((point) => ({
          ...point,
          revenue: 0,
          orders: 0,
        }))
    : SALES_CHART_SERIES[range];

  const chart = useMemo(() => {
    const maxRaw = Math.max(...points.map((p) => p.revenue), 1);
    const maxVal = Math.ceil(maxRaw / 5_000_000) * 5_000_000 || maxRaw;
    const innerW = VIEW_WIDTH - PAD_LEFT - PAD_RIGHT;
    const innerH = VIEW_HEIGHT - PAD_TOP - PAD_BOTTOM;

    const coords = points.map((point, index) => {
      const ratioX = points.length === 1 ? 0.5 : index / (points.length - 1);
      // In RTL flow, keep earliest day on the right and latest day progressing leftwards.
      const x = VIEW_WIDTH - PAD_RIGHT - ratioX * innerW;
      const y = PAD_TOP + innerH - (point.revenue / maxVal) * innerH;
      return { ...point, x, y };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(" ");

    const baselineY = PAD_TOP + innerH;
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${coords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
        : "";

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      value: maxVal * t,
      y: PAD_TOP + innerH - t * innerH,
    }));

    const totalRevenue = points.reduce((sum, p) => sum + p.revenue, 0);
    const totalOrders = points.reduce((sum, p) => sum + p.orders, 0);

    return { coords, linePath, areaPath, yTicks, baselineY, totalRevenue, totalOrders };
  }, [points]);

  const focused =
    activeIndex !== null && chart.coords[activeIndex]
      ? chart.coords[activeIndex]
      : chart.coords[chart.coords.length - 1];

  return (
    <AdminCard
      title="آمار فروش"
      subtitle="مقایسه روند درآمد و تعداد سفارش‌ها در بازه‌ی انتخابی"
      className={className}
      action={
        <div
          role="group"
          aria-label="بازه زمانی آمار فروش"
          className="flex flex-wrap items-center gap-1 rounded-full border border-border-subtle bg-background p-1"
        >
          {SALES_RANGE_OPTIONS.map((option) => {
            const active = range === option.key;
            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setRange(option.key);
                  setActiveIndex(null);
                }}
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer",
                  active
                    ? "bg-brand-primary text-white shadow-sm"
                    : "text-text-muted hover:bg-surface-light hover:text-brand-dark",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      }
      bodyClassName="pt-4"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-background/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div>
            <p className="text-[11px] text-text-muted">مجموع فروش بازه</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-brand-dark sm:text-base">
              {formatToman(chart.totalRevenue)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-text-muted">تعداد سفارش</p>
            <p className="mt-0.5 text-sm font-bold tabular-nums text-brand-dark sm:text-base">
              {formatAdminNumber(chart.totalOrders)} سفارش
            </p>
          </div>
        </div>

        {focused && (
          <div className="rounded-xl bg-surface-light px-3 py-1.5 text-start">
            <p className="text-[10px] font-bold text-text-muted">{focused.label}</p>
            <p className="text-xs font-bold tabular-nums text-brand-primary">
              {formatToman(focused.revenue)} · {formatAdminNumber(focused.orders)} سفارش
            </p>
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
          role="img"
          aria-label="نمودار خطی آمار فروش"
          className="h-[220px] w-full min-w-[460px] sm:h-[250px]"
          onMouseLeave={() => setActiveIndex(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal grid lines + Y-axis labels */}
          {chart.yTicks.map((tick, index) => (
            <g key={index}>
              <line
                x1={PAD_LEFT}
                x2={VIEW_WIDTH - PAD_RIGHT}
                y1={tick.y}
                y2={tick.y}
                stroke="var(--border-subtle)"
                strokeWidth="1"
                strokeDasharray={index === 0 ? undefined : "4 4"}
              />
              <text
                x={VIEW_WIDTH - PAD_RIGHT + 10}
                y={tick.y + 4}
                textAnchor="start"
                fontSize="11"
                fill="var(--text-muted)"
                className="font-sans"
              >
                {formatCompactAxis(tick.value)}
              </text>
            </g>
          ))}

          {/* Area & Line */}
          {chart.areaPath && <path d={chart.areaPath} fill={`url(#${gradientId})`} />}
          {chart.linePath && (
            <path
              d={chart.linePath}
              fill="none"
              stroke="var(--brand-primary)"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data points & X-axis labels */}
          {chart.coords.map((coord, index) => {
            const isActive =
              activeIndex === index || (activeIndex === null && index === chart.coords.length - 1);
            return (
              <g
                key={`${range}-${coord.label}-${index}`}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                tabIndex={0}
                role="button"
                aria-label={`${coord.label}: ${formatToman(coord.revenue)}`}
              >
                {/* Invisible wider hit column */}
                <rect
                  x={coord.x - 22}
                  y={PAD_TOP}
                  width={44}
                  height={chart.baselineY - PAD_TOP}
                  fill="transparent"
                />

                {isActive && (
                  <line
                    x1={coord.x}
                    x2={coord.x}
                    y1={coord.y}
                    y2={chart.baselineY}
                    stroke="var(--brand-primary)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                    opacity="0.45"
                  />
                )}

                <circle
                  cx={coord.x}
                  cy={coord.y}
                  r={isActive ? 6 : 4}
                  fill="var(--surface-card)"
                  stroke={isActive ? "var(--brand-dark)" : "var(--brand-primary)"}
                  strokeWidth={isActive ? 3 : 2.25}
                />

                <text
                  x={coord.x}
                  y={VIEW_HEIGHT - 12}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isActive ? "700" : "400"}
                  fill={isActive ? "var(--brand-dark)" : "var(--text-muted)"}
                  className="font-sans"
                >
                  {coord.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </AdminCard>
  );
}
