"use client";

import { useRef, useState } from "react";
import { ContactMap } from "@/components/contact/contact-map";
import { InfoIcon, MapPinIcon } from "@/components/icons";
import { TextAreaField, TextField } from "@/components/admin/ui/fields";
import { AdminFormPage, AdminFormSection } from "@/components/admin/ui/form-page";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_LOCATION_SETTINGS,
  SETTINGS_STORAGE_KEYS,
  usePersistedSetting,
} from "@/lib/admin/settings-store";

/**
 * 8. Address & map settings (`super_admin` only) — reuses storefront `ContactMap`.
 */
export function AdminLocationSettingsView() {
  const latInputRef = useRef<HTMLDivElement | null>(null);
  const store = usePersistedSetting(
    SETTINGS_STORAGE_KEYS.location,
    DEFAULT_LOCATION_SETTINGS,
  );
  const [draft, setDraft] = useState<typeof store.value | null>(null);
  const form = draft ?? store.value;
  const [isSaving, setIsSaving] = useState(false);

  const patch = (updates: Partial<typeof form>) => {
    setDraft((prev) => ({ ...(prev ?? store.value), ...updates }));
  };

  const parsedLat = Number.parseFloat(form.lat);
  const parsedLng = Number.parseFloat(form.lng);
  const hasCoords =
    form.lat.trim() !== "" &&
    form.lng.trim() !== "" &&
    !Number.isNaN(parsedLat) &&
    !Number.isNaN(parsedLng);

  const handleSubmit = async () => {
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    store.save(form);
    setDraft(null);
    setIsSaving(false);
    return "تنظیمات نشانی و موقعیت روی نقشه ذخیره شد.";
  };

  return (
    <AdminFormPage
      formId="settings-location-form"
      title="نشانی و نقشه"
      subtitle="مدیریت نشانی دفتر مرکزی و پین موقعیت فروشگاه الماس اخوان روی نقشه"
      breadcrumbItems={[
        { label: "داشبورد", href: "/admin" },
        { label: "تنظیمات سایت", href: "/admin/settings" },
        { label: "نشانی و نقشه" },
      ]}
      isSaving={isSaving}
      onSubmit={handleSubmit}
      mainContent={
        <>
          <AdminFormSection
            title="موقعیت روی نقشه"
            subtitle="پیش‌نمایش پین «الماس اخوان» و مختصات جغرافیایی"
            action={
              <Button
                type="button"
                variant="outline"
                size="xs"
                startIcon={<MapPinIcon className="h-3.5 w-3.5" />}
                onClick={() =>
                  latInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
                }
              >
                ویرایش موقعیت نقشه
              </Button>
            }
          >
            <div className="flex flex-col gap-4">
              {hasCoords ? (
                <ContactMap
                  lat={parsedLat}
                  lng={parsedLng}
                  brandLabel="الماس اخوان"
                  cityLabel={form.city || "موقعیت فروشگاه"}
                  address={form.fullAddress}
                  className="shadow-none"
                />
              ) : (
                <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border-subtle bg-background/60 p-6 text-center">
                  <MapPinIcon className="h-7 w-7 text-text-muted" />
                  <p className="text-sm font-bold text-brand-dark">ثبت نشده</p>
                  <p className="text-xs text-text-muted">
                    عرض و طول جغرافیایی را در فیلدهای زیر وارد کنید تا نقشه نمایش داده شود.
                  </p>
                </div>
              )}

              <div ref={latInputRef} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextField
                  id="loc-lat"
                  label="عرض جغرافیایی"
                  dir="ltr"
                  placeholder="ثبت نشده"
                  value={form.lat}
                  onChange={(e) => patch({ lat: e.target.value })}
                  className="[&_input]:text-start [&_input]:font-mono [&_input]:tabular-nums"
                />
                <TextField
                  id="loc-lng"
                  label="طول جغرافیایی"
                  dir="ltr"
                  placeholder="ثبت نشده"
                  value={form.lng}
                  onChange={(e) => patch({ lng: e.target.value })}
                  className="[&_input]:text-start [&_input]:font-mono [&_input]:tabular-nums"
                />
              </div>
            </div>
          </AdminFormSection>

          <AdminFormSection
            title="نشانی دفتر مرکزی"
            subtitle="اطلاعات تماس و آدرس پستی که در صفحه‌ی تماس با ما نمایش داده می‌شود"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="loc-province"
                label="استان"
                value={form.province}
                onChange={(e) => patch({ province: e.target.value })}
              />
              <TextField
                id="loc-city"
                label="شهر"
                value={form.city}
                onChange={(e) => patch({ city: e.target.value })}
              />
              <TextAreaField
                id="loc-address"
                label="نشانی کامل"
                rows={3}
                value={form.fullAddress}
                onChange={(e) => patch({ fullAddress: e.target.value })}
                className="sm:col-span-2"
              />
              <TextField
                id="loc-email"
                label="پست الکترونیک"
                dir="ltr"
                type="email"
                value={form.email}
                onChange={(e) => patch({ email: e.target.value })}
                className="[&_input]:text-start"
              />
              <TextField
                id="loc-phone"
                label="شماره تماس"
                dir="ltr"
                value={form.phone}
                onChange={(e) => patch({ phone: e.target.value })}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />
              <TextField
                id="loc-postal"
                label="کد پستی"
                dir="ltr"
                value={form.postalCode}
                onChange={(e) => patch({ postalCode: e.target.value })}
                className="[&_input]:text-start [&_input]:font-mono [&_input]:tabular-nums"
              />
              <TextField
                id="loc-hours"
                label="ساعات پاسخگویی"
                value={form.supportHours}
                onChange={(e) => patch({ supportHours: e.target.value })}
              />
            </div>
          </AdminFormSection>
        </>
      }
      sideContent={
        <AdminFormSection title="راهنمای تنظیم موقعیت">
          <div className="flex flex-col gap-3 text-xs leading-6 text-text-muted">
            <div className="flex items-start gap-2 rounded-2xl bg-surface-light p-3 text-brand-dark">
              <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
              <p>
                مختصات عرض و طول جغرافیایی را می‌توانید به‌صورت اعشاری از نقشه‌های آنلاین کپی کنید.
              </p>
            </div>
            <p>
              نمونه مختصات اراک: عرض <span dir="ltr" className="font-mono">34.0954</span> و طول{" "}
              <span dir="ltr" className="font-mono">49.7013</span>. در صورت خالی بودن، حالت «ثبت نشده» نمایش داده می‌شود.
            </p>
          </div>
        </AdminFormSection>
      }
    />
  );
}
