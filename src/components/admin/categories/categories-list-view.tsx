"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  BoxIcon,
  CheckIcon,
  EditIcon,
  FolderIcon,
  PlusIcon,
  TrashIcon,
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
import type { AdminCategory } from "@/lib/admin/catalog-types";
import {
  deleteAdminCategory,
  getCategoryStats,
  useAdminCategories,
} from "@/lib/admin/categories-store";
import { formatAdminNumber, formatJalaliDate } from "@/lib/admin/format";

const CATEGORY_STATUS_OPTIONS = [
  { value: "active", label: "فعال" },
  { value: "inactive", label: "غیرفعال" },
];

/**
 * Categories list page reusing Stage 1 `AdminListPage`.
 */
export function AdminCategoriesListView() {
  const toast = useToast();
  const { categories } = useAdminCategories();
  const [deleting, setDeleting] = useState<AdminCategory | null>(null);

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const category of categories) {
      map.set(category.id, category.name);
    }
    return map;
  }, [categories]);

  const stats = useMemo<AdminStatCardProps[]>(() => {
    const counts = getCategoryStats(categories);
    return [
      {
        title: "کل دسته‌ها",
        value: counts.total,
        growthPercent: 8,
        progress: 75,
        tone: "primary",
        icon: <FolderIcon className="h-5 w-5" />,
      },
      {
        title: "دسته‌های فعال",
        value: counts.active,
        growthPercent: 5,
        progress: Math.round((counts.active / Math.max(counts.total, 1)) * 100),
        tone: "dark",
        icon: <CheckIcon className="h-5 w-5" />,
      },
      {
        title: "محصولات دسته‌بندی‌شده",
        value: counts.categorizedProducts,
        growthPercent: 10,
        progress: 94,
        tone: "info",
        icon: <BoxIcon className="h-5 w-5" />,
      },
      {
        title: "بدون دسته",
        value: counts.uncategorizedProducts,
        growthPercent: -12,
        progress: 22,
        tone: "warning",
        icon: <AlertTriangleIcon className="h-5 w-5" />,
      },
    ];
  }, [categories]);

  const columns = useMemo<AdminTableColumn<AdminCategory>[]>(
    () => [
      {
        key: "name",
        header: "نام دسته",
        cell: (item) => {
          const parentName = item.parentId ? categoryNameById.get(item.parentId) : null;
          return (
            <div className="flex min-w-[180px] items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-light text-brand-dark">
                <FolderIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <Link
                  href={`/admin/categories/${item.id}/edit`}
                  className="block truncate font-bold text-brand-dark transition-colors hover:text-brand-primary"
                >
                  {item.name}
                </Link>
                {parentName && (
                  <p className="truncate text-[10px] text-text-muted">
                    زیرمجموعه: {parentName}
                  </p>
                )}
              </div>
            </div>
          );
        },
      },
      {
        key: "slug",
        header: "نامک",
        cell: (item) => (
          <span
            dir="ltr"
            className="inline-block rounded-lg bg-background px-2.5 py-1 font-mono text-xs font-bold text-brand-primary"
          >
            {item.slug}
          </span>
        ),
      },
      {
        key: "productCount",
        header: "تعداد محصول",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-text-primary">
            {formatAdminNumber(item.productCount)} محصول
          </span>
        ),
      },
      {
        key: "createdAt",
        header: "تاریخ ایجاد",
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
    [categoryNameById],
  );

  const handleConfirmDelete = () => {
    if (!deleting) return;
    deleteAdminCategory(deleting.id);
    toast.success(`دسته‌بندی «${deleting.name}» با موفقیت حذف شد.`);
    setDeleting(null);
  };

  return (
    <>
      <AdminListPage<AdminCategory>
        title="دسته‌بندی‌ها"
        subtitle="سازمان‌دهی گروه‌های محصول و زیرمجموعه‌ها برای نمایش در فروشگاه"
        breadcrumbItems={[{ label: "داشبورد", href: "/admin" }, { label: "دسته‌بندی‌ها" }]}
        primaryAction={
          <Can permission="categories.create">
            <Button
              href="/admin/categories/new"
              size="md"
              startIcon={<PlusIcon className="h-4 w-4" />}
            >
              دسته‌بندی جدید
            </Button>
          </Can>
        }
        stats={stats}
        listTitle="فهرست دسته‌بندی‌ها"
        listSubtitle="جستجو بر اساس نام یا نامک با فیلتر وضعیت و صفحه‌بندی"
        items={categories}
        columns={columns}
        getRowKey={(item) => item.id}
        getSearchText={(item) => `${item.name} ${item.slug} ${item.description}`}
        getStatus={(item) => item.status}
        statusOptions={CATEGORY_STATUS_OPTIONS}
        searchPlaceholder="جستجو در دسته‌بندی‌ها..."
        renderActions={(item) => (
          <>
            <Can permission="categories.edit">
              <Button
                href={`/admin/categories/${item.id}/edit`}
                variant="surface"
                size="xs"
                startIcon={<EditIcon className="h-3.5 w-3.5" />}
              >
                ویرایش
              </Button>
            </Can>
            <Can permission="categories.delete">
              <button
                type="button"
                onClick={() => setDeleting(item)}
                aria-label={`حذف ${item.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-full text-rose-text transition-colors hover:bg-rose-soft cursor-pointer"
              >
                <TrashIcon className="h-3.5 w-3.5" />
              </button>
            </Can>
          </>
        )}
        pageSize={5}
        emptyTitle="دسته‌بندی یافت نشد"
        emptyDescription="عبارت جستجو یا فیلتر وضعیت را تغییر دهید."
        emptyAction={
          <Can permission="categories.create">
            <Button
              href="/admin/categories/new"
              size="sm"
              startIcon={<PlusIcon className="h-4 w-4" />}
            >
              افزودن دسته‌بندی جدید
            </Button>
          </Can>
        }
      />

      <AdminModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="حذف دسته‌بندی"
        description="آیا از حذف این دسته‌بندی اطمینان دارید؟ زیرمجموعه‌های آن بدون والد خواهند شد."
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
          دسته‌بندی{" "}
          <strong className="font-bold text-brand-dark">«{deleting?.name}»</strong>{" "}
          حذف خواهد شد.
        </p>
      </AdminModal>
    </>
  );
}
