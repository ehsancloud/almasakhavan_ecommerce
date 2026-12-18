"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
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

  const stats = useMemo<AdminStatCardProps[]>(
    () => [
      {
        title: "فروش کل",
        value: REPORTS_BASELINE.totalSales,
        unit: "تومان",
        growthPercent: 22,
        progress: 88,
        tone: "primary",
        icon: <TrendingUpIcon className="h-5 w-5" />,
      },
      {
        title: "تعداد سفارش",
        value: REPORTS_BASELINE.totalOrders,
        growthPercent: 11,
        progress: 76,
        tone: "info",
        icon: <ReceiptIcon className="h-5 w-5" />,
      },
      {
        title: "میانگین سبد",
        value: REPORTS_BASELINE.avgCartValue,
        unit: "تومان",
        growthPercent: 7,
        progress: 69,
        tone: "dark",
        icon: <CreditCardIcon className="h-5 w-5" />,
      },
      {
        title: "مشتری جدید",
        value: REPORTS_BASELINE.newCustomers,
        growthPercent: 18,
        progress: 64,
        tone: "warning",
        icon: <UsersIcon className="h-5 w-5" />,
      },
    ],
    [],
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
    exportSalesReportCsv(PRODUCT_SALES_REPORT);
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
        items={PRODUCT_SALES_REPORT}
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
