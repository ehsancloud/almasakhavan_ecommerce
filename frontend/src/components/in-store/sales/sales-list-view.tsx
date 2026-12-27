"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  CheckIcon,
  ClockIcon,
  PlusIcon,
  ReceiptIcon,
  WalletIcon,
} from "@/components/icons";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import {
  InStoreListPage,
  type InStoreTableColumn,
} from "@/components/in-store/ui/in-store-list-page";
import type { InStoreStatCardProps } from "@/components/in-store/ui/in-store-stat-card";
import { Button } from "@/components/ui/button";
import {
  formatInvoiceCode,
  formatJalaliDate,
  formatToman,
} from "@/lib/in-store/format";
import { SALE_PAYMENT_METHOD_LABELS } from "@/lib/in-store/mock-data";
import { getInStoreSalesStats, useInStoreInvoices } from "@/lib/in-store/stores";
import type { InStoreInvoice } from "@/lib/in-store/types";

const SALE_STATUS_OPTIONS = [
  { value: "settled", label: "تسویه شده" },
  { value: "pending", label: "در انتظار" },
  { value: "cancelled", label: "لغو شده" },
];

/**
 * In-store sales list page (`/in-store/sales`).
 */
export function InStoreSalesListView() {
  const { value: invoices } = useInStoreInvoices();

  const stats = useMemo<InStoreStatCardProps[]>(() => {
    const counts = getInStoreSalesStats(invoices);
    return [
      {
        title: "فروش امروز",
        value: counts.todaySalesAmount,
        unit: "تومان",
        variant: "green",
        icon: <WalletIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "تعداد فاکتور امروز",
        value: counts.todayInvoiceCount,
        unit: "فاکتور",
        variant: "blue",
        icon: <ReceiptIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "تسویه شده (کل)",
        value: counts.settledCount,
        unit: "فاکتور",
        variant: "purple",
        icon: <CheckIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "مانده قابل دریافت (کل)",
        value: counts.receivableBalance,
        unit: "تومان",
        variant: "amber",
        icon: <ClockIcon className="h-4.5 w-4.5" />,
      },
    ];
  }, [invoices]);

  const columns = useMemo<InStoreTableColumn<InStoreInvoice>[]>(
    () => [
      {
        key: "code",
        header: "شماره فاکتور",
        cell: (item) => (
          <Link
            href={`/in-store/sales/${item.code}/edit`}
            dir="ltr"
            className="inline-block whitespace-nowrap font-mono text-xs font-bold text-brand-dark transition-colors hover:text-brand-primary"
          >
            {formatInvoiceCode(item.code)}
          </Link>
        ),
      },
      {
        key: "customer",
        header: "مشتری",
        cell: (item) => (
          <Link
            href={`/in-store/customers/${item.customerId}`}
            className="font-bold text-text-primary transition-colors hover:text-brand-primary"
          >
            {item.customerName}
          </Link>
        ),
      },
      {
        key: "date",
        header: "تاریخ",
        cell: (item) => (
          <span className="whitespace-nowrap tabular-nums text-text-muted">
            {formatJalaliDate(item.date)}
          </span>
        ),
      },
      {
        key: "total",
        header: "مبلغ کل",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-brand-dark">
            {formatToman(item.total)}
          </span>
        ),
      },
      {
        key: "paymentMethod",
        header: "نحوه پرداخت",
        cell: (item) => (
          <span className="whitespace-nowrap rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
            {SALE_PAYMENT_METHOD_LABELS[item.paymentMethod]}
          </span>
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

  return (
    <InStoreListPage<InStoreInvoice>
      title="فروش حضوری"
      subtitle="فاکتورهای سرور و وضعیت تسویه؛ آمار بالا فاکتورهای لغوشده را حساب نمی‌کند (فروش/تعداد امروز، تسویه و مانده کل)"
      primaryAction={
        <Button
          href="/in-store/sales/new"
          size="md"
          startIcon={<PlusIcon className="h-4 w-4" />}
        >
          ثبت فروش جدید
        </Button>
      }
      stats={stats}
      listTitle="فهرست فروش حضوری"
      items={invoices}
      columns={columns}
      getRowKey={(item) => item.code}
      getSearchText={(item) =>
        `${item.code} ${formatInvoiceCode(item.code)} ${item.customerName} ${SALE_PAYMENT_METHOD_LABELS[item.paymentMethod]}`
      }
      getDate={(item) => item.date}
      getStatus={(item) => item.status}
      statusOptions={SALE_STATUS_OPTIONS}
      searchPlaceholder="جستجو بر اساس شماره فاکتور یا مشتری..."
      getEditHref={(item) => `/in-store/sales/${item.code}/edit`}
      pageSize={5}
      emptyTitle="فاکتوری یافت نشد"
    />
  );
}
