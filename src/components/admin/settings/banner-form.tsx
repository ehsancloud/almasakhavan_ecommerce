"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeftIcon } from "@/components/icons";
import {
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import {
  AdminFormPage,
  AdminFormSection,
  validateRequiredFields,
} from "@/components/admin/ui/form-page";
import { AdminImageUploader } from "@/components/admin/ui/image-uploader";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { Button } from "@/components/ui/button";
import { toEnglishDigits, toPersianDigits } from "@/lib/admin/format";
import {
  BANNER_PLACEMENT_OPTIONS,
  DEFAULT_BANNERS,
  SETTINGS_STORAGE_KEYS,
  usePersistedSetting,
  type AdminBannerItem,
} from "@/lib/admin/settings-store";

export interface AdminBannerFormProps {
  mode: "create" | "edit";
  bannerId?: string;
}

/**
 * Shared create/edit banner form (`super_admin` and `writer`).
 */
export function AdminBannerForm({ mode, bannerId }: AdminBannerFormProps) {
  const router = useRouter();
  const store = usePersistedSetting(
    SETTINGS_STORAGE_KEYS.banners,
    DEFAULT_BANNERS,
  );

  const existing =
    mode === "edit" && bannerId
      ? store.value.find((item) => item.id === bannerId) ?? null
      : null;

  if (mode === "edit" && !existing) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="بنر مورد نظر پیدا نشد"
          action={
            <Button
              href="/admin/settings/banners"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به بنرها
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <BannerFormInner
      key={existing?.id ?? "new-banner"}
      mode={mode}
      existing={existing}
      onPersist={(nextItem) => {
        if (mode === "edit" && existing) {
          store.save(
            store.value.map((row) => (row.id === existing.id ? nextItem : row)),
          );
        } else {
          store.save([nextItem, ...store.value]);
        }
        router.push("/admin/settings/banners");
      }}
    />
  );
}

function BannerFormInner({
  mode,
  existing,
  onPersist,
}: {
  mode: "create" | "edit";
  existing: AdminBannerItem | null;
  onPersist: (item: AdminBannerItem) => void;
}) {
  const isEdit = mode === "edit" && Boolean(existing);

  const [title, setTitle] = useState(existing?.title ?? "");
  const [shortText, setShortText] = useState(existing?.shortText ?? "");
  const [ctaText, setCtaText] = useState(existing?.ctaText ?? "");
  const [ctaHref, setCtaHref] = useState(existing?.ctaHref ?? "/products");
  const [placement, setPlacement] = useState<string>(
    existing?.placement ?? BANNER_PLACEMENT_OPTIONS[0],
  );
  const [displayOrder, setDisplayOrder] = useState(
    String(existing?.displayOrder ?? 1),
  );
  const [altText, setAltText] = useState(existing?.altText ?? "");
  const [status, setStatus] = useState<"active" | "draft">(
    existing?.status ?? "draft",
  );
  const [image, setImage] = useState(existing?.image ?? "");
  const [publishStartAt, setPublishStartAt] = useState(
    existing?.publishStartAt ?? "۱۴۰۴/۰۹/۲۵ · ۰۹:۰۰",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async () => {
    const nextErrors = validateRequiredFields([
      { field: "title", label: "عنوان اصلی", value: title },
    ]);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setErrorSummary("لطفاً عنوان اصلی بنر را وارد کنید.");
      return false;
    }

    setIsSaving(true);
    setErrorSummary(null);
    await new Promise((resolve) => window.setTimeout(resolve, 300));

    const orderNum =
      Number.parseInt(toEnglishDigits(displayOrder).replace(/\D/g, ""), 10) || 1;
    const saved: AdminBannerItem = {
      id: existing?.id ?? `bnr-${Date.now().toString(36)}`,
      title: title.trim(),
      shortText: shortText.trim(),
      ctaText: ctaText.trim(),
      ctaHref: ctaHref.trim() || "/products",
      placement,
      displayOrder: orderNum,
      altText: altText.trim() || title.trim(),
      status,
      image: image || "/11.jpeg",
      publishStartAt: toPersianDigits(publishStartAt.trim()),
      updatedAt: new Date().toISOString(),
    };

    onPersist(saved);
    setIsSaving(false);
    return isEdit
      ? `بنر «${saved.title}» با موفقیت ویرایش شد.`
      : `بنر جدید «${saved.title}» ایجاد شد.`;
  };

  return (
    <AdminFormPage
      formId="settings-banner-form"
      title={isEdit ? "ویرایش بنر" : "بنر جدید"}
      subtitle="ویرایش متن، پیوند، جایگاه نمایش، تصویر و زمان‌بندی انتشار بنر"
      breadcrumbItems={[
        { label: "داشبورد", href: "/admin" },
        { label: "تنظیمات سایت", href: "/admin/settings" },
        { label: "بنرها", href: "/admin/settings/banners" },
        { label: isEdit ? "ویرایش بنر" : "بنر جدید" },
      ]}
      isSaving={isSaving}
      errorSummary={errorSummary}
      onSubmit={handleSubmit}
      secondaryAction={
        <Button
          href="/admin/settings/banners"
          variant="outline"
          size="md"
          endIcon={<ArrowLeftIcon className="h-4 w-4" />}
        >
          انصراف
        </Button>
      }
      mainContent={
        <>
          <AdminFormSection
            title="محتوای بنر"
            subtitle="متون نمایشی، جایگاه، ترتیب و وضعیت انتشار"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="banner-title"
                label="عنوان اصلی"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors({});
                }}
                error={errors.title}
                className="sm:col-span-2"
              />

              <TextAreaField
                id="banner-short"
                label="متن کوتاه"
                rows={3}
                value={shortText}
                onChange={(e) => setShortText(e.target.value)}
                className="sm:col-span-2"
              />

              <TextField
                id="banner-cta-text"
                label="متن دکمه"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
              />

              <TextField
                id="banner-cta-href"
                label="پیوند دکمه"
                dir="ltr"
                value={ctaHref}
                onChange={(e) => setCtaHref(e.target.value)}
                className="[&_input]:text-start [&_input]:font-mono"
              />

              <SelectField
                id="banner-placement"
                label="محل نمایش"
                value={placement}
                onChange={(e) => setPlacement(e.target.value)}
              >
                {BANNER_PLACEMENT_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </SelectField>

              <TextField
                id="banner-order"
                label="ترتیب نمایش"
                dir="ltr"
                inputMode="numeric"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <TextField
                id="banner-alt"
                label="متن جایگزین تصویر"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
              />

              <SelectField
                id="banner-status"
                label="وضعیت انتشار"
                value={status}
                onChange={(e) => setStatus(e.target.value as "active" | "draft")}
              >
                <option value="active">فعال</option>
                <option value="draft">پیش‌نویس</option>
              </SelectField>
            </div>
          </AdminFormSection>

          <AdminFormSection
            title="زمان‌بندی انتشار"
            subtitle="تعیین زمان شروع نمایش بنر در سایت"
          >
            <TextField
              id="banner-start"
              label="زمان شروع"
              placeholder="۱۴۰۴/۰۹/۲۵ · ۰۹:۰۰"
              value={publishStartAt}
              onChange={(e) => setPublishStartAt(e.target.value)}
              className="[&_input]:tabular-nums"
            />
          </AdminFormSection>
        </>
      }
      sideContent={
        <AdminFormSection
          title="پیش‌نمایش"
          action={<StatusBadge status={status} size="xs" />}
        >
          <AdminImageUploader
            value={image}
            onChange={setImage}
            alt={altText || title || "پیش‌نمایش بنر"}
            addLabel="+ افزودن تصویر بنر"
            changeLabel="تغییر تصویر"
            hint="افقی، حداقل ۱۲۰۰ پیکسل"
            aspectClassName="aspect-[16/9]"
          />
        </AdminFormSection>
      }
    />
  );
}
