"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  PlusIcon,
  RefreshIcon,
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
  formatToman,
  toPersianDigits,
} from "@/lib/in-store/format";
import { useUnifiedCustomers, type UnifiedCustomer } from "@/lib/customers/unified-store";
import {
  computeCustomerCounts,
  dedupeCountableCustomers,
} from "@/lib/customers/customer-counts";
import { BALANCE_TYPE_LABELS } from "@/lib/in-store/mock-data";
import { useInStoreInvoices } from "@/lib/in-store/stores";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";

const CUSTOMER_STATUS_OPTIONS = [
  { value: "active", label: "فعال" },
  { value: "inactive", label: "غیرفعال" },
];

/**
 * In-store customers list (`/in-store/customers`).
 */
export function InStoreCustomersListView() {
  const { customers: unifiedRaw } = useUnifiedCustomers();
  const { value: invoices } = useInStoreInvoices();
  // SAME unified source + definitions as admin customers/dashboard:
  // online users + POS parties merged by mobile, test records excluded.
  // (Previously POS counted parties + the order-derived admin store,
  // which disagreed with the admin unique count by construction.)
  const unified = useMemo(
    () => (IS_LIVE_API ? dedupeCountableCustomers(unifiedRaw) : unifiedRaw),
    [unifiedRaw],
  );
  const customers = useMemo(
    () => unified.filter((c) => c.channels.includes("in_store")),
    [unified],
  );
  const counts = useMemo(
    () => computeCustomerCounts(unified, "in_store"),
    [unified],
  );

  const invoiceTotalsByCustomer = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const invoice of invoices) {
      if (invoice.status === "cancelled") continue;
      const prev = map.get(invoice.customerId) ?? { count: 0, total: 0 };
      map.set(invoice.customerId, {
        count: prev.count + 1,
        total: prev.total + invoice.total,
      });
    }
    return map;
  }, [invoices]);

  const stats = useMemo<InStoreStatCardProps[]>(() => {
    const totalDebt = customers
      .filter((c) => c.balanceType === "debtor")
      .reduce((sum, c) => sum + c.balance, 0);
    return [
      {
        title: "کل مشتریان حضوری",
        value: counts.total,
        unit: "نفر",
        variant: "green",
        icon: <UsersIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "مشتریان فعال حضوری",
        value: counts.active,
        unit: "نفر",
        variant: "blue",
        icon: <PlusIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "کل پرونده‌های یکتا",
        value: counts.uniqueTotal,
        unit: "مشتری",
        variant: "purple",
        icon: <RefreshIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "مانده بدهی",
        value: totalDebt,
        unit: "تومان",
        variant: "amber",
        icon: <WalletIcon className="h-4.5 w-4.5" />,
      },
    ];
  }, [customers, counts]);

  const columns = useMemo<InStoreTableColumn<UnifiedCustomer>[]>(
    () => [
      {
        key: "fullName",
        header: "نام مشتری",
        cell: (item) => (
          <Link
            href={`/in-store/customers/${item.partyId ?? item.id}`}
            className="flex min-w-[160px] items-center gap-2.5 font-bold text-brand-dark transition-colors hover:text-brand-primary"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-brand-dark">
              {item.fullName.trim().slice(0, 1) || "م"}
            </span>
            <span className="truncate">{item.fullName}</span>
          </Link>
        ),
      },
      {
        key: "mobile",
        header: "شماره همراه",
        cell: (item) => (
          <span dir="ltr" className="whitespace-nowrap tabular-nums text-text-primary">
            {toPersianDigits(item.mobile)}
          </span>
        ),
      },
      {
        key: "invoiceCount",
        header: "تعداد فاکتور",
        cell: (item) => {
          const summary = invoiceTotalsByCustomer.get(item.id);
          return (
            <span className="whitespace-nowrap font-bold tabular-nums text-text-primary">
              {formatAdminNumber(summary?.count ?? 0)} فاکتور
            </span>
          );
        },
      },
      {
        key: "totalPurchases",
        header: "مجموع خرید",
        cell: (item) => {
          const summary = invoiceTotalsByCustomer.get(item.id);
          return (
            <span className="whitespace-nowrap font-bold tabular-nums text-brand-dark">
              {formatToman(summary?.total ?? 0)}
            </span>
          );
        },
      },
      {
        key: "balance",
        header: "مانده حساب",
        cell: (item) => (
          <div className="whitespace-nowrap">
            <span
              className={cn(
                "font-bold tabular-nums",
                item.balanceType === "debtor"
                  ? "text-rose-text"
                  : item.balanceType === "creditor"
                    ? "text-brand-primary"
                    : "text-text-muted",
              )}
            >
              {formatToman(item.balance)}
            </span>
            <span className="ms-1.5 text-[10px] text-text-muted">
              ({BALANCE_TYPE_LABELS[item.balanceType]})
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
    [invoiceTotalsByCustomer],
  );

  return (
    <InStoreListPage<UnifiedCustomer>
      title="مشتریان حضوری"
      subtitle={`نمای حضوری از پرونده‌ی یکتای مشتریان (کلید: موبایل)؛ جدید امروز ${formatAdminNumber(counts.newToday)} نفر، جدید ۳۰ روز ${formatAdminNumber(counts.new30d)} نفر، مشترک با آنلاین ${formatAdminNumber(counts.sharedWithOtherChannel)} پرونده؛ آزمایشی/حذف‌شده در آمار نیستند`}
      primaryAction={
        <Button
          href="/in-store/customers/new"
          size="md"
          startIcon={<PlusIcon className="h-4 w-4" />}
        >
          ثبت مشتری
        </Button>
      }
      stats={stats}
      listTitle="فهرست مشتریان حضوری"
      items={customers}
      columns={columns}
      getRowKey={(item) => item.id}
      getSearchText={(item) =>
        `${item.fullName} ${item.mobile} ${item.nationalCode} ${item.address}`
      }
      getDate={(item) => item.createdAt}
      getStatus={(item) => item.status}
      statusOptions={CUSTOMER_STATUS_OPTIONS}
      searchPlaceholder="جستجو بر اساس نام یا موبایل..."
      getEditHref={(item) => `/in-store/customers/${item.partyId ?? item.id}/edit`}
      pageSize={5}
      emptyTitle="مشتری یافت نشد"
    />
  );
}
