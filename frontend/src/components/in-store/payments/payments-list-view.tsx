"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CreditCardIcon,
  PlusIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  UsersIcon,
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
import {
  PAYMENT_DIRECTION_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/in-store/mock-data";
import {
  getInStorePaymentStats,
  useInStoreCustomers,
  useInStorePayments,
} from "@/lib/in-store/stores";
import type { InStorePayment, PaymentDirection } from "@/lib/in-store/types";

const PAYMENT_STATUS_OPTIONS = [
  { value: "recorded", label: "ثبت شده" },
  { value: "pending", label: "در انتظار" },
];

/**
 * Payments & receipts list page (`/in-store/payments`).
 */
export function InStorePaymentsListView() {
  const { value: payments } = useInStorePayments();
  const { value: customers } = useInStoreCustomers();
  const [directionFilter, setDirectionFilter] = useState<
    "all" | PaymentDirection
  >("all");

  const stats = useMemo<InStoreStatCardProps[]>(() => {
    const counts = getInStorePaymentStats(payments, customers);
    return [
      {
        title: "پرداخت‌های امروز",
        value: counts.todayTotal,
        unit: "تومان",
        variant: "blue",
        icon: <CreditCardIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "دریافت این ماه",
        value: counts.monthlyReceived,
        unit: "تومان",
        variant: "green",
        icon: <TrendingUpIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "پرداخت به تأمین‌کننده",
        value: counts.paidToSuppliers,
        unit: "تومان",
        variant: "purple",
        icon: <TrendingDownIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "مانده مشتریان",
        value: counts.customerBalance,
        unit: "تومان",
        variant: "amber",
        icon: <UsersIcon className="h-4.5 w-4.5" />,
      },
    ];
  }, [payments, customers]);

  const filteredPayments = useMemo(() => {
    if (directionFilter === "all") return payments;
    return payments.filter((p) => p.direction === directionFilter);
  }, [payments, directionFilter]);

  const columns = useMemo<InStoreTableColumn<InStorePayment>[]>(
    () => [
      {
        key: "code",
        header: "شماره سند",
        cell: (item) => (
          <div className="min-w-0">
            <Link
              href={`/in-store/payments/${item.code}/edit`}
              dir="ltr"
              className="inline-block whitespace-nowrap font-mono text-xs font-bold text-brand-dark transition-colors hover:text-brand-primary"
            >
              {formatInvoiceCode(item.code)}
            </Link>
            <p className="mt-0.5 text-[11px] text-text-muted">
              {PAYMENT_DIRECTION_LABELS[item.direction]}
            </p>
          </div>
        ),
      },
      {
        key: "party",
        header: "طرف حساب",
        cell: (item) => {
          const isCustomer = item.partyType === "customer";
          const relatedHref = item.relatedInvoiceCode
            ? item.relatedInvoiceCode.startsWith("P-")
              ? `/in-store/purchases/${item.relatedInvoiceCode}/edit`
              : `/in-store/sales/${item.relatedInvoiceCode}/edit`
            : null;
          return (
            <div className="min-w-0">
              {isCustomer ? (
                <Link
                  href={`/in-store/customers/${item.partyId}`}
                  className="font-bold text-text-primary transition-colors hover:text-brand-primary"
                >
                  {item.partyName}
                </Link>
              ) : (
                <span className="font-bold text-text-primary">
                  {item.partyName}
                </span>
              )}
              {relatedHref && item.relatedInvoiceCode && (
                <p className="mt-0.5 text-[11px] text-text-muted">
                  مرتبط با{" "}
                  <Link
                    href={relatedHref}
                    dir="ltr"
                    className="font-mono font-bold text-brand-primary hover:text-brand-dark"
                  >
                    {formatInvoiceCode(item.relatedInvoiceCode)}
                  </Link>
                </p>
              )}
            </div>
          );
        },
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
        key: "method",
        header: "روش",
        cell: (item) => (
          <span className="whitespace-nowrap rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
            {PAYMENT_METHOD_LABELS[item.method]}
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
        key: "status",
        header: "وضعیت",
        cell: (item) => <StatusBadge status={item.status} size="xs" />,
      },
    ],
    [],
  );

  return (
    <InStoreListPage<InStorePayment>
      title="پرداخت‌ها"
      subtitle="دریافت‌ها، پرداخت‌ها و مانده حساب‌ها"
      primaryAction={
        <Button
          href="/in-store/payments/new"
          size="md"
          startIcon={<PlusIcon className="h-4 w-4" />}
        >
          ثبت پرداخت
        </Button>
      }
      stats={stats}
      listTitle="فهرست پرداخت‌ها"
      items={filteredPayments}
      columns={columns}
      getRowKey={(item) => item.code}
      getSearchText={(item) =>
        `${item.code} ${formatInvoiceCode(item.code)} ${item.partyName} ${item.trackingNumber} ${PAYMENT_METHOD_LABELS[item.method]} ${PAYMENT_DIRECTION_LABELS[item.direction]} ${item.checkNumber ?? ""}`
      }
      getDate={(item) => item.date}
      getStatus={(item) => item.status}
      statusOptions={PAYMENT_STATUS_OPTIONS}
      searchPlaceholder="جستجو بر اساس شماره سند، طرف حساب یا پیگیری..."
      getEditHref={(item) => `/in-store/payments/${item.code}/edit`}
      extraFilters={
        <select
          value={directionFilter}
          onChange={(event) =>
            setDirectionFilter(event.target.value as "all" | PaymentDirection)
          }
          aria-label="فیلتر نوع تراکنش"
          className="h-10 min-w-[164px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary transition-colors focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
        >
          <option value="all">همه تراکنش‌ها</option>
          <option value="receive_from_customer">دریافت از مشتری</option>
          <option value="pay_to_supplier">پرداخت به تأمین‌کننده</option>
        </select>
      }
      pageSize={5}
      emptyTitle="سند پرداختی یافت نشد"
    />
  );
}
