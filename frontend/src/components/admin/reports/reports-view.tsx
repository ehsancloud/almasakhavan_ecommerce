"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftIcon,
  CreditCardIcon,
  DownloadIcon,
  EyeIcon,
  ReceiptIcon,
  TrendingUpIcon,
  UsersIcon,
} from "@/components/icons";
import {
  AdminListPage,
  type AdminTableColumn,
} from "@/components/admin/ui/list-page";
import { AdminModal } from "@/components/admin/ui/modal";
import type { AdminStatCardProps } from "@/components/admin/ui/stat-card";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import {
  formatAdminNumber,
  formatPercent,
  formatToman,
} from "@/lib/admin/format";
import {
  buildLiveProductSalesReport,
  exportSalesReportCsv,
  PRODUCT_SALES_REPORT,
  REPORTS_BASELINE,
} from "@/lib/admin/reports-data";
import { useUnifiedCustomers } from "@/lib/customers/unified-store";
import { computeCustomerCounts } from "@/lib/customers/customer-counts";
import type { SalesReportRow } from "@/lib/admin/stage4-types";
import { useAdminOrders } from "@/lib/admin/orders-store";
import { useAdminProducts } from "@/lib/admin/products-store";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchAdminDashboardSummary,
  type AdminDashboardSummary,
} from "@/lib/live-api";

const REPORT_STATUS_OPTIONS = [
  { value: "active", label: "فعال" },
  { value: "low_stock", label: "موجودی کم" },
  { value: "out_of_stock", label: "ناموجود" },
];

/**
 * Sales reports view — strictly accessible to `super_admin`.
 */
export function AdminReportsView() {
  const toast = useToast();
  const [selected, setSelected] = useState<SalesReportRow | null>(null);
  const { orders } = useAdminOrders();
  const { products } = useAdminProducts();
  const { customers: unifiedCustomers } = useUnifiedCustomers();

  // Live mode: paid-only order items, last 30 days, ALL products
  // (incl. deleted ones with paid items); shares sum to 100 of the
  // paid item-revenue total. See buildLiveProductSalesReport.
  const liveReport = useMemo(
    () => buildLiveProductSalesReport(orders, products),
    [products, orders],
  );
  const rows = IS_LIVE_API ? liveReport.rows : PRODUCT_SALES_REPORT;
  // Same source as the dashboard KPIs so reports and dashboard agree.
  const [liveSummary, setLiveSummary] =
    useState<AdminDashboardSummary | null>(null);
  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchAdminDashboardSummary()
      .then((summary) => {
        if (!cancelled) setLiveSummary(summary);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  // KPI totals are paid order totals (incl. shipping/discount) for the
  // same 30-day window; backend summary and the local fallback now use
  // the identical paid-only definition.
  const liveTotalSales = liveSummary?.sales30d ?? liveReport.orderTotal;
  const liveOrderCount = liveSummary?.orders30d ?? liveReport.paidOrderCount;
  // Same unified source + definitions as dashboard and customers lists
  // (backend newCustomers30d includes deleted/test rows — not displayed).
  const liveNewCustomers = computeCustomerCounts(
    unifiedCustomers,
    "online",
  ).new30d;

  const stats = useMemo<AdminStatCardProps[]>(
    () => [
      {
        title: IS_LIVE_API ? "فروش پرداخت‌شده (۳۰ روز)" : "فروش کل",
        value: IS_LIVE_API ? liveTotalSales : REPORTS_BASELINE.totalSales,
        unit: "تومان",
        growthPercent: 22,
        progress: 88,
        tone: "primary",
        icon: <TrendingUpIcon className="h-5 w-5" />,
      },
      {
        title: IS_LIVE_API ? "سفارش پرداخت‌شده (۳۰ روز)" : "تعداد سفارش",
        value: IS_LIVE_API ? liveOrderCount : REPORTS_BASELINE.totalOrders,
        growthPercent: 11,
        progress: 76,
        tone: "info",
        icon: <ReceiptIcon className="h-5 w-5" />,
      },
      {
        title: "میانگین سبد",
        value: IS_LIVE_API
          ? liveSummary?.averageCart ??
            (liveOrderCount > 0
              ? Math.round(liveTotalSales / liveOrderCount)
              : 0)
          : REPORTS_BASELINE.avgCartValue,
        unit: "تومان",
        growthPercent: 7,
        progress: 69,
        tone: "dark",
        icon: <CreditCardIcon className="h-5 w-5" />,
      },
      {
        title: IS_LIVE_API ? "مشتری جدید آنلاین (۳۰ روز)" : "مشتری جدید",
        value: IS_LIVE_API ? liveNewCustomers : REPORTS_BASELINE.newCustomers,
        growthPercent: 18,
        progress: 64,
        tone: "warning",
        icon: <UsersIcon className="h-5 w-5" />,
      },
    ],
    [liveOrderCount, liveTotalSales, liveNewCustomers, liveSummary],
  );

  const columns = useMemo<AdminTableColumn<SalesReportRow>[]>(
    () => [
      {
        key: "product",
        header: "محصول",
        cell: (item) => {
          const isSvg = item.image.toLowerCase().endsWith(".svg");
          return (
            <div className="flex min-w-[200px] items-center gap-3">
              <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-surface-light">
                <Image
                  src={item.image}
                  alt={item.productName}
                  fill
                  sizes="40px"
                  unoptimized={isSvg}
                  className="object-contain p-1 mix-blend-multiply"
                />
              </span>
              <div className="min-w-0">
                <p className="truncate font-bold text-brand-dark">
                  {item.productName}
                </p>
                <p className="truncate text-[10px] text-text-muted">
                  {item.categoryLabel}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        key: "unitsSold",
        header: "تعداد فروش",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-text-primary">
            {formatAdminNumber(item.unitsSold)} عدد
          </span>
        ),
      },
      {
        key: "revenue",
        header: "مبلغ فروش",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-brand-dark">
            {formatToman(item.revenue)}
          </span>
        ),
      },
      {
        key: "share",
        header: "سهم فروش",
        cell: (item) => (
          <div className="flex min-w-[120px] items-center gap-2.5">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-light">
              <div
                className="h-full rounded-full bg-brand-primary"
                style={{ width: `${Math.min(100, item.sharePercent * 2.5)}%` }}
              />
            </div>
            <span className="w-9 shrink-0 text-end text-xs font-bold tabular-nums text-brand-primary">
              {formatPercent(item.sharePercent)}
            </span>
          </div>
        ),
      },
      {
        key: "status",
        header: "وضعیت",
        cell: (item) => <StatusBadge status={item.status} size="xs" />,
      },
    ],
    [],
  );

  const handleExport = () => {
    exportSalesReportCsv(rows);
    toast.success("فایل خروجی گزارش فروش دانلود شد.");
  };

  return (
    <>
      <AdminListPage<SalesReportRow>
        title="گزارش‌ها"
        subtitle="تحلیل عملکرد فروش، میانگین سبد خرید و سهم فروش هر محصول"
        breadcrumbItems={[{ label: "داشبورد", href: "/admin" }, { label: "گزارش‌ها" }]}
        primaryAction={
          <Button
            size="md"
            onClick={handleExport}
            startIcon={<DownloadIcon className="h-4 w-4" />}
          >
            دریافت خروجی
          </Button>
        }
        stats={stats}
        listTitle="گزارش فروش محصولات"
        listSubtitle={
          IS_LIVE_API
            ? `اقلام سفارش‌های پرداخت‌شده ۳۰ روز اخیر (بدون لغو/بازپرداخت)؛ جمع اقلام ${formatToman(liveReport.itemRevenueTotal)} و سهم‌ها از همین جمع است (جمع سهم‌ها ۱۰۰٪). فروش کل سفارش‌ها با ارسال و تخفیف: ${formatToman(liveTotalSales)}.`
            : "مقایسه تعداد فروش، درآمد و سهم درصدی هر محصول از کل فروش"
        }
        items={rows}
        columns={columns}
        getRowKey={(item) => item.id}
        getSearchText={(item) => `${item.productName} ${item.categoryLabel}`}
        getStatus={(item) => item.status}
        statusOptions={REPORT_STATUS_OPTIONS}
        searchPlaceholder="جستجو در گزارش محصولات..."
        renderActions={(item) => (
          <Button
            variant="surface"
            size="xs"
            onClick={() => setSelected(item)}
            startIcon={<EyeIcon className="h-3.5 w-3.5" />}
          >
            جزئیات
          </Button>
        )}
        pageSize={10}
        emptyTitle="گزارشی یافت نشد"
        emptyDescription="عبارت جستجو یا فیلتر وضعیت را تغییر دهید."
      />

      <AdminModal
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `جزئیات فروش: ${selected.productName}` : "جزئیات فروش"}
        description={selected ? `دسته‌بندی: ${selected.categoryLabel}` : undefined}
        size="sm"
        footer={
          selected && (
            <>
              <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
                بستن
              </Button>
              {selected.categoryLabel !== "خارج از کاتالوگ فعلی" && (
                <Button
                  href={`/admin/products/${selected.productId}/edit`}
                  size="sm"
                  endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
                >
                  ویرایش محصول
                </Button>
              )}
            </>
          )
        }
      >
        {selected && (
          <dl className="divide-y divide-border-subtle text-xs sm:text-[13px]">
            <div className="flex items-center justify-between py-2.5 first:pt-0">
              <dt className="text-text-muted">قیمت واحد</dt>
              <dd className="font-bold tabular-nums text-brand-dark">
                {formatToman(selected.unitPrice)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-text-muted">تعداد فروش</dt>
              <dd className="font-bold tabular-nums text-text-primary">
                {formatAdminNumber(selected.unitsSold)} عدد
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-text-muted">مبلغ کل فروش</dt>
              <dd className="font-bold tabular-nums text-brand-primary">
                {formatToman(selected.revenue)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-text-muted">سهم از کل فروش</dt>
              <dd className="font-bold tabular-nums text-brand-dark">
                {formatPercent(selected.sharePercent)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5 last:pb-0">
              <dt className="text-text-muted">وضعیت موجودی</dt>
              <dd>
                <StatusBadge status={selected.status} size="xs" />
              </dd>
            </div>
          </dl>
        )}
      </AdminModal>
    </>
  );
}
