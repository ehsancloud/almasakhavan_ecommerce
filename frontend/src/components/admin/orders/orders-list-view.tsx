"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  CheckIcon,
  ClockIcon,
  DownloadIcon,
  EyeIcon,
  ReceiptIcon,
  TruckIcon,
} from "@/components/icons";
import {
  AdminListPage,
  type AdminTableColumn,
} from "@/components/admin/ui/list-page";
import type { AdminStatCardProps } from "@/components/admin/ui/stat-card";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import type { AdminOrder } from "@/lib/admin/crm-types";
import { formatJalaliDate, formatToman, toPersianDigits } from "@/lib/admin/format";
import {
  exportOrdersCsv,
  formatOrderNumber,
  getOrderStats,
  ORDER_STATUS_OPTIONS,
  useAdminOrders,
} from "@/lib/admin/orders-store";

/**
 * Orders list page reusing Stage 1 `AdminListPage`.
 * Accessible to `super_admin` (full) and `support` (read-only); blocked for `writer`.
 */
export function AdminOrdersListView() {
  const toast = useToast();
  const { orders } = useAdminOrders();

  const stats = useMemo<AdminStatCardProps[]>(() => {
    const counts = getOrderStats(orders);
    return [
      {
        title: "کل سفارش‌ها",
        value: counts.total,
        growthPercent: 11,
        progress: 86,
        tone: "primary",
        icon: <ReceiptIcon className="h-5 w-5" />,
      },
      {
        title: "در انتظار بررسی",
        value: counts.pendingReview,
        growthPercent: -6,
        progress: 28,
        tone: "warning",
        icon: <ClockIcon className="h-5 w-5" />,
      },
      {
        title: "در حال پردازش",
        value: counts.processing,
        growthPercent: 8,
        progress: 54,
        tone: "info",
        icon: <TruckIcon className="h-5 w-5" />,
      },
      {
        title: "تحویل شده",
        value: counts.delivered,
        growthPercent: 14,
        progress: 93,
        tone: "dark",
        icon: <CheckIcon className="h-5 w-5" />,
      },
    ];
  }, [orders]);

  const columns = useMemo<AdminTableColumn<AdminOrder>[]>(
    () => [
      {
        key: "code",
        header: "شماره سفارش",
        cell: (item) => (
          <Link
            href={`/admin/orders/${item.code.replace(/^#+/, "")}`}
            className="whitespace-nowrap font-bold tabular-nums text-brand-dark transition-colors hover:text-brand-primary"
          >
            {formatOrderNumber(item.code)}
          </Link>
        ),
      },
      {
        key: "customer",
        header: "مشتری",
        cell: (item) => (
          <div className="min-w-[150px]">
            <Link
              href={`/admin/customers/${item.customerId}`}
              className="block truncate font-bold text-text-primary transition-colors hover:text-brand-primary"
            >
              {item.customerName}
            </Link>
            <p dir="ltr" className="text-end text-[10px] tabular-nums text-text-muted">
              {toPersianDigits(item.customerMobile)}
            </p>
          </div>
        ),
      },
      {
        key: "total",
        header: "مبلغ کل (تومان)",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-brand-dark">
            {formatToman(item.total)}
          </span>
        ),
      },
      {
        key: "date",
        header: "تاریخ",
        cell: (item) => (
          <span className="whitespace-nowrap tabular-nums text-text-muted">
            {formatJalaliDate(item.createdAt)}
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

  const handleExport = () => {
    exportOrdersCsv(orders);
    toast.success("خروجی CSV سفارش‌ها آماده و دانلود شد.");
  };

  return (
    <AdminListPage<AdminOrder>
      title="سفارشات"
      subtitle="مشاهده، پیگیری وضعیت ارسال و مدیریت سفارش‌های ثبت‌شده در فروشگاه"
      breadcrumbItems={[{ label: "داشبورد", href: "/admin" }, { label: "سفارشات" }]}
      primaryAction={
        <Button
          variant="outline"
          size="md"
          onClick={handleExport}
          startIcon={<DownloadIcon className="h-4 w-4" />}
        >
          خروجی سفارش‌ها
        </Button>
      }
      stats={stats}
      listTitle="فهرست سفارشات"
      listSubtitle="جستجو بر اساس شماره سفارش، نام مشتری یا شماره همراه"
      items={orders}
      columns={columns}
      getRowKey={(item) => item.code}
      getSearchText={(item) =>
        `${item.code} ${formatOrderNumber(item.code)} ${item.customerName} ${item.customerMobile}`
      }
      getStatus={(item) => item.status}
      statusOptions={ORDER_STATUS_OPTIONS}
      searchPlaceholder="جستجو در سفارشات..."
      renderActions={(item) => (
        <Button
          href={`/admin/orders/${item.code.replace(/^#+/, "")}`}
          variant="surface"
          size="xs"
          startIcon={<EyeIcon className="h-3.5 w-3.5" />}
        >
          مشاهده
        </Button>
      )}
      pageSize={5}
      emptyTitle="سفارشی یافت نشد"
      emptyDescription="عبارت جستجو یا فیلتر وضعیت را تغییر دهید."
    />
  );
}
