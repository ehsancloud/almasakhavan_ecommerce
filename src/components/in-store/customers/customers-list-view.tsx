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
import { BALANCE_TYPE_LABELS } from "@/lib/in-store/mock-data";
import {
  useInStoreCustomers,
  useInStoreInvoices,
} from "@/lib/in-store/stores";
import { useAdminCustomers } from "@/lib/admin/customers-store";
import { toCanonicalMobile } from "@/lib/mobile";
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
  const { customers: unified } = useUnifiedCustomers();
  const { value: invoices } = useInStoreInvoices();
  // Live mode: parties come from the API-backed in-store customers store
  // (refreshed from GET /in-store/parties), never the unified mock seed.
  // Online customers are only cross-matched by mobile for the shared stat.
  const { value: parties } = useInStoreCustomers();
  const { customers: onlineCustomers } = useAdminCustomers();

  const liveCustomers = useMemo<UnifiedCustomer[]>(() => {
    const onlineMobiles = new Set(
      onlineCustomers
        .map((c) => toCanonicalMobile(c.mobile) ?? c.mobile)
        .filter(Boolean),
    );
    return parties.map((party) => {
      const mobile = toCanonicalMobile(party.mobile) ?? party.mobile;
      return {
        id: party.id,
        fullName: party.fullName,
        mobile,
        email: "",
        landline: party.landline,
        nationalCode: party.nationalCode,
        province: party.province ?? "",
        city: party.city ?? "",
        address: party.address,
        postalCode: "",
        addresses: [],
        group: party.group,
        balance: party.balance,
        balanceType: party.balanceType,
        status: party.status,
        note: party.note,
        channels: onlineMobiles.has(mobile)
          ? ["in_store", "online"]
          : ["in_store"],
        orderCountBaseline: 0,
        totalSpentBaseline: 0,
        lastActivityAt: party.createdAt,
        createdAt: party.createdAt,
      };
    });
  }, [parties, onlineCustomers]);

  const liveTotalUnique = useMemo(() => {
    const mobiles = new Set<string>();
    for (const party of parties) {
      const mobile = toCanonicalMobile(party.mobile) ?? party.mobile;
      if (mobile) mobiles.add(mobile);
    }
    for (const customer of onlineCustomers) {
      const mobile = toCanonicalMobile(customer.mobile) ?? customer.mobile;
      if (mobile) mobiles.add(mobile);
    }
    return mobiles.size;
  }, [parties, onlineCustomers]);

  const customers = useMemo(
    () =>
      IS_LIVE_API
        ? liveCustomers
        : unified.filter((c) => c.channels.includes("in_store")),
    [unified, liveCustomers],
  );
  const totalUnique = IS_LIVE_API ? liveTotalUnique : unified.length;

  const invoiceTotalsByCustomer = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    for (const invoice of invoices) {
      const prev = map.get(invoice.customerId) ?? { count: 0, total: 0 };
      map.set(invoice.customerId, {
        count: prev.count + 1,
        total: prev.total + invoice.total,
      });
    }
    return map;
  }, [invoices]);

  const stats = useMemo<InStoreStatCardProps[]>(() => {
    const active = customers.filter((c) => c.status === "active").length;
    const both = customers.filter((c) => c.channels.length > 1).length;
    const totalDebt = customers
      .filter((c) => c.balanceType === "debtor")
      .reduce((s, c) => s + c.balance, 0);
    return [
      {
        title: "مشتریان فعال (حضوری)",
        value: active,
        unit: "نفر",
        variant: "green",
        icon: <UsersIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "مشترک با آنلاین",
        value: both,
        unit: "پرونده",
        variant: "blue",
        icon: <PlusIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "کل پرونده‌های یکتا",
        value: totalUnique,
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
  }, [customers, totalUnique]);

  const columns = useMemo<InStoreTableColumn<UnifiedCustomer>[]>(
    () => [
      {
        key: "fullName",
        header: "نام مشتری",
        cell: (item) => (
          <Link
            href={`/in-store/customers/${item.id}`}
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
      subtitle="نمای حضوری از پرونده‌ی یکتای مشتریان (کلید یکتا: شماره موبایل)"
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
      getEditHref={(item) => `/in-store/customers/${item.id}/edit`}
      pageSize={5}
      emptyTitle="مشتری یافت نشد"
    />
  );
}
