"use client";

import { useState } from "react";
import { InfoIcon } from "@/components/icons";
import { TextAreaField, TextField } from "@/components/admin/ui/fields";
import {
  AdminFormPage,
  AdminFormSection,
  validateRequiredFields,
} from "@/components/admin/ui/form-page";
import {
  DEFAULT_GENERAL_SETTINGS,
  SETTINGS_STORAGE_KEYS,
  usePersistedSetting,
} from "@/lib/admin/settings-store";
import { validateEmail } from "@/lib/auth";
import { isPlaceholderPhone } from "@/lib/site-contact";

/**
 * 1. General store settings (`super_admin` only).
 */
export function AdminGeneralSettingsView() {
  const store = usePersistedSetting(
    SETTINGS_STORAGE_KEYS.general,
    DEFAULT_GENERAL_SETTINGS,
  );
  const [draft, setDraft] = useState<typeof store.value | null>(null);
  const form = draft ?? store.value;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const patch = (key: keyof typeof form, val: string) => {
    setDraft((prev) => ({ ...(prev ?? store.value), [key]: val }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (errorSummary) setErrorSummary(null);
  };

  const handleSubmit = async () => {
    const nextErrors = validateRequiredFields([
      { field: "storeName", label: "نام فروشگاه", value: form.storeName },
      { field: "siteTitle", label: "عنوان سایت", value: form.siteTitle },
      { field: "phone", label: "شماره تماس", value: form.phone },
      { field: "email", label: "پست الکترونیک", value: form.email },
    ]);

    const emailErr = validateEmail(form.email);
    if (emailErr) nextErrors.email = emailErr;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setErrorSummary("لطفاً فیلدهای اجباری را بررسی کنید.");
      return false;
    }

    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    store.save(form);
    setDraft(null);
    setIsSaving(false);
    return "تنظیمات اطلاعات عمومی فروشگاه ذخیره شد.";
  };

  return (
    <AdminFormPage
      formId="settings-general-form"
      title="اطلاعات عمومی"
      subtitle="مدیریت مشخصات اصلی، راه‌های تماس و عنوان نمایشی فروشگاه الماس اخوان"
      breadcrumbItems={[
        { label: "داشبورد", href: "/admin" },
        { label: "تنظیمات سایت", href: "/admin/settings" },
        { label: "اطلاعات عمومی" },
      ]}
      errorSummary={errorSummary}
      isSaving={isSaving}
      onSubmit={handleSubmit}
      mainContent={
        <>
          <AdminFormSection
            title="اطلاعات عمومی فروشگاه"
            subtitle="مشخصات پایه که در هدر، پاورقی و صفحات تماس نمایش داده می‌شوند"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="general-store-name"
                label="نام فروشگاه"
                required
                value={form.storeName}
                onChange={(e) => patch("storeName", e.target.value)}
                error={errors.storeName}
              />

              <TextField
                id="general-site-title"
                label="عنوان سایت"
                required
                value={form.siteTitle}
                onChange={(e) => patch("siteTitle", e.target.value)}
                error={errors.siteTitle}
              />

              <TextField
                id="general-phone"
                label="شماره تماس"
                required
                dir="ltr"
                value={form.phone}
                onChange={(e) => patch("phone", e.target.value)}
                error={errors.phone}
                hint={
                  isPlaceholderPhone(form.phone)
                    ? "⚠️ این شماره نمونه/جای‌نگهدار است؛ شماره واقعی فروشگاه را وارد کنید تا در سایت نمایش داده شود."
                    : undefined
                }
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <TextField
                id="general-email"
                label="پست الکترونیک"
                required
                dir="ltr"
                type="email"
                value={form.email}
                onChange={(e) => patch("email", e.target.value)}
                error={errors.email}
                className="[&_input]:text-start"
              />

              <TextAreaField
                id="general-address"
                label="نشانی فروشگاه"
                rows={3}
                value={form.address}
                onChange={(e) => patch("address", e.target.value)}
                className="sm:col-span-2"
              />

              <div className="sm:col-span-2 flex items-start gap-2.5 rounded-2xl border border-warning-text/15 bg-warning-soft px-4 py-3 text-xs font-bold leading-5 text-warning-text">
                <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>اطلاعات نمونه هستند و پیش از انتشار باید تکمیل شوند.</span>
              </div>
            </div>
          </AdminFormSection>

          <AdminFormSection
            title="تنظیمات نمایش"
            subtitle="عنوان و معرفی کوتاه که در صفحه‌ی اصلی و نتایج جستجو دیده می‌شود"
          >
            <div className="grid grid-cols-1 gap-4">
              <TextField
                id="general-home-title"
                label="عنوان صفحه اصلی"
                value={form.homeTitle}
                onChange={(e) => patch("homeTitle", e.target.value)}
              />

              <TextAreaField
                id="general-short-desc"
                label="توضیحات کوتاه سایت"
                rows={3}
                value={form.shortDescription}
                onChange={(e) => patch("shortDescription", e.target.value)}
              />
            </div>
          </AdminFormSection>
        </>
      }
    />
  );
}
