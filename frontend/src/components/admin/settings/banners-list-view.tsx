"use client";

import { SafeImage as Image } from "@/components/ui/safe-image";
import Link from "next/link";
import { useState } from "react";
import { EditIcon, EyeIcon, ImageIcon, PlusIcon } from "@/components/icons";
import { AdminCard } from "@/components/admin/ui/fields";
import { AdminModal } from "@/components/admin/ui/modal";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { Button } from "@/components/ui/button";
import { formatAdminNumber, formatJalaliDate } from "@/lib/admin/format";
import {
  DEFAULT_BANNERS,
  SETTINGS_STORAGE_KEYS,
  usePersistedSetting,
  type AdminBannerItem,
} from "@/lib/admin/settings-store";

/**
 * 7. Banners list view (`super_admin` and `writer`).
 */
export function AdminBannersListView() {
  const store = usePersistedSetting(
    SETTINGS_STORAGE_KEYS.banners,
    DEFAULT_BANNERS,
  );
  const [previewBanner, setPreviewBanner] = useState<AdminBannerItem | null>(null);

  const activeCount = store.value.filter((b) => b.status === "active").length;
  const draftCount = store.value.filter((b) => b.status === "draft").length;
  const latestUpdate = store.value
    .map((b) => b.updatedAt)
    .sort()
    .reverse()[0];

  return (
    <>
      <div className="flex flex-col gap-5 sm:gap-6">
        <AdminPageHeader
          title="مدیریت بنرها"
          subtitle="کنترل بنرهای تبلیغاتی، فروش عمده و جایگاه‌های نمایشی در فروشگاه"
          breadcrumbItems={[
            { label: "داشبورد", href: "/admin" },
            { label: "تنظیمات سایت", href: "/admin/settings" },
            { label: "بنرها" },
          ]}
          action={
            <Button
              href="/admin/settings/banners/new"
              size="md"
              startIcon={<PlusIcon className="h-4 w-4" />}
            >
              بنر جدید
            </Button>
          }
        />

        {/* Compact stats strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-brand-primary/15 bg-surface-card px-4 py-3.5 shadow-card">
            <p className="text-[11px] font-bold text-text-muted">بنر فعال</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-brand-primary">
              {formatAdminNumber(activeCount)}
            </p>
          </div>
          <div className="rounded-2xl border border-warning-text/15 bg-surface-card px-4 py-3.5 shadow-card">
            <p className="text-[11px] font-bold text-text-muted">پیش‌نویس</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-warning-text">
              {formatAdminNumber(draftCount)}
            </p>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-surface-card px-4 py-3.5 shadow-card">
            <p className="text-[11px] font-bold text-text-muted">محل نمایش</p>
            <p className="mt-1 text-sm font-bold text-brand-dark">صفحه اصلی</p>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-surface-card px-4 py-3.5 shadow-card">
            <p className="text-[11px] font-bold text-text-muted">آخرین ویرایش</p>
            <p className="mt-1 text-sm font-bold tabular-nums text-brand-dark">
              {latestUpdate ? formatJalaliDate(latestUpdate) : "—"}
            </p>
          </div>
        </div>

        {/* Banners list */}
        <AdminCard
          title="فهرست بنرها"
          subtitle="برای تغییر محتوا یا تصویر روی «ویرایش بنر» کلیک کنید"
          bodyClassName="p-4 sm:p-5"
        >
          <ul className="flex flex-col gap-3">
            {store.value
              .slice()
              .sort((a, b) => a.displayOrder - b.displayOrder)
              .map((banner) => {
                const isDataUrl = banner.image.startsWith("data:");
                return (
                  <li
                    key={banner.id}
                    className="flex flex-col gap-3.5 rounded-2xl border border-border-subtle bg-background/50 p-3.5 transition-colors hover:border-brand-primary/25 sm:flex-row sm:items-center"
                  >
                    <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-surface-light sm:w-40">
                      <Image
                        src={banner.image}
                        alt={banner.altText || banner.title}
                        fill
                        sizes="160px"
                        unoptimized={isDataUrl}
                        className="object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/settings/banners/${banner.id}/edit`}
                          className="truncate text-sm font-bold text-brand-dark transition-colors hover:text-brand-primary"
                        >
                          {banner.title}
                        </Link>
                        <StatusBadge status={banner.status} size="xs" />
                      </div>
                      <p className="mt-1 text-xs text-text-muted">{banner.placement}</p>
                      <p className="mt-1 line-clamp-1 text-[11px] text-text-muted/85">
                        {banner.shortText}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setPreviewBanner(banner)}
                        startIcon={<EyeIcon className="h-3.5 w-3.5" />}
                      >
                        مشاهده
                      </Button>
                      <Button
                        href={`/admin/settings/banners/${banner.id}/edit`}
                        variant="surface"
                        size="xs"
                        startIcon={<EditIcon className="h-3.5 w-3.5" />}
                      >
                        ویرایش بنر
                      </Button>
                    </div>
                  </li>
                );
              })}
          </ul>
        </AdminCard>
      </div>

      <AdminModal
        open={previewBanner !== null}
        onClose={() => setPreviewBanner(null)}
        title={previewBanner?.title ?? "پیش‌نمایش بنر"}
        description={previewBanner?.placement}
        size="lg"
        footer={
          previewBanner && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPreviewBanner(null)}
              >
                بستن
              </Button>
              <Button
                href={`/admin/settings/banners/${previewBanner.id}/edit`}
                size="sm"
                startIcon={<ImageIcon className="h-3.5 w-3.5" />}
              >
                ویرایش بنر
              </Button>
            </>
          )
        }
      >
        {previewBanner && (
          <div className="flex flex-col gap-3">
            <div className="relative aspect-[16/7] w-full overflow-hidden rounded-2xl border border-border-subtle bg-surface-light">
              <Image
                src={previewBanner.image}
                alt={previewBanner.altText || previewBanner.title}
                fill
                sizes="640px"
                unoptimized={previewBanner.image.startsWith("data:")}
                className="object-cover"
              />
            </div>
            <p className="text-xs leading-6 text-text-primary">
              {previewBanner.shortText}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-text-muted">
              <span>متن دکمه: {previewBanner.ctaText || "—"}</span>
              <span dir="ltr" className="font-mono">
                {previewBanner.ctaHref}
              </span>
            </div>
          </div>
        )}
      </AdminModal>
    </>
  );
}
