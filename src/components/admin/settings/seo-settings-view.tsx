"use client";

import { useState } from "react";
import {
  TextAreaField,
  TextField,
  ToggleField,
} from "@/components/admin/ui/fields";
import { AdminFormPage, AdminFormSection } from "@/components/admin/ui/form-page";
import { AdminImageUploader } from "@/components/admin/ui/image-uploader";
import {
  DEFAULT_SEO_SETTINGS,
  SETTINGS_STORAGE_KEYS,
  usePersistedSetting,
  type SeoSettings,
} from "@/lib/admin/settings-store";

/**
 * 6. SEO settings (`super_admin` only).
 */
export function AdminSeoSettingsView() {
  const store = usePersistedSetting(
    SETTINGS_STORAGE_KEYS.seo,
    DEFAULT_SEO_SETTINGS,
  );
  const [draft, setDraft] = useState<SeoSettings | null>(null);
  const form = draft ?? store.value;
  const [isSaving, setIsSaving] = useState(false);

  const patch = (updates: Partial<SeoSettings>) => {
    setDraft((prev) => ({ ...(prev ?? store.value), ...updates }));
  };

  const handleSubmit = async () => {
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    store.save(form);
    setDraft(null);
    setIsSaving(false);
    return "تنظیمات بهینه‌سازی سایت (SEO) ذخیره شد.";
  };

  return (
    <AdminFormPage
      formId="settings-seo-form"
      title="بهینه‌سازی سایت"
      subtitle="مدیریت تگ‌های متا، کلمات کلیدی، تصویر اشتراک‌گذاری و نقشه‌ی سایت"
      breadcrumbItems={[
        { label: "داشبورد", href: "/admin" },
        { label: "تنظیمات سایت", href: "/admin/settings" },
        { label: "بهینه‌سازی سایت" },
      ]}
      isSaving={isSaving}
      onSubmit={handleSubmit}
      mainContent={
        <AdminFormSection
          title="تنظیمات متا و موتورهای جستجو"
          subtitle="محتوای نمایشی سایت در گوگل و شبکه‌های اجتماعی"
        >
          <div className="flex flex-col gap-4">
            <TextField
              id="seo-title"
              label="عنوان متا"
              value={form.metaTitle}
              onChange={(e) => patch({ metaTitle: e.target.value })}
            />

            <TextAreaField
              id="seo-description"
              label="توضیحات متا"
              rows={3}
              value={form.metaDescription}
              onChange={(e) => patch({ metaDescription: e.target.value })}
            />

            <TextField
              id="seo-keywords"
              label="کلمات کلیدی"
              hint="کلمات را با کاما (،) از هم جدا کنید."
              value={form.keywords}
              onChange={(e) => patch({ keywords: e.target.value })}
            />
          </div>
        </AdminFormSection>
      }
      sideContent={
        <>
          <AdminFormSection title="تصویر اشتراک‌گذاری">
            <AdminImageUploader
              value={form.ogImage}
              onChange={(ogImage) => patch({ ogImage })}
              alt="پیش‌نمایش تصویر اشتراک‌گذاری"
              addLabel="افزودن تصویر"
              changeLabel="تغییر تصویر"
              aspectClassName="aspect-[16/9]"
            />
          </AdminFormSection>

          <AdminFormSection title="نقشه‌ی سایت">
            <ToggleField
              id="seo-sitemap"
              label="فعال‌سازی نقشه‌ی سایت"
              description="تولید خودکار فایل sitemap.xml برای موتورهای جستجو"
              checked={form.sitemapEnabled}
              onChange={(sitemapEnabled) => patch({ sitemapEnabled })}
            />
          </AdminFormSection>
        </>
      }
    />
  );
}
