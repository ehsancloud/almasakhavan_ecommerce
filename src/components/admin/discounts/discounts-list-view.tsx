"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CheckIcon,
  EditIcon,
  PlusIcon,
  TagIcon,
  TrashIcon,
  TrendingUpIcon,
} from "@/components/icons";
import { Can } from "@/components/admin/can";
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
  deleteAdminDiscount,
  formatDiscountValue,
  getDiscountStats,
  useAdminDiscounts,
} from "@/lib/admin/discounts-store";
import { formatAdminNumber, toPersianDigits } from "@/lib/admin/format";
import type { AdminDiscount } from "@/lib/admin/stage4-types";

const DISCOUNT_STATUS_OPTIONS = [
  { value: "active", label: "فعال" },
  { value: "inactive", label: "غیرفعال" },
  { value: "expired", label: "منقضی شده" },
];

/**
 * Discount codes list view — strictly accessible to `super_admin`.
 */
export function AdminDiscountsListView() {
  const toast = useToast();
  const { discounts } = useAdminDiscounts();
  const [deleting, setDeleting] = useState<AdminDiscount | null>(null);

  const stats = useMemo<AdminStatCardProps[]>(() => {
    const counts = getDiscountStats(discounts);
    return [
      {
        title: "کل کدها",
        value: counts.total,
        growthPercent: 8,
        progress: 70,
        tone: "primary",
        icon: <TagIcon className="h-5 w-5" />,
      },
      {
        title: "کدهای فعال",
        value: counts.active,
        growthPercent: 12,
        progress: Math.round((counts.active / Math.max(counts.total, 1)) * 100),
        tone: "dark",
        icon: <CheckIcon className="h-5 w-5" />,
      },
      {
        title: "استفاده این ماه",
        value: counts.monthlyUses,
        growthPercent: 16,
        progress: 81,
        tone: "info",
        icon: <TrendingUpIcon className="h-5 w-5" />,
      },
      {
        title: "تخفیف اعطاشده",
        value: counts.totalGrantedAmount,
        unit: "تومان",
        growthPercent: 9,
        progress: 64,
        tone: "warning",
        icon: <TagIcon className="h-5 w-5" />,
      },
    ];
  }, [discounts]);

  const columns = useMemo<AdminTableColumn<AdminDiscount>[]>(
    () => [
      {
        key: "title",
        header: "عنوان / کد",
        cell: (item) => (
          <div className="flex min-w-[200px] items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
              <TagIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <Link
                href={`/admin/discounts/${item.id}/edit`}
                className="font-bold text-brand-dark transition-colors hover:text-brand-primary"
              >
                {item.title}
              </Link>
              <span className="mx-1.5 text-text-muted">·</span>
              <span
                dir="ltr"
                className="inline-block rounded-md bg-background px-1.5 py-0.5 font-mono text-[11px] font-bold text-brand-primary"
              >
                {item.code}
              </span>
            </div>
          </div>
        ),
      },
      {
        key: "type",
        header: "نوع تخفیف",
        cell: (item) => (
          <span className="whitespace-nowrap rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
            {formatDiscountValue(item)}
          </span>
        ),
      },
      {
        key: "usedCount",
        header: "تعداد استفاده",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-text-primary">
            {formatAdminNumber(item.usedCount)}
            {item.usageLimit !== null && (
              <span className="font-normal text-text-muted">
                {" "}
                / {formatAdminNumber(item.usageLimit)}
              </span>
            )}
          </span>
        ),
      },
      {
        key: "endDate",
        header: "تاریخ پایان",
        cell: (item) => (
          <span className="whitespace-nowrap tabular-nums text-text-muted">
            {toPersianDigits(item.endDate)}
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

  const handleConfirmDelete = () => {
    if (!deleting) return;
    deleteAdminDiscount(deleting.id);
    toast.success(`کد تخفیف «${deleting.code}» با موفقیت حذف شد.`);
    setDeleting(null);
  };

  return (
    <>
      <AdminListPage<AdminDiscount>
        title="تخفیف‌ها"
        subtitle="تعریف کدهای تخفیف، ارسال رایگان و مدیریت کمپین‌های مناسبتی فروشگاه"
        breadcrumbItems={[{ label: "داشبورد", href: "/admin" }, { label: "تخفیف‌ها" }]}
        primaryAction={
          <Can permission="discounts.create">
            <Button
              href="/admin/discounts/new"
              size="md"
              startIcon={<PlusIcon className="h-4 w-4" />}
            >
              تخفیف جدید
            </Button>
          </Can>
        }
        stats={stats}
        listTitle="فهرست کدهای تخفیف"
        listSubtitle="جستجو بر اساس عنوان یا کد با فیلتر وضعیت و صفحه‌بندی"
        items={discounts}
        columns={columns}
        getRowKey={(item) => item.id}
        getSearchText={(item) =>
          `${item.title} ${item.code} ${formatDiscountValue(item)}`
        }
        getStatus={(item) => item.status}
        statusOptions={DISCOUNT_STATUS_OPTIONS}
        searchPlaceholder="جستجو در کدهای تخفیف..."
        renderActions={(item) => (
          <>
            <Can permission="discounts.edit">
              <Button
                href={`/admin/discounts/${item.id}/edit`}
                variant="surface"
                size="xs"
                startIcon={<EditIcon className="h-3.5 w-3.5" />}
              >
                ویرایش
              </Button>
            </Can>
            <Can permission="discounts.delete">
              <button
                type="button"
                onClick={() => setDeleting(item)}
                aria-label={`حذف ${item.title}`}
                className="flex h-8 w-8 items-center justify-center rounded-full text-rose-text transition-colors hover:bg-rose-soft cursor-pointer"
              >
                <TrashIcon className="h-3.5 w-3.5" />
              </button>
            </Can>
          </>
        )}
        pageSize={5}
        emptyTitle="کد تخفیفی یافت نشد"
        emptyDescription="عبارت جستجو یا فیلتر وضعیت را تغییر دهید."
      />

      <AdminModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="حذف کد تخفیف"
        description="آیا از حذف این کد تخفیف اطمینان دارید؟"
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setDeleting(null)}>
              انصراف
            </Button>
            <Button
              variant="dark"
              size="sm"
              onClick={handleConfirmDelete}
              className="bg-rose-text text-white hover:bg-rose-text/90"
            >
              تأیید حذف
            </Button>
          </>
        }
      >
        <p className="text-xs leading-6 text-text-primary sm:text-[13px]">
          کد تخفیف{" "}
          <strong className="font-bold text-brand-dark">
            «{deleting?.title} · {deleting?.code}»
          </strong>{" "}
          حذف خواهد شد.
        </p>
      </AdminModal>
    </>
  );
}
