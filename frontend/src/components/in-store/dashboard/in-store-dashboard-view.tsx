"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  BoxIcon,
  ClockIcon,
  CreditCardIcon,
  HandshakeIcon,
  PlusIcon,
  ReceiptIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/icons";
import { AdminCard } from "@/components/admin/ui/fields";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { InStoreStatCard } from "@/components/in-store/ui/in-store-stat-card";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/lib/admin/auth";
import { isCheckDueSoon } from "@/lib/in-store/date-filter";
import {
  formatAdminNumber,
  formatCheckNumber,
  formatInvoiceCode,
  formatJalaliDate,
  formatToman,
  toPersianDigits,
} from "@/lib/in-store/format";
import {
  INITIAL_IN_STORE_INVOICES,
  INITIAL_IN_STORE_PAYMENTS,
} from "@/lib/in-store/mock-data";
import {
  getInStoreCheckStats,
  getInStoreCustomerStats,
  getInStorePaymentStats,
  getInStoreReportStats,
  getInStoreSalesStats,
  useInStoreChecks,
  useInStoreCustomers,
  useInStoreInvoices,
  useInStorePayments,
  useInStorePurchases,
} from "@/lib/in-store/stores";
import {
  countNewWholesaleRequests,
  useWholesaleRequests,
} from "@/lib/wholesale/store";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";
import { fetchPosDashboard } from "@/lib/live-api";
import { useUnifiedCustomers } from "@/lib/customers/unified-store";
import { computeCustomerCounts } from "@/lib/customers/customer-counts";

type ChartPeriod = "monthly" | "quarterly";

const DUAL_CHART_BASE: Record<
  ChartPeriod,
  { label: string; sales: number; payments: number }[]
> = {
  monthly: [
    { label: "مهر", sales: 32_000_000, payments: 24_000_000 },
    { label: "آبان", sales: 44_500_000, payments: 31_000_000 },
    { label: "آذر", sales: 54_250_000, payments: 30_000_000 },
  ],
  quarterly: [
    { label: "بهار", sales: 82_000_000, payments: 69_000_000 },
    { label: "تابستان", sales: 108_500_000, payments: 91_000_000 },
    { label: "پاییز", sales: 130_750_000, payments: 85_000_000 },
  ],
};

function formatCompactAxis(value: number): string {
  if (value <= 0) return "۰";
  if (value >= 1_000_000) {
    const millions = Math.round((value / 1_000_000) * 10) / 10;
    return `${toPersianDigits(millions)}م`;
  }
  return `${formatAdminNumber(Math.round(value / 1000))}ه`;
}

const lastLoginFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Tehran",
});

function formatLastLogin(iso?: string): string {
  // Sample fallback date is mock-only; live mode shows a dash when unknown.
  const fallback = IS_LIVE_API ? "—" : "شنبه ۱۱ آذر ۱۴۰۴، ساعت ۱۵:۳۰";
  if (!iso) return fallback;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;
  const formatted = lastLoginFormatter.format(date).replace(",", "، ساعت");
  return formatted;
}

/**
 * Dual-line SVG chart comparing sales (green) vs payments (blue) using strictly theme tokens.
 */
function DualSalesPaymentsChart({
  data,
}: {
  data: { label: string; sales: number; payments: number }[];
}) {
  const viewW = 460;
  const viewH = 215;
  const padTop = 20;
  const padBottom = 34;
  const padLeft = 18;
  const padRight = 50;
  const innerW = viewW - padLeft - padRight;
  const innerH = viewH - padTop - padBottom;

  const maxRaw = Math.max(
    ...data.flatMap((d) => [d.sales, d.payments]),
    1,
  );
  // Nice axis ceiling by magnitude: a fixed 10M step flattened real
  // live values (e.g. 320k) against a 0..10M axis.
  const magnitude = 10 ** Math.floor(Math.log10(maxRaw));
  const stepUnit =
    [1, 2, 2.5, 5, 10]
      .map((m) => m * magnitude)
      .find((step) => maxRaw / step <= 4) ?? 10 * magnitude;
  const maxVal = Math.ceil(maxRaw / stepUnit) * stepUnit || maxRaw;

  const points = data.map((item, idx) => {
    const ratioX = data.length === 1 ? 0.5 : idx / (data.length - 1);
    const x = viewW - padRight - ratioX * innerW;
    const salesY = PAD_Y(item.sales, maxVal, padTop, innerH);
    const paymentsY = PAD_Y(item.payments, maxVal, padTop, innerH);
    return { ...item, x, salesY, paymentsY };
  });

  const buildPath = (key: "salesY" | "paymentsY") =>
    points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p[key].toFixed(1)}`)
      .join(" ");

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: maxVal * t,
    y: padTop + innerH - t * innerH,
  }));

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        role="img"
        aria-label="نمودار دوخطه فروش و پرداخت‌ها"
        className="h-[205px] w-full min-w-[300px]"
      >
        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              x2={viewW - padRight}
              y1={tick.y}
              y2={tick.y}
              stroke="var(--border-subtle)"
              strokeWidth="1"
              strokeDasharray={idx === 0 ? undefined : "4 4"}
            />
            <text
              x={viewW - padRight + 8}
              y={tick.y + 4}
              textAnchor="start"
              fontSize="10.5"
              fill="var(--text-muted)"
              className="font-sans"
            >
              {formatCompactAxis(tick.val)}
            </text>
          </g>
        ))}

        <path
          d={buildPath("salesY")}
          fill="none"
          stroke="var(--brand-primary)"
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={buildPath("paymentsY")}
          fill="none"
          stroke="var(--info-text)"
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((pt) => (
          <g key={pt.label}>
            <circle
              cx={pt.x}
              cy={pt.salesY}
              r="4.5"
              fill="var(--surface-card)"
              stroke="var(--brand-primary)"
              strokeWidth="2.5"
            >
              <title>{`فروش ${pt.label}: ${formatToman(pt.sales)}`}</title>
            </circle>
            <circle
              cx={pt.x}
              cy={pt.paymentsY}
              r="4.5"
              fill="var(--surface-card)"
              stroke="var(--info-text)"
              strokeWidth="2.5"
            >
              <title>{`پرداخت‌ها ${pt.label}: ${formatToman(pt.payments)}`}</title>
            </circle>
            <text
              x={pt.x}
              y={viewH - 10}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="var(--text-muted)"
              className="font-sans"
            >
              {pt.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function PAD_Y(val: number, maxVal: number, padTop: number, innerH: number) {
  return padTop + innerH - (val / maxVal) * innerH;
}

/**
 * 3-segment SVG Donut chart summarizing paid, receivable checks, and customer debt.
 */
function AccountsDonutChart({
  paid,
  receivableChecks,
  customerDebt,
}: {
  paid: number;
  receivableChecks: number;
  customerDebt: number;
}) {
  const segments = [
    {
      key: "paid",
      label: "پرداخت شده",
      value: paid,
      stroke: "var(--brand-primary)",
      dotClass: "bg-brand-primary",
    },
    {
      key: "checks",
      label: "چک‌های دریافتی",
      value: receivableChecks,
      stroke: "var(--info-text)",
      dotClass: "bg-info-text",
    },
    {
      key: "debt",
      label: "بدهی مشتریان",
      value: customerDebt,
      stroke: "var(--accent-purple-text)",
      dotClass: "bg-accent-purple-text",
    },
  ];

  const total = Math.max(
    segments.reduce((s, seg) => s + seg.value, 0),
    1,
  );
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const arcMeta = segments.reduce<{
    offset: number;
    items: (typeof segments[number] & { dash: number; dashOffset: number })[];
  }>(
    (acc, seg) => {
      const dash = (seg.value / total) * circumference;
      acc.items.push({ ...seg, dash, dashOffset: -acc.offset });
      acc.offset += dash;
      return acc;
    },
    { offset: 0, items: [] },
  ).items;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative h-36 w-36">
        <svg
          viewBox="0 0 150 150"
          role="img"
          aria-label="نمودار دونات وضعیت کلی حساب‌ها"
          className="h-full w-full -rotate-90"
        >
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="18"
          />
          {arcMeta.map((seg) => (
            <circle
              key={seg.key}
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke={seg.stroke}
              strokeWidth="18"
              strokeDasharray={`${seg.dash} ${circumference}`}
              strokeDashoffset={seg.dashOffset}
              strokeLinecap="butt"
            >
              <title>{`${seg.label}: ${formatToman(seg.value)}`}</title>
            </circle>
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-bold text-text-muted">مجموع</span>
          <span className="mt-0.5 text-xs font-bold tabular-nums text-brand-dark">
            {formatCompactAxis(total)}
          </span>
        </div>
      </div>

      <ul className="flex w-full flex-col gap-2 text-xs">
        {segments.map((seg) => (
          <li
            key={seg.key}
            className="flex items-center justify-between gap-2 rounded-xl bg-background/60 px-3 py-2"
          >
            <span className="flex items-center gap-2 font-bold text-text-primary">
              <span
                aria-hidden="true"
                className={cn("h-2.5 w-2.5 shrink-0 rounded-full", seg.dotClass)}
              />
              {seg.label}
            </span>
            <span className="font-bold tabular-nums text-brand-dark">
              {formatToman(seg.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * In-Store Management Panel Dashboard (`/in-store`).
 * Headerless layout; every KPI, chart, table, and status derives live from shared mock stores.
 */
export function InStoreDashboardView() {
  const { user } = useAdminAuth();
  const { value: invoices } = useInStoreInvoices();
  const { value: purchases } = useInStorePurchases();
  const { value: checks } = useInStoreChecks();
  const { value: payments } = useInStorePayments();
  const { value: customers } = useInStoreCustomers();
  const { requests: wholesaleRequests } = useWholesaleRequests();
  const { customers: unifiedCustomers } = useUnifiedCustomers();
  // Same customer definition as /in-store/customers and admin panels.
  const posCustomerCounts = computeCustomerCounts(
    unifiedCustomers,
    "in_store",
  );
  const newWholesaleCount = countNewWholesaleRequests(wholesaleRequests);

  const [period, setPeriod] = useState<ChartPeriod>("monthly");
  const [livePos, setLivePos] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchPosDashboard()
      .then((data) => {
        if (!cancelled) setLivePos(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const liveNum = (key: string): number | null =>
    livePos && typeof livePos[key] === "number"
      ? (livePos[key] as number)
      : null;

  const salesStats = useMemo(() => getInStoreSalesStats(invoices), [invoices]);
  const checkStats = useMemo(() => getInStoreCheckStats(checks), [checks]);
  const paymentStats = useMemo(
    () => getInStorePaymentStats(payments, customers),
    [payments, customers],
  );
  const customerStats = useMemo(
    () => getInStoreCustomerStats(customers),
    [customers],
  );
  const reportStats = useMemo(
    () => getInStoreReportStats(invoices, customers),
    [invoices, customers],
  );

  // Live mode: bucket real invoices/payments by Jalali month (or quarter).
  // Mock mode keeps the sample base series with store deltas on top.
  const dualChartData = useMemo(() => {
    if (IS_LIVE_API) {
      const partsFmt = new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", {
        timeZone: "Asia/Tehran",
        year: "numeric",
        month: "numeric",
      });
      const monthLabelFmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        timeZone: "Asia/Tehran",
        month: "long",
      });
      const quarterLabels = ["بهار", "تابستان", "پاییز", "زمستان"];
      const buckets = new Map<
        string,
        { label: string; sales: number; payments: number }
      >();
      const add = (iso: string, amount: number, key: "sales" | "payments") => {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return;
        const parts = Object.fromEntries(
          partsFmt.formatToParts(date).map((p) => [p.type, p.value]),
        );
        const year = parts.year ?? "";
        const month = Number.parseInt(parts.month ?? "1", 10);
        const bucketKey =
          period === "monthly"
            ? `${year}-${String(month).padStart(2, "0")}`
            : `${year}-Q${Math.floor((month - 1) / 3)}`;
        const label =
          period === "monthly"
            ? monthLabelFmt.format(date)
            : (quarterLabels[Math.floor((month - 1) / 3)] ?? "");
        const bucket = buckets.get(bucketKey) ?? {
          label,
          sales: 0,
          payments: 0,
        };
        bucket[key] += amount;
        buckets.set(bucketKey, bucket);
      };
      for (const invoice of invoices) {
        if (invoice.status !== "cancelled") add(invoice.date, invoice.total, "sales");
      }
      for (const payment of payments) {
        if (
          payment.direction === "receive_from_customer" &&
          payment.status === "recorded"
        ) {
          add(payment.date, payment.amount, "payments");
        }
      }
      const sorted = [...buckets.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-3)
        .map(([, bucket]) => bucket);
      return sorted.length > 0
        ? sorted
        : [{ label: "اکنون", sales: 0, payments: 0 }];
    }

    const baseInvSum = INITIAL_IN_STORE_INVOICES.reduce((s, i) => s + i.total, 0);
    const basePaySum = INITIAL_IN_STORE_PAYMENTS.reduce((s, p) => s + p.amount, 0);
    const invDelta = invoices.reduce((s, i) => s + i.total, 0) - baseInvSum;
    const payDelta = payments.reduce((s, p) => s + p.amount, 0) - basePaySum;

    return DUAL_CHART_BASE[period].map((row, idx, arr) =>
      idx === arr.length - 1
        ? {
            ...row,
            sales: Math.max(0, row.sales + invDelta),
            payments: Math.max(0, row.payments + payDelta),
          }
        : row,
    );
  }, [period, invoices, payments]);

  // Top 4 upcoming or unpaid checks prioritized by urgency
  const upcomingChecks = useMemo(() => {
    return [...checks]
      .filter((c) => c.status === "pending" || c.status === "unpaid")
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, 4);
  }, [checks]);

  // Combined recent sales (in-store + wholesale) sorted newest first
  const recentActivity = useMemo(() => {
    const combined = [
      ...invoices
        .filter((inv) => !IS_LIVE_API || inv.status !== "cancelled")
        .map((inv) => ({
        key: `sale-${inv.code}`,
        code: inv.code,
        typeLabel: "حضوری" as const,
        total: inv.total,
        date: inv.date,
          href: `/in-store/sales/${inv.code}/edit`,
        })),
      ...purchases
        .filter((pur) => !IS_LIVE_API || pur.status !== "cancelled")
        .map((pur) => ({
        key: `pur-${pur.code}`,
        code: pur.code,
        typeLabel: "عمده" as const,
        total: pur.total,
        date: pur.date,
          href: `/in-store/purchases/${pur.code}/edit`,
        })),
    ];
    return combined
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 4);
  }, [invoices, purchases]);

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* Row 1: 4 live KPI cards */}
      <section
        aria-label="شاخص‌های کلیدی امروز"
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4"
      >
        <InStoreStatCard
          title="فروش حضوری امروز"
          value={IS_LIVE_API ? salesStats.todaySalesAmount : (liveNum("todaySales") ?? salesStats.todaySalesAmount)}
          unit="تومان"
          growthLabel={IS_LIVE_API ? "امروز" : "رشد ۱۵٪"}
          variant="green"
          icon={<WalletIcon className="h-4.5 w-4.5" />}
        />
        <InStoreStatCard
          title="چک‌های در انتظار"
          value={IS_LIVE_API ? checkStats.pendingCount : (liveNum("pendingCheques") ?? checkStats.pendingCount)}
          unit="فقره"
          growthLabel="سررسید نزدیک"
          growthTone="warning"
          variant="amber"
          icon={<ClockIcon className="h-4.5 w-4.5" />}
        />
        <InStoreStatCard
          title="پرداخت‌های امروز"
          value={IS_LIVE_API ? paymentStats.todayTotal : (liveNum("todayPayments") ?? paymentStats.todayTotal)}
          unit="تومان"
          growthLabel={IS_LIVE_API ? "امروز" : "رشد ۱۲٪"}
          variant="blue"
          icon={<CreditCardIcon className="h-4.5 w-4.5" />}
        />
        <InStoreStatCard
          title="مشتریان فعال حضوری"
          value={IS_LIVE_API ? posCustomerCounts.active : (liveNum("activeCustomers") ?? customerStats.activeCount)}
          unit="نفر"
          growthLabel={IS_LIVE_API ? "کل (بدون آزمایشی)" : "رشد ۸٪"}
          variant="purple"
          icon={<UsersIcon className="h-4.5 w-4.5" />}
        />
      </section>

      {newWholesaleCount > 0 && (
        <Link
          href="/in-store/wholesale"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-brand-primary/20 bg-surface-light px-5 py-3.5 text-xs transition-colors hover:bg-brand-light/70"
        >
          <span className="flex items-center gap-2.5 font-bold text-brand-dark">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-primary text-white">
              <HandshakeIcon className="h-4 w-4" />
            </span>
            <span>
              {formatAdminNumber(newWholesaleCount)} درخواست خرید عمده جدید از سایت در
              انتظار بررسی و تماس است.
            </span>
          </span>
          <span className="font-bold text-brand-primary">مشاهده درخواست‌ها ←</span>
        </Link>
      )}

      {/* Row 2: Quick Actions | Dual-line chart | Upcoming Checks */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <AdminCard
          title="عملیات سریع"
          className="xl:col-span-3"
          bodyClassName="p-4 sm:p-4"
        >
          <div className="relative overflow-hidden rounded-2xl">
            <div className="relative aspect-[16/9] w-full">
              <Image
                src="/77.jpeg"
                alt="شالیزار برنج الماس اخوان"
                fill
                sizes="(max-width: 1280px) 100vw, 280px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-brand-dark/80 via-brand-dark/25 to-transparent" />
            </div>
            <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">مدیریت سریع فروشگاه</span>
              <span className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-brand-dark">
                عملیات سریع
              </span>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1">
            {[
              {
                label: "فروش جدید حضوری",
                href: "/in-store/sales/new",
                icon: <ReceiptIcon className="h-3.5 w-3.5" />,
              },
              {
                label: "ثبت خرید عمده",
                href: "/in-store/purchases/new",
                icon: <BoxIcon className="h-3.5 w-3.5" />,
              },
              {
                label: "ثبت پرداخت",
                href: "/in-store/payments/new",
                icon: <WalletIcon className="h-3.5 w-3.5" />,
              },
              {
                label: "ثبت چک جدید",
                href: "/in-store/checks/new",
                icon: <CreditCardIcon className="h-3.5 w-3.5" />,
              },
            ].map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="flex items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-background/70 px-3.5 py-2.5 text-xs font-bold text-brand-dark transition-colors hover:border-brand-primary/35 hover:bg-brand-light/70"
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-light text-brand-primary">
                    <PlusIcon className="h-3.5 w-3.5" />
                  </span>
                  {action.label}
                </span>
                <span className="text-text-muted">{action.icon}</span>
              </Link>
            ))}
          </div>
        </AdminCard>

        <AdminCard
          title="فروش و پرداخت‌ها"
          subtitle="مقایسه روند فروش و دریافت‌ها"
          className="xl:col-span-5"
          action={
            <select
              value={period}
              onChange={(event) => setPeriod(event.target.value as ChartPeriod)}
              aria-label="دوره نمایش نمودار"
              className="h-8 cursor-pointer rounded-full border border-border-subtle bg-background px-3 text-[11px] font-bold text-brand-dark focus:border-brand-primary focus:outline-none"
            >
              <option value="monthly">ماهانه</option>
              <option value="quarterly">فصلی</option>
            </select>
          }
          bodyClassName="pt-4"
        >
          <div className="mb-3 flex flex-wrap items-center gap-4 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1.5 text-brand-dark">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full bg-brand-primary"
              />
              فروش
            </span>
            <span className="inline-flex items-center gap-1.5 text-info-text">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full bg-info-text"
              />
              پرداخت‌ها
            </span>
          </div>

          <DualSalesPaymentsChart data={dualChartData} />
        </AdminCard>

        <AdminCard
          title="چک‌های پیش رو"
          className="xl:col-span-4"
          action={
            <Button
              href="/in-store/checks"
              variant="surface"
              size="xs"
              endIcon={<ArrowLeftIcon className="h-3 w-3" />}
            >
              مشاهده همه
            </Button>
          }
          bodyClassName="p-0 sm:p-0"
        >
          {upcomingChecks.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-text-muted">
              چک در انتظار یا پرداخت‌نشده‌ای وجود ندارد.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[300px] text-start text-xs">
                <thead>
                  <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted">
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">شماره چک</th>
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">مبلغ</th>
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">سررسید</th>
                    <th scope="col" className="px-4 py-2.5 text-end font-bold">وضعیت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {upcomingChecks.map((chk) => {
                    const dueSoon = isCheckDueSoon(chk.status, chk.dueDate);
                    return (
                      <tr key={chk.id} className="hover:bg-background/60">
                        <td className="px-4 py-3">
                          <Link
                            href={`/in-store/checks/${chk.id}/edit`}
                            className="inline-flex items-center gap-1 font-bold tabular-nums text-brand-dark hover:text-brand-primary"
                          >
                            {dueSoon && (
                              <AlertTriangleIcon className="h-3 w-3 shrink-0 text-warning-text" />
                            )}
                            {formatCheckNumber(chk.checkNumber)}
                          </Link>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-bold tabular-nums text-text-primary">
                          {formatCompactAxis(chk.amount)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums text-text-muted">
                          {formatJalaliDate(chk.dueDate)}
                        </td>
                        <td className="px-4 py-3 text-end">
                          <StatusBadge status={chk.status} size="xs" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>
      </section>

      {/* Row 3: Total Sales | Accounts Donut | Recent Sales */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <article className="flex flex-col justify-between gap-4 rounded-[24px] border border-brand-primary/20 bg-brand-light/70 p-6 shadow-card xl:col-span-3">
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-primary text-white">
              <WalletIcon className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-sm font-bold text-brand-dark">
              مجموع فروش حضوری (کل)
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              {IS_LIVE_API
                ? `همه فاکتورهای غیرلغوشده سرور (${formatAdminNumber(reportStats.invoiceCount)} فاکتور)؛ فاکتور لغوشده در این مجموع نیست`
                : "مجموع فروش ثبت‌شده در سیستم حضوری"}
            </p>
          </div>

          <div>
            <p className="text-3xl font-bold leading-none tabular-nums text-brand-dark sm:text-[32px]">
              {formatAdminNumber(reportStats.totalSales)}
            </p>
            <p className="mt-2 text-xs font-bold text-brand-primary">تومان</p>
            {IS_LIVE_API &&
              reportStats.totalSales === 0 &&
              invoices.some((i) => i.status === "cancelled") && (
                <p className="mt-2 text-[11px] leading-5 text-text-muted">
                  همه فاکتورهای موجود روی سرور لغو شده‌اند؛ به همین دلیل
                  مجموع فروش صفر است.
                </p>
              )}
          </div>

          <Link
            href="/in-store/reports"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-dark transition-colors hover:text-brand-primary"
          >
            مشاهده گزارش‌ها
            <ArrowLeftIcon className="h-3.5 w-3.5" />
          </Link>
        </article>

        <AdminCard
          title="وضعیت کلی حساب‌ها"
          subtitle="ترکیب پرداخت‌شده، چک‌های دریافتی و بدهی مشتریان"
          className="xl:col-span-4"
        >
          <AccountsDonutChart
            paid={paymentStats.monthlyReceived}
            receivableChecks={checkStats.receivableAmount}
            customerDebt={customerStats.totalDebtBalance}
          />
        </AdminCard>

        <AdminCard
          title="آخرین فروش‌ها"
          className="xl:col-span-5"
          action={
            <Button
              href="/in-store/sales"
              variant="surface"
              size="xs"
              endIcon={<ArrowLeftIcon className="h-3 w-3" />}
            >
              مشاهده همه
            </Button>
          }
          bodyClassName="p-0 sm:p-0"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px] text-start text-xs sm:text-[13px]">
              <thead>
                <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted">
                  <th scope="col" className="px-4 py-2.5 text-start font-bold">شماره فاکتور</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-bold">نوع</th>
                  <th scope="col" className="px-4 py-2.5 text-start font-bold">مبلغ کل</th>
                  <th scope="col" className="px-4 py-2.5 text-end font-bold">تاریخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {recentActivity.map((item) => (
                  <tr key={item.key} className="hover:bg-background/60">
                    <td className="px-4 py-3">
                      <Link
                        href={item.href}
                        dir="ltr"
                        className="inline-block font-mono text-xs font-bold text-brand-primary hover:text-brand-dark"
                      >
                        {formatInvoiceCode(item.code)}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap",
                          item.typeLabel === "حضوری"
                            ? "bg-brand-light text-brand-dark"
                            : "bg-info-soft text-info-text",
                        )}
                      >
                        {item.typeLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-bold tabular-nums text-brand-dark">
                      {formatToman(item.total)}
                    </td>
                    <td className="px-4 py-3 text-end whitespace-nowrap tabular-nums text-text-muted">
                      {formatJalaliDate(item.date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>
      </section>

      {/* Bottom slim status bar */}
      <footer className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-primary/15 bg-brand-light/70 px-4 py-3 text-xs text-brand-dark">
        <p className="font-bold">الماس اخوان | پنل مدیریت حضوری</p>
        <p className="tabular-nums text-text-muted">
          آخرین ورود: {formatLastLogin(user?.lastLoginAt)}
        </p>
      </footer>
    </div>
  );
}
