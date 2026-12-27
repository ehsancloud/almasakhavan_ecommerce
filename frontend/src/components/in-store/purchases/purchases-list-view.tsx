"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  BoxIcon,
  ClockIcon,
  PlusIcon,
  TruckIcon,
  UsersIcon,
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
  formatAdminNumber,
  formatInvoiceCode,
  formatJalaliDate,
  formatToman,
} from "@/lib/in-store/format";
import {
  DELIVERY_STATUS_LABELS,
  PURCHASE_SETTLEMENT_METHOD_LABELS,
} from "@/lib/in-store/mock-data";
import {
  getInStorePurchaseStats,
  useInStorePurchases,
  useInStoreSuppliers,
} from "@/lib/in-store/stores";
import type { WholesalePurchase } from "@/lib/in-store/types";

const PURCHASE_STATUS_OPTIONS = [
  { value: "settled", label: "تسویه شده" },
  { value: "pending", label: "در انتظار" },
];

/**
 * Wholesale purchases list page (`/in-store/purchases`).
 */
export function InStorePurchasesListView() {
  const { value: purchases } = useInStorePurchases();
  const { value: suppliers } = useInStoreSuppliers();

  const stats = useMemo<InStoreStatCardProps[]>(() => {
    const counts = getInStorePurchaseStats(purchases, suppliers);
    return [
      {
        title: "خرید این ماه",
        value: counts.monthlyAmount,
        unit: "تومان",
        variant: "green",
        icon: <WalletIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "تعداد خریدها",
        value: counts.purchaseCount,
        unit: "سند خرید",
        variant: "blue",
        icon: <BoxIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "تأمین‌کنندگان",
        value: counts.supplierCount,
        unit: "تأمین‌کننده",
        variant: "purple",
        icon: <UsersIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "مانده پرداخت",
        value: counts.payableBalance,
        unit: "تومان",
        variant: "amber",
        icon: <ClockIcon className="h-4.5 w-4.5" />,
      },
    ];
  }, [purchases, suppliers]);

  const columns = useMemo<InStoreTableColumn<WholesalePurchase>[]>(
    () => [
      {
        key: "code",
        header: "شماره خرید",
        cell: (item) => (
          <Link
            href={`/in-store/purchases/${item.code}/edit`}
            dir="ltr"
            className="inline-block whitespace-nowrap font-mono text-xs font-bold text-brand-dark transition-colors hover:text-brand-primary"
          >
            {formatInvoiceCode(item.code)}
          </Link>
        ),
      },
      {
        key: "supplier",
        header: "تأمین‌کننده",
        cell: (item) => (
          <div className="min-w-0">
            <p className="font-bold text-text-primary">{item.supplierName}</p>
            {item.supplierInvoiceNumber && (
              <p
                dir="ltr"
                className="mt-0.5 text-end font-mono text-[11px] text-text-muted sm:text-start"
              >
                فاکتور: {item.supplierInvoiceNumber}
              </p>
            )}
          </div>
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
        key: "bagCount",
        header: "تعداد کیسه",
        cell: (item) => (
          <span className="inline-flex items-center gap-1 whitespace-nowrap font-bold tabular-nums text-brand-dark">
            <TruckIcon className="h-3.5 w-3.5 text-text-muted" />
            {formatAdminNumber(item.bagCount)} کیسه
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
        key: "status",
        header: "وضعیت",
        cell: (item) => <StatusBadge status={item.status} size="xs" />,
      },
    ],
    [],
  );

  return (
    <InStoreListPage<WholesalePurchase>
      title="خرید عمده"
      subtitle="ثبت خرید از تأمین‌کنندگان و پیگیری ورود کالا"
      primaryAction={
        <Button
          href="/in-store/purchases/new"
          size="md"
          startIcon={<PlusIcon className="h-4 w-4" />}
        >
          ثبت خرید عمده
        </Button>
      }
      stats={stats}
      listTitle="فهرست خرید عمده"
      items={purchases}
      columns={columns}
      getRowKey={(item) => item.code}
      getSearchText={(item) =>
        `${item.code} ${formatInvoiceCode(item.code)} ${item.supplierName} ${item.supplierInvoiceNumber} ${DELIVERY_STATUS_LABELS[item.deliveryStatus]} ${PURCHASE_SETTLEMENT_METHOD_LABELS[item.settlementMethod]}`
      }
      getDate={(item) => item.date}
      getStatus={(item) => item.status}
      statusOptions={PURCHASE_STATUS_OPTIONS}
      searchPlaceholder="جستجو بر اساس شماره خرید یا تأمین‌کننده..."
      getEditHref={(item) => `/in-store/purchases/${item.code}/edit`}
      pageSize={5}
      emptyTitle="سند خرید عمده‌ای یافت نشد"
    />
  );
}
