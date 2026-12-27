"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  CheckIcon,
  ClockIcon,
  EyeIcon,
  FileTextIcon,
  HandshakeIcon,
} from "@/components/icons";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import {
  InStoreListPage,
  type InStoreTableColumn,
} from "@/components/in-store/ui/in-store-list-page";
import type { InStoreStatCardProps } from "@/components/in-store/ui/in-store-stat-card";
import { Button } from "@/components/ui/button";
import { formatJalaliDate, toPersianDigits } from "@/lib/in-store/format";
import {
  getWholesaleStats,
  useWholesaleRequests,
  WHOLESALE_STATUS_OPTIONS,
  type WholesaleRequest,
} from "@/lib/wholesale/store";

/**
 * In-store wholesale requests list (`/in-store/wholesale` — D05).
 */
export function InStoreWholesaleListView() {
  const { requests } = useWholesaleRequests();

  const stats = useMemo<InStoreStatCardProps[]>(() => {
    const counts = getWholesaleStats(requests);
    return [
      {
        title: "جدید",
        value: counts.newCount,
        unit: "درخواست",
        variant: "blue",
        icon: <HandshakeIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "در حال پیگیری",
        value: counts.followingCount,
        unit: "درخواست",
        variant: "amber",
        icon: <ClockIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "تبدیل‌شده",
        value: counts.convertedCount,
        unit: "مشتری",
        variant: "green",
        icon: <CheckIcon className="h-4.5 w-4.5" />,
      },
      {
        title: "کل درخواست‌ها",
        value: counts.totalCount,
        unit: "مورد",
        variant: "purple",
        icon: <FileTextIcon className="h-4.5 w-4.5" />,
      },
    ];
  }, [requests]);

  const columns = useMemo<InStoreTableColumn<WholesaleRequest>[]>(
    () => [
      {
        key: "fullName",
        header: "نام متقاضی",
        cell: (item) => (
          <div className="min-w-0">
            <Link
              href={`/in-store/wholesale/${item.id}`}
              className="font-bold text-brand-dark transition-colors hover:text-brand-primary"
            >
              {item.fullName}
            </Link>
            {item.companyName && (
              <p className="mt-0.5 text-[11px] text-text-muted">
                {item.companyName}
              </p>
            )}
          </div>
        ),
      },
      {
        key: "city",
        header: "شهر",
        cell: (item) => <span className="text-text-secondary">{item.city}</span>,
      },
      {
        key: "mobile",
        header: "موبایل",
        cell: (item) => (
          <span dir="ltr" className="whitespace-nowrap font-bold tabular-nums text-text-primary">
            {toPersianDigits(item.mobile)}
          </span>
        ),
      },
      {
        key: "product",
        header: "محصول / مقدار",
        cell: (item) => (
          <div className="min-w-0">
            <p className="text-text-primary">{item.productInterest || "—"}</p>
            {item.approxQuantity && (
              <p className="mt-0.5 text-[11px] text-text-muted">
                {item.approxQuantity}
              </p>
            )}
          </div>
        ),
      },
      {
        key: "createdAt",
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

  return (
    <InStoreListPage<WholesaleRequest>
      title="درخواست‌های عمده"
      subtitle="درخواست‌های ثبت‌شده از صفحه‌ی فروش عمده فروشگاه و وضعیت پیگیری آن‌ها"
      stats={stats}
      listTitle="فهرست درخواست‌های عمده"
      listSubtitle="برای بررسی جزئیات، ثبت یادداشت تماس یا تبدیل به مشتری، از دکمه‌ی «مشاهده» استفاده کنید."
      items={requests}
      columns={columns}
      getRowKey={(item) => item.id}
      getSearchText={(item) =>
        `${item.fullName} ${item.companyName} ${item.city} ${item.mobile} ${item.productInterest}`
      }
      getDate={(item) => item.createdAt}
      getStatus={(item) => item.status}
      statusOptions={WHOLESALE_STATUS_OPTIONS}
      searchPlaceholder="جستجو در نام، شهر، موبایل یا محصول..."
      renderActions={(item) => (
        <Button
          href={`/in-store/wholesale/${item.id}`}
          variant="surface"
          size="xs"
          startIcon={<EyeIcon className="h-3.5 w-3.5" />}
        >
          مشاهده
        </Button>
      )}
      pageSize={8}
      emptyTitle="درخواست خرید عمده‌ای یافت نشد"
    />
  );
}
