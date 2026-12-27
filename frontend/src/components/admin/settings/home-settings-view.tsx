"use client";

import { useState } from "react";
import { MenuIcon } from "@/components/icons";
import {
  CheckboxField,
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import { AdminFormPage, AdminFormSection } from "@/components/admin/ui/form-page";
import { AdminImageUploader } from "@/components/admin/ui/image-uploader";
import {
  DEFAULT_HOME_SETTINGS,
  SETTINGS_STORAGE_KEYS,
  usePersistedSetting,
  type HomeSettings,
} from "@/lib/admin/settings-store";
import { cn } from "@/lib/cn";

/**
 * 2. Homepage management (`super_admin` and `writer`).
 * Features hero banner fields, shared image uploader, show/hide section checkboxes,
 * and working drag-handle reordering (plus keyboard/touch up-down controls).
 */
export function AdminHomeSettingsView() {
  const store = usePersistedSetting(
    SETTINGS_STORAGE_KEYS.home,
    DEFAULT_HOME_SETTINGS,
  );
  const [draft, setDraft] = useState<HomeSettings | null>(null);
  const form = draft ?? store.value;
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const patch = (updates: Partial<HomeSettings>) => {
    setDraft((prev) => ({ ...(prev ?? store.value), ...updates }));
  };

  const moveSection = (fromIndex: number, toIndex: number) => {
    if (
      toIndex < 0 ||
      toIndex >= form.sections.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const next = [...form.sections];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    patch({ sections: next });
  };

  const handleSubmit = async () => {
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    store.save(form);
    setDraft(null);
    setIsSaving(false);
    return "تنظیمات صفحه اصلی با موفقیت ذخیره شد.";
  };

  return (
    <AdminFormPage
      formId="settings-home-form"
      title="مدیریت صفحه اصلی"
      subtitle="ویرایش بنر اصلی، تصویر و ترتیب نمایش بخش‌های صفحه‌ی نخست فروشگاه"
      breadcrumbItems={[
        { label: "داشبورد", href: "/admin" },
        { label: "تنظیمات سایت", href: "/admin/settings" },
        { label: "صفحه اصلی" },
      ]}
      isSaving={isSaving}
      onSubmit={handleSubmit}
      mainContent={
        <>
          <AdminFormSection
            title="بنر اصلی فروشگاه"
            subtitle="متن تیتر، توضیح کوتاه و دکمه‌ی فراخوان اول صفحه"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="home-hero-title"
                label="عنوان بنر"
                value={form.heroTitle}
                onChange={(e) => patch({ heroTitle: e.target.value })}
                className="sm:col-span-2"
              />

              <TextField
                id="home-hero-cta-text"
                label="متن دکمه"
                value={form.heroCtaText}
                onChange={(e) => patch({ heroCtaText: e.target.value })}
              />

              <TextField
                id="home-hero-cta-href"
                label="پیوند دکمه"
                dir="ltr"
                value={form.heroCtaHref}
                onChange={(e) => patch({ heroCtaHref: e.target.value })}
                className="[&_input]:text-start [&_input]:font-mono"
              />

              <TextAreaField
                id="home-hero-subtitle"
                label="توضیح کوتاه"
                rows={3}
                value={form.heroSubtitle}
                onChange={(e) => patch({ heroSubtitle: e.target.value })}
                className="sm:col-span-2"
              />
            </div>
          </AdminFormSection>

          <AdminFormSection
            title="بخش‌های صفحه اصلی"
            subtitle="بخش‌ها را با کشیدن دسته‌ی سمت راست یا دکمه‌های جابه‌جایی مرتب کنید"
          >
            <ul className="flex flex-col gap-2.5">
              {form.sections.map((section, index) => (
                <li
                  key={section.id}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null) moveSection(dragIndex, index);
                    setDragIndex(null);
                  }}
                  onDragEnd={() => setDragIndex(null)}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-background/60 px-3.5 py-3 transition-colors",
                    dragIndex === index
                      ? "border-brand-primary bg-surface-light/70"
                      : "border-border-subtle",
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      aria-hidden="true"
                      title="برای تغییر ترتیب بکشید"
                      className="flex h-9 w-9 shrink-0 cursor-grab items-center justify-center rounded-xl bg-white text-text-muted shadow-xs active:cursor-grabbing"
                    >
                      <MenuIcon className="h-4 w-4" />
                    </span>

                    <div className="min-w-0">
                      <CheckboxField
                        id={`home-sec-${section.id}`}
                        label={section.label}
                        checked={section.visible}
                        onChange={(checked) =>
                          patch({
                            sections: form.sections.map((row) =>
                              row.id === section.id
                                ? { ...row, visible: checked }
                                : row,
                            ),
                          })
                        }
                      />
                      <p className="mt-1 ps-7 text-[11px] text-text-muted">
                        {section.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveSection(index, index - 1)}
                      aria-label={`انتقال ${section.label} به بالا`}
                      className="rounded-xl border border-border-subtle bg-white px-2.5 py-1.5 text-[11px] font-bold text-text-primary transition-colors hover:bg-surface-light disabled:opacity-40 cursor-pointer"
                    >
                      بالا
                    </button>
                    <button
                      type="button"
                      disabled={index === form.sections.length - 1}
                      onClick={() => moveSection(index, index + 1)}
                      aria-label={`انتقال ${section.label} به پایین`}
                      className="rounded-xl border border-border-subtle bg-white px-2.5 py-1.5 text-[11px] font-bold text-text-primary transition-colors hover:bg-surface-light disabled:opacity-40 cursor-pointer"
                    >
                      پایین
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </AdminFormSection>
        </>
      }
      sideContent={
        <AdminFormSection
          title="تصویر بنر"
          subtitle="نسبت افقی با وضوح مناسب برای دسکتاپ"
        >
          <AdminImageUploader
            value={form.heroImage}
            onChange={(heroImage) => patch({ heroImage })}
            alt="پیش‌نمایش تصویر بنر اصلی"
            addLabel="افزودن تصویر بنر"
            changeLabel="تغییر تصویر بنر"
            aspectClassName="aspect-[16/10]"
          />
        </AdminFormSection>
      }
    />
  );
}
