"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  BoxIcon,
  CheckIcon,
  EditIcon,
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
import type { AdminProduct } from "@/lib/admin/catalog-types";
import { useAdminCategories } from "@/lib/admin/categories-store";
import { normalizeCategorySlug } from "@/config/categories";
import { formatAdminNumber, formatToman } from "@/lib/admin/format";
import {
  deleteAdminProduct,
  getActiveVariants,
  getProductDisplayPrice,
  getProductStats,
  getProductTotalStock,
  useAdminProducts,
} from "@/lib/admin/products-store";

const PRODUCT_STATUS_OPTIONS = [
  { value: "active", label: "فعال" },
  { value: "low_stock", label: "موجودی کم" },
  { value: "out_of_stock", label: "ناموجود" },
  { value: "draft", label: "پیش‌نویس" },
];

/**
 * Products list page reusing Stage 1 `AdminListPage`.
 * Supports live search, status + category filters, pagination, edit links, and delete modal.
 */
export function AdminProductsListView() {
  const toast = useToast();
  const { products, syncError } = useAdminProducts();
  const { categories } = useAdminCategories();
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [deleting, setDeleting] = useState<AdminProduct | null>(null);

  const stats = useMemo<AdminStatCardProps[]>(() => {
    const counts = getProductStats(products);
    return [
      {
        title: "کل محصولات",
        value: counts.total,
        growthPercent: 6,
        progress: 82,
        tone: "primary",
        icon: <BoxIcon className="h-5 w-5" />,
      },
      {
        title: "محصولات فعال",
        value: counts.active,
        growthPercent: 4,
        progress: Math.round((counts.active / Math.max(counts.total, 1)) * 100),
        tone: "dark",
        icon: <CheckIcon className="h-5 w-5" />,
      },
      {
        title: "موجودی کم (واریانت)",
        value: counts.lowStock,
        growthPercent: -8,
        progress: 34,
        tone: "warning",
        icon: <AlertTriangleIcon className="h-5 w-5" />,
      },
      {
        title: "ناموجود (واریانت)",
        value: counts.outOfStock,
        growthPercent: 0,
        progress: 14,
        tone: "rose",
        icon: <TrashIcon className="h-5 w-5" />,
      },
    ];
  }, [products]);

  const filteredByCategory = useMemo(() => {
    if (categoryFilter === "all") return products;
    return products.filter((item) => normalizeCategorySlug(item.categorySlug) === categoryFilter);
  }, [products, categoryFilter]);

  // Categories are hardcoded (برنج، زعفران، چای، هل).
  const filterCategories = categories;

  const columns = useMemo<AdminTableColumn<AdminProduct>[]>(
    () => [
      {
        key: "name",
        header: "محصول",
        cell: (item) => {
          const isSpecialSrc =
            item.image.toLowerCase().endsWith(".svg") ||
            item.image.startsWith("data:");
          return (
            <div className="flex min-w-[200px] items-center gap-3">
              <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-surface-light">
                <Image
                  src={item.image}
                  alt={item.name}
                  fill
                  sizes="44px"
                  unoptimized={isSpecialSrc}
                  className="object-contain p-1 mix-blend-multiply"
                />
              </span>
              <div className="min-w-0">
                <Link
                  href={`/admin/products/${item.id}/edit`}
                  className="block truncate font-bold text-brand-dark transition-colors hover:text-brand-primary"
                >
                  {item.name}
                </Link>
                <p dir="ltr" className="truncate text-end font-mono text-[10px] text-text-muted">
                  {item.slug}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        key: "category",
        header: "دسته‌بندی",
        cell: (item) => (
          <span className="whitespace-nowrap rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
            {item.categoryLabel}
          </span>
        ),
      },
      {
        key: "price",
        header: "قیمت (تومان)",
        cell: (item) => {
          const minPrice = getProductDisplayPrice(item);
          const activeCount = getActiveVariants(item).length;
          return (
            <div className="whitespace-nowrap">
              <span className="font-bold tabular-nums text-brand-dark">
                {activeCount > 1 ? `از ${formatToman(minPrice)}` : formatToman(minPrice)}
              </span>
              <span className="block text-[10px] text-text-muted tabular-nums">
                {formatAdminNumber(activeCount)} واریانت فعال
              </span>
            </div>
          );
        },
      },
      {
        key: "stock",
        header: "موجودی کل",
        cell: (item) => (
          <span className="whitespace-nowrap font-bold tabular-nums text-text-primary">
            {item.manageStock
              ? `${formatAdminNumber(getProductTotalStock(item))} ${item.unit}`
              : "نامحدود"}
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

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteAdminProduct(deleting.id);
      toast.success(`محصول «${deleting.name}» با موفقیت حذف شد.`);
      setDeleting(null);
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "حذف محصول ناموفق بود؛ دوباره تلاش کنید.",
      );
    }
  };

  return (
    <>
      {syncError ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-text/30 bg-rose-soft px-4 py-3 text-xs font-bold leading-6 text-rose-text sm:text-[13px]"
        >
          <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            دریافت فهرست محصولات از سرور ناموفق بود؛ فهرست زیر ممکن است به‌روز
            نباشد. ({syncError})
          </span>
        </div>
      ) : null}
      <AdminListPage<AdminProduct>
        title="محصولات"
        subtitle="مدیریت کامل محصولات فروشگاه، قیمت‌گذاری، تصاویر و موجودی انبار"
        breadcrumbItems={[{ label: "داشبورد", href: "/admin" }, { label: "محصولات" }]}
        primaryAction={
          <Can permission="products.create">
            <Button
              href="/admin/products/new"
              size="md"
              startIcon={<PlusIcon className="h-4 w-4" />}
            >
              افزودن محصول
            </Button>
          </Can>
        }
        stats={stats}
        listTitle="فهرست محصولات"
        listSubtitle="جستجو بر اساس نام، نامک یا دسته‌بندی با فیلتر وضعیت و صفحه‌بندی"
        items={filteredByCategory}
        columns={columns}
        getRowKey={(item) => item.id}
        getSearchText={(item) => `${item.name} ${item.slug} ${item.categoryLabel}`}
        getStatus={(item) => item.status}
        statusOptions={PRODUCT_STATUS_OPTIONS}
        searchPlaceholder="جستجو در محصولات..."
        extraFilters={
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="فیلتر دسته‌بندی"
            className="h-10 min-w-[148px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary transition-colors focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
          >
            <option value="all">همه دسته‌ها</option>
            {filterCategories.map((category) => (
              <option key={category.id} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        }
        renderActions={(item) => (
          <>
            <Can permission="products.edit">
              <Button
                href={`/admin/products/${item.id}/edit`}
                variant="surface"
                size="xs"
                startIcon={<EditIcon className="h-3.5 w-3.5" />}
              >
                ویرایش
              </Button>
            </Can>
            <Can permission="products.delete">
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
        emptyTitle="محصولی یافت نشد"
        emptyDescription="عبارت جستجو یا فیلتر وضعیت و دسته‌بندی را تغییر دهید."
        emptyAction={
          <Can permission="products.create">
            <Button
              href="/admin/products/new"
              size="sm"
              startIcon={<PlusIcon className="h-4 w-4" />}
            >
              افزودن محصول جدید
            </Button>
          </Can>
        }
      />

      <AdminModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="حذف محصول"
        description="آیا از حذف این محصول از فهرست نمونه اطمینان دارید؟"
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
          محصول{" "}
          <strong className="font-bold text-brand-dark">«{deleting?.name}»</strong>{" "}
          حذف خواهد شد و آمار نمایش داده‌شده بلافاصله به‌روز می‌شود.
        </p>
      </AdminModal>
    </>
  );
}
