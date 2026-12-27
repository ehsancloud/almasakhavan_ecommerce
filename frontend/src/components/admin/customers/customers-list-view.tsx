"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  CheckIcon,
  EditIcon,
  EyeIcon,
  PlusIcon,
  RefreshIcon,
  UsersIcon,
} from "@/components/icons";
import { Can } from "@/components/admin/can";
import {
  AdminListPage,
  type AdminTableColumn,
} from "@/components/admin/ui/list-page";
import type { AdminStatCardProps } from "@/components/admin/ui/stat-card";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { Button } from "@/components/ui/button";
import { useUnifiedCustomers, type UnifiedCustomer } from "@/lib/customers/unified-store";
import {
  computeCustomerCounts,
  dedupeCountableCustomers,
} from "@/lib/customers/customer-counts";
import { IS_LIVE_API } from "@/config/env";
import {
  formatAdminNumber,
  formatToman,
  toPersianDigits,
} from "@/lib/admin/format";

const CUSTOMER_STATUS_OPTIONS = [
  { value: "active", label: "فعال" },
  { value: "inactive", label: "غیرفعال" },
  { value: "blocked", label: "مسدود شده" },
];

/**
 * Customers list page reusing Stage 1 `AdminListPage`.
 * `super_admin` has create/edit/view; `support` has read-only view; `writer` gets 403.
 */
export function AdminCustomersListView() {
  const { customers: unifiedRaw } = useUnifiedCustomers();
  // Live: one deduped, test-free list drives rows AND every count, so
  // کل/فعال/جدید/یکتا always reconcile with each other and with POS.
  const unified = useMemo(
    () => (IS_LIVE_API ? dedupeCountableCustomers(unifiedRaw) : unifiedRaw),
    [unifiedRaw],
  );
  const customers = useMemo(
    () => unified.filter((c) => c.channels.includes("online")),
    [unified],
  );
  const counts = useMemo(
    () => computeCustomerCounts(unified, "online"),
    [unified],
  );

  const stats = useMemo<AdminStatCardProps[]>(() => {
    return [
      {
        title: "کل مشتریان آنلاین",
        value: counts.total,
        growthPercent: 14,
        progress: 82,
        tone: "primary",
        icon: <UsersIcon className="h-5 w-5" />,
      },
      {
        title: "مشتریان فعال آنلاین",
        value: counts.active,
        growthPercent: 9,
        progress: Math.round((counts.active / Math.max(counts.total, 1)) * 100),
        tone: "dark",
        icon: <CheckIcon className="h-5 w-5" />,
      },
      {
        // Mock seed dates are historical, so mock keeps the shared card.
        title: IS_LIVE_API ? "جدید آنلاین (۳۰ روز)" : "مشترک با حضوری",
        value: IS_LIVE_API ? counts.new30d : counts.sharedWithOtherChannel,
        growthPercent: 18,
        progress: 64,
        tone: "info",
        icon: <PlusIcon className="h-5 w-5" />,
      },
      {
        title: "کل پرونده‌های یکتا",
        value: counts.uniqueTotal,
        growthPercent: 5,
        progress: 72,
        tone: "warning",
        icon: <RefreshIcon className="h-5 w-5" />,
      },
    ];
  }, [counts]);

  const columns = useMemo<AdminTableColumn<UnifiedCustomer>[]>(
    () => [
      {
        key: "fullName",
        header: "نام مشتری",
        cell: (item) => (
          <div className="flex min-w-[180px] items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-brand-dark">
              {item.fullName.trim().slice(0, 1) || "م"}
            </span>
            <div className="min-w-0">
              <Link
                href={`/admin/customers/${item.userId ?? item.id}`}
                className="block truncate font-bold text-brand-dark transition-colors hover:text-brand-primary"
              >
                {item.fullName}
              </Link>
              <p className="truncate text-[10px] text-text-muted">
                {item.city} ·{" "}
                {item.channels.map((ch) => (ch === "online" ? "آنلاین" : "حضوری")).join(" و ")}
              </p>
            </div>
          </div>
        ),
      },
      {
        key: "mobile",
        header: "شماره همراه",
        cell: (item) => (
          <span dir="ltr" className="inline-block whitespace-nowrap tabular-nums text-text-primary">
            {toPersianDigits(item.mobile)}
          </span>
        ),
      },
      {
        key: "orderCount",
        header: "تعداد سفارش",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-text-primary">
            {formatAdminNumber(item.orderCountBaseline)} سفارش
          </span>
        ),
      },
      {
        key: "totalSpent",
        header: "مجموع خرید",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-brand-dark">
            {formatToman(item.totalSpentBaseline)}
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
    <AdminListPage<UnifiedCustomer>
      title="مشتریان"
      subtitle={`نمای آنلاین از پرونده‌ی یکتای مشتریان (کلید: موبایل)؛ جدید امروز ${formatAdminNumber(counts.newToday)} نفر، مشترک با حضوری ${formatAdminNumber(counts.sharedWithOtherChannel)} پرونده؛ رکوردهای آزمایشی/حذف‌شده در آمار نیستند و مسدودها در «کل» هستند نه «فعال»`}
      breadcrumbItems={[{ label: "داشبورد", href: "/admin" }, { label: "مشتریان" }]}
      primaryAction={
        <Can permission="customers.create">
          <Button
            href="/admin/customers/new"
            size="md"
            startIcon={<PlusIcon className="h-4 w-4" />}
          >
            مشتری جدید
          </Button>
        </Can>
      }
      stats={stats}
      listTitle="فهرست مشتریان"
      listSubtitle="جستجو بر اساس نام، شماره همراه، ایمیل یا شهر"
      items={customers}
      columns={columns}
      getRowKey={(item) => item.id}
      getSearchText={(item) =>
        `${item.fullName} ${item.mobile} ${item.email} ${item.city} ${item.province}`
      }
      getStatus={(item) => item.status}
      statusOptions={CUSTOMER_STATUS_OPTIONS}
      searchPlaceholder="جستجو در مشتریان..."
      renderActions={(item) => (
        <>
          <Button
            href={`/admin/customers/${item.userId ?? item.id}`}
            variant="surface"
            size="xs"
            startIcon={<EyeIcon className="h-3.5 w-3.5" />}
          >
            مشاهده
          </Button>
          <Can permission="customers.edit">
            <Button
              href={`/admin/customers/${item.userId ?? item.id}/edit`}
              variant="outline"
              size="xs"
              startIcon={<EditIcon className="h-3.5 w-3.5" />}
            >
              ویرایش
            </Button>
          </Can>
        </>
      )}
      pageSize={5}
      emptyTitle="مشتری یافت نشد"
      emptyDescription="عبارت جستجو یا فیلتر وضعیت را تغییر دهید."
    />
  );
}
