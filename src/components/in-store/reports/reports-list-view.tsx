"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  BarChartIcon,
  DownloadIcon,
  EyeIcon,
  ReceiptIcon,
  TrendingUpIcon,
  WalletIcon,
} from "@/components/icons";
import { useToast } from "@/components/admin/ui/toast";
import {
  InStoreListPage,
  type InStoreTableColumn,
} from "@/components/in-store/ui/in-store-list-page";
import type { InStoreStatCardProps } from "@/components/in-store/ui/in-store-stat-card";
import { Button } from "@/components/ui/button";
import { downloadCsvFile } from "@/lib/admin/csv";
import { IN_STORE_DATE_RANGE_OPTIONS } from "@/lib/in-store/date-filter";
import { formatAdminNumber, formatToman } from "@/lib/in-store/format";
import {
  buildInStoreReportSummaries,
  getInStoreReportStats,
  type InStoreReportSummary,
  useInStoreChecks,
  useInStoreCustomers,
  useInStoreInvoices,
  useInStorePayments,
  useInStorePurchases,
} from "@/lib/in-store/stores";
import type { InStoreDateRangeKey } from "@/lib/in-store/types";

/**
 * Live in-store reports overview (`/in-store/reports` — D10).
 * Every KPI, summary row, and exported CSV recalculates directly from filtered records.
 */
export function InStoreReportsListView() {
  const toast = useToast();
  const { value: invoices } = useInStoreInvoices();
  const { value: purchases } = useInStorePurchases();
  const { value: checks } = useInStoreChecks();
  const { value: payments } = useInStorePayments();
  const { value: customers } = useInStoreCustomers();

  const [range, setRange] = useState<InStoreDateRangeKey>("all");
  const [computedAtIso, setComputedAtIso] = useState(() => new Date().toISOString());

  const stats = useMemo<InStoreStatCardProps[]>(() => {
    const counts = getInStoreReportStats(invoices, customers, range);
    return [
      {
        title: "فروش کل",
        value: counts.totalSales,
        unit: "تومان",
        variant: "green",
        icon: <WalletIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "تعداد فاکتور",
        value: counts.invoiceCount,
        unit: "فاکتور",
        variant: "blue",
        icon: <ReceiptIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "میانگین فروش",
        value: counts.averageSale,
        unit: "تومان",
        variant: "purple",
        icon: <TrendingUpIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "مانده دریافت",
        value: counts.receivableBalance,
        unit: "تومان",
        variant: "amber",
        icon: <BarChartIcon className="h-4.5 w-4.5" />,
      },
    ];
  }, [invoices, customers, range]);

  const summaries = useMemo<InStoreReportSummary[]>(
    () =>
      buildInStoreReportSummaries({
        invoices,
        purchases,
        checks,
        payments,
        customers,
        range,
        computedAtIso,
      }),
    [invoices, purchases, checks, payments, customers, range, computedAtIso],
  );

  const handleRangeChange = (next: InStoreDateRangeKey) => {
    setRange(next);
    setComputedAtIso(new Date().toISOString());
  };

  const handleExportCsv = () => {
    downloadCsvFile(
      `in-store-reports-${range}.csv`,
      ["نوع گزارش", "بازه زمانی", "تعداد", "مبلغ (تومان)", "آخرین محاسبه"],
      summaries.map((item) => [
        item.title,
        item.rangeLabel,
        item.count,
        item.amount,
        item.updatedLabel,
      ]),
    );
    toast.success("فایل CSV گزارش‌های فیلترشده آماده و دانلود شد.");
  };

  const columns = useMemo<InStoreTableColumn<InStoreReportSummary>[]>(
    () => [
      {
        key: "title",
        header: "نوع گزارش",
        cell: (item) => (
          <Link
            href={`/in-store/reports/${item.slug}`}
            className="font-bold text-brand-dark transition-colors hover:text-brand-primary"
          >
            {item.title}
          </Link>
        ),
      },
      {
        key: "rangeLabel",
        header: "بازه زمانی",
        cell: (item) => (
          <span className="whitespace-nowrap rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
            {item.rangeLabel}
          </span>
        ),
      },
      {
        key: "count",
        header: "تعداد",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-text-primary">
            {formatAdminNumber(item.count)} مورد
          </span>
        ),
      },
      {
        key: "amount",
        header: "مبلغ (تومان)",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-brand-dark">
            {formatToman(item.amount)}
          </span>
        ),
      },
      {
        key: "updatedLabel",
        header: "آخرین محاسبه",
        cell: (item) => (
          <span className="whitespace-nowrap text-[11px] tabular-nums text-text-muted">
            {item.updatedLabel}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <InStoreListPage<InStoreReportSummary>
      title="گزارش‌ها"
      subtitle="محاسبه‌ی زنده فروش، دریافت‌ها و وضعیت حساب‌های حضوری بر اساس بازه‌ی انتخاب‌شده"
      primaryAction={
        <Button
          type="button"
          size="md"
          onClick={handleExportCsv}
          startIcon={<DownloadIcon className="h-4 w-4" />}
        >
          دریافت خروجی
        </Button>
      }
      stats={stats}
      listTitle="فهرست گزارش‌های زنده"
      listSubtitle="برای مشاهده نمودار و ریز رکوردهای هر گزارش، روی دکمه‌ی «مشاهده» کلیک کنید."
      items={summaries}
      columns={columns}
      getRowKey={(item) => item.slug}
      getSearchText={(item) => `${item.title} ${item.rangeLabel}`}
      extraFilters={
        <select
          value={range}
          onChange={(event) =>
            handleRangeChange(event.target.value as InStoreDateRangeKey)
          }
          aria-label="فیلتر بازه زمانی گزارش"
          className="h-10 min-w-[152px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary transition-colors focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
        >
          {IN_STORE_DATE_RANGE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      }
      searchPlaceholder="جستجو در عنوان گزارش..."
      renderActions={(item) => (
        <Button
          href={`/in-store/reports/${item.slug}`}
          variant="surface"
          size="xs"
          startIcon={<EyeIcon className="h-3.5 w-3.5" />}
        >
          مشاهده
        </Button>
      )}
      pageSize={5}
      emptyTitle="گزارشی یافت نشد"
    />
  );
}
