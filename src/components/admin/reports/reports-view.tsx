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
  exportSalesReportCsv,
  PRODUCT_SALES_REPORT,
  REPORTS_BASELINE,
} from "@/lib/admin/reports-data";
import type { SalesReportRow } from "@/lib/admin/stage4-types";
import { useAdminOrders } from "@/lib/admin/orders-store";
import { useAdminProducts } from "@/lib/admin/products-store";
import { useAdminCustomers } from "@/lib/admin/customers-store";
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
  const { customers } = useAdminCustomers();

  // Live mode: product revenue/units derive from real order line items
  // (excluding canceled/refunded), not the seeded salesCount aggregate.
  const liveRows = useMemo<SalesReportRow[]>(() => {
    const unitsByProduct = new Map<string, { units: number; revenue: number }>();
    for (const order of orders) {
      if (
        order.backendStatus === "CANCELED" ||
        order.backendStatus === "CANCELLED" ||
        order.backendStatus === "REFUNDED"
      ) {
        continue;
      }
      for (const item of order.items) {
        const key = item.productId || item.title;
        const agg = unitsByProduct.get(key) ?? { units: 0, revenue: 0 };
        agg.units += item.quantity;
        agg.revenue += item.quantity * item.unitPrice;
        unitsByProduct.set(key, agg);
      }
    }
    const totalRevenue = Array.from(unitsByProduct.values()).reduce(
      (sum, agg) => sum + agg.revenue,
      0,
    );
    return products
      .map((product) => {
        const agg =
          unitsByProduct.get(product.id) ??
          unitsByProduct.get(product.name) ?? { units: 0, revenue: 0 };
        return {
          id: `rpt-${product.id}`,
          productId: product.id,
          productName: product.name,
          categoryLabel: product.categoryLabel,
          image: product.image,
          unitPrice: product.price,
          unitsSold: agg.units,
          revenue: agg.revenue,
          sharePercent:
            totalRevenue > 0 ? Math.round((agg.revenue / totalRevenue) * 100) : 0,
          status:
            product.stock <= 0
              ? ("out_of_stock" as const)
              : product.stock <= 5
                ? ("low_stock" as const)
                : ("active" as const),
        };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }, [products, orders]);

  const rows = IS_LIVE_API ? liveRows : PRODUCT_SALES_REPORT;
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
  const paidOrders = orders.filter(
    (order) =>
      order.backendStatus !== "CANCELED" &&
      order.backendStatus !== "CANCELLED" &&
      order.backendStatus !== "REFUNDED",
  );
  const liveTotalSales =
    liveSummary?.sales30d ??
    paidOrders.reduce((sum, order) => sum + order.total, 0);
  const liveOrderCount = liveSummary?.orders30d ?? paidOrders.length;
  const liveNewCustomers =
    liveSummary?.newCustomers30d ??
    customers.filter(
      (c) =>
        new Date(c.joinedAt).getTime() >=
        new Date().getTime() - 30 * 24 * 60 * 60 * 1000,
    ).length;

  const stats = useMemo<AdminStatCardProps[]>(
    () => [
      {
        title: IS_LIVE_API ? "فروش (۳۰ روز)" : "فروش کل",
        value: IS_LIVE_API ? liveTotalSales : REPORTS_BASELINE.totalSales,
        unit: "تومان",
        growthPercent: 22,
        progress: 88,
        tone: "primary",
        icon: <TrendingUpIcon className="h-5 w-5" />,
      },
      {
        title: IS_LIVE_API ? "سفارشات (۳۰ روز)" : "تعداد سفارش",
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
        title: "مشتری جدید",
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
        listSubtitle="مقایسه تعداد فروش، درآمد و سهم درصدی هر محصول از کل فروش"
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
        pageSize={5}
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
              <Button
                href={`/admin/products/${selected.productId}/edit`}
                size="sm"
                endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
              >
                ویرایش محصول
              </Button>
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
