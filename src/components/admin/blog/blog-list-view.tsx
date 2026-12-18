"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  BookOpenIcon,
  EditIcon,
  EyeIcon,
  FileTextIcon,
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
import {
  BLOG_CATEGORY_LABELS,
  BLOG_CATEGORY_OPTIONS,
  deleteAdminBlogPost,
  getBlogStats,
  useAdminBlogPosts,
} from "@/lib/admin/blog-store";
import { formatJalaliDate } from "@/lib/admin/format";
import type { AdminBlogPost } from "@/lib/admin/stage4-types";

const BLOG_STATUS_OPTIONS = [
  { value: "published", label: "منتشر شده" },
  { value: "draft", label: "پیش‌نویس" },
];

/**
 * Blog posts list view accessible to `super_admin` and `writer`; blocked (403) for `support`.
 */
export function AdminBlogListView() {
  const toast = useToast();
  const { posts } = useAdminBlogPosts();
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [deleting, setDeleting] = useState<AdminBlogPost | null>(null);

  const stats = useMemo<AdminStatCardProps[]>(() => {
    const counts = getBlogStats(posts);
    return [
      {
        title: "همه نوشته‌ها",
        value: counts.total,
        growthPercent: 10,
        progress: 78,
        tone: "primary",
        icon: <BookOpenIcon className="h-5 w-5" />,
      },
      {
        title: "منتشر شده",
        value: counts.published,
        growthPercent: 8,
        progress: Math.round((counts.published / Math.max(counts.total, 1)) * 100),
        tone: "dark",
        icon: <FileTextIcon className="h-5 w-5" />,
      },
      {
        title: "پیش‌نویس",
        value: counts.draft,
        growthPercent: -5,
        progress: 26,
        tone: "warning",
        icon: <EditIcon className="h-5 w-5" />,
      },
      {
        title: "بازدید ماه",
        value: counts.monthlyViews,
        growthPercent: 19,
        progress: 86,
        tone: "info",
        icon: <EyeIcon className="h-5 w-5" />,
      },
    ];
  }, [posts]);

  const filteredByCategory = useMemo(() => {
    if (categoryFilter === "all") return posts;
    return posts.filter((post) => post.category === categoryFilter);
  }, [posts, categoryFilter]);

  const columns = useMemo<AdminTableColumn<AdminBlogPost>[]>(
    () => [
      {
        key: "title",
        header: "عنوان نوشته",
        cell: (item) => {
          const isSpecial =
            item.image.toLowerCase().endsWith(".svg") ||
            item.image.startsWith("data:");
          return (
            <div className="flex min-w-[220px] items-center gap-3">
              <span className="relative h-11 w-14 shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-surface-light">
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  sizes="56px"
                  unoptimized={isSpecial}
                  className="object-cover"
                />
              </span>
              <div className="min-w-0">
                <Link
                  href={`/admin/blog/${item.id}/edit`}
                  className="block truncate font-bold text-brand-dark transition-colors hover:text-brand-primary"
                >
                  {item.title}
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
            {BLOG_CATEGORY_LABELS[item.category]}
          </span>
        ),
      },
      {
        key: "author",
        header: "نویسنده",
        cell: (item) => (
          <span className="whitespace-nowrap text-text-primary">{item.author}</span>
        ),
      },
      {
        key: "date",
        header: "تاریخ",
        cell: (item) => (
          <span className="whitespace-nowrap tabular-nums text-text-muted">
            {formatJalaliDate(item.publishedAt)}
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
    deleteAdminBlogPost(deleting.id);
    toast.success(`نوشته «${deleting.title}» با موفقیت حذف شد.`);
    setDeleting(null);
  };

  return (
    <>
      <AdminListPage<AdminBlogPost>
        title="وبلاگ"
        subtitle="مدیریت مقالات آموزشی، راهنمای خرید و دانستنی‌های فروشگاه الماس اخوان"
        breadcrumbItems={[{ label: "داشبورد", href: "/admin" }, { label: "وبلاگ" }]}
        primaryAction={
          <Can permission="blog.create">
            <Button
              href="/admin/blog/new"
              size="md"
              startIcon={<PlusIcon className="h-4 w-4" />}
            >
              نوشته جدید
            </Button>
          </Can>
        }
        stats={stats}
        listTitle="فهرست نوشته‌ها"
        listSubtitle="جستجو بر اساس عنوان، نامک یا نویسنده با فیلتر دسته‌بندی و وضعیت"
        items={filteredByCategory}
        columns={columns}
        getRowKey={(item) => item.id}
        getSearchText={(item) =>
          `${item.title} ${item.slug} ${item.author} ${BLOG_CATEGORY_LABELS[item.category]}`
        }
        getStatus={(item) => item.status}
        statusOptions={BLOG_STATUS_OPTIONS}
        searchPlaceholder="جستجو در نوشته‌ها..."
        extraFilters={
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="فیلتر دسته‌بندی وبلاگ"
            className="h-10 min-w-[148px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary transition-colors focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
          >
            <option value="all">همه دسته‌ها</option>
            {BLOG_CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        }
        renderActions={(item) => (
          <>
            <Can permission="blog.edit">
              <Button
                href={`/admin/blog/${item.id}/edit`}
                variant="surface"
                size="xs"
                startIcon={<EditIcon className="h-3.5 w-3.5" />}
              >
                ویرایش
              </Button>
            </Can>
            <Can permission="blog.delete">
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
        emptyTitle="نوشته‌ای یافت نشد"
        emptyDescription="عبارت جستجو یا فیلتر دسته‌بندی و وضعیت را تغییر دهید."
      />

      <AdminModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="حذف نوشته"
        description="آیا از حذف این مقاله از فهرست نمونه اطمینان دارید؟"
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
          نوشته‌ی{" "}
          <strong className="font-bold text-brand-dark">«{deleting?.title}»</strong>{" "}
          حذف خواهد شد.
        </p>
      </AdminModal>
    </>
  );
}
