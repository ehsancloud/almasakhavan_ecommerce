"use client";

import { useState } from "react";
import {
  ChevronDownIcon,
  EditIcon,
  InfoIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/icons";
import {
  CheckboxField,
  PasswordField,
  SelectField,
  TextAreaField,
  TextField,
  ToggleField,
} from "@/components/admin/ui/fields";
import { AdminFormPage, AdminFormSection } from "@/components/admin/ui/form-page";
import { AdminModal } from "@/components/admin/ui/modal";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import { formatToman, toEnglishDigits } from "@/lib/admin/format";
import {
  DEFAULT_PAYMENT_SHIPPING,
  SETTINGS_STORAGE_KEYS,
  usePersistedSetting,
  type PaymentShippingSettings,
} from "@/lib/admin/settings-store";
import {
  isShippingMethodUsedInOrders,
  useShippingMethods,
  type ShippingMethodRecord,
} from "@/lib/shipping/store";

function parseDigits(value: string): number {
  const cleaned = toEnglishDigits(value).replace(/[^\d]/g, "");
  return cleaned ? Number.parseInt(cleaned, 10) : 0;
}

/**
 * 3. Payment & dynamic shipping methods settings (`super_admin` only — D04, A07).
 * Manages the live array of shipping methods read directly by storefront `/checkout`.
 */
export function AdminPaymentShippingView() {
  const toast = useToast();
  const store = usePersistedSetting(
    SETTINGS_STORAGE_KEYS.paymentShipping,
    DEFAULT_PAYMENT_SHIPPING,
  );
  const shippingStore = useShippingMethods();

  const [draft, setDraft] = useState<PaymentShippingSettings | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Add/edit shipping method modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShippingMethodRecord | null>(null);
  const [mTitle, setMTitle] = useState("");
  const [mPrice, setMPrice] = useState("0");
  const [mThreshold, setMThreshold] = useState("");
  const [mEta, setMEta] = useState("");
  const [mDesc, setMDesc] = useState("");
  const [mProvince, setMProvince] = useState("");
  const [mCity, setMCity] = useState("");
  const [mActive, setMActive] = useState(true);
  const [mError, setMError] = useState<string | null>(null);

  const form = draft ?? store.value;

  const updateForm = (patch: Partial<PaymentShippingSettings>) => {
    setDraft((prev) => ({ ...(prev ?? store.value), ...patch }));
  };

  const openCreateModal = () => {
    setEditing(null);
    setMTitle("");
    setMPrice("0");
    setMThreshold("");
    setMEta("");
    setMDesc("");
    setMProvince("");
    setMCity("");
    setMActive(true);
    setMError(null);
    setModalOpen(true);
  };

  const openEditModal = (method: ShippingMethodRecord) => {
    setEditing(method);
    setMTitle(method.title);
    setMPrice(String(method.price));
    setMThreshold(
      method.freeShippingThreshold && method.freeShippingThreshold > 0
        ? String(method.freeShippingThreshold)
        : "",
    );
    setMEta(method.eta);
    setMDesc(method.description);
    setMProvince(method.allowedProvince ?? "");
    setMCity(method.allowedCity ?? "");
    setMActive(method.active);
    setMError(null);
    setModalOpen(true);
  };

  const handleSaveMethod = () => {
    if (!mTitle.trim()) {
      setMError("نام روش ارسال الزامی است (مثال: تیپاکس).");
      return;
    }
    const price = parseDigits(mPrice);
    const threshold = mThreshold.trim() ? parseDigits(mThreshold) : undefined;
    const record: ShippingMethodRecord = {
      id: editing?.id ?? `ship-${Date.now().toString(36)}`,
      title: mTitle.trim(),
      price,
      freeShippingThreshold: threshold && threshold > 0 ? threshold : undefined,
      description: mDesc.trim(),
      eta: mEta.trim() || "۲ تا ۴ روز کاری",
      active: mActive,
      sortOrder: editing?.sortOrder ?? shippingStore.methods.length,
      allowedProvince: mProvince.trim() || undefined,
      allowedCity: mCity.trim() || undefined,
    };

    if (editing) {
      shippingStore.save(
        shippingStore.methods.map((item) =>
          item.id === editing.id ? record : item,
        ),
      );
      toast.success(`روش ارسال «${record.title}» ویرایش شد.`);
    } else {
      shippingStore.save([...shippingStore.methods, record]);
      toast.success(`روش ارسال «${record.title}» اضافه شد.`);
    }
    setModalOpen(false);
  };

  const handleDeleteMethod = (method: ShippingMethodRecord) => {
    if (isShippingMethodUsedInOrders(method)) {
      shippingStore.save(
        shippingStore.methods.map((item) =>
          item.id === method.id ? { ...item, active: false } : item,
        ),
      );
      toast.info(
        `روش «${method.title}» در سفارش‌ها استفاده شده است و به‌جای حذف، غیرفعال شد.`,
      );
      return;
    }
    shippingStore.save(
      shippingStore.methods.filter((item) => item.id !== method.id),
    );
    toast.success(`روش ارسال «${method.title}» حذف شد.`);
  };

  const handleMoveMethod = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= shippingStore.methods.length) return;
    const copy = [...shippingStore.methods];
    const tmp = copy[index];
    copy[index] = copy[target];
    copy[target] = tmp;
    shippingStore.save(copy);
  };

  const handleSubmit = async () => {
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    store.save(form);
    setDraft(null);
    setIsSaving(false);
    return "تنظیمات پرداخت و ارسال ذخیره شد.";
  };

  return (
    <>
      <AdminFormPage
        formId="settings-payment-shipping-form"
        title="پرداخت و ارسال"
        subtitle="پیکربندی درگاه پرداخت آنلاین و مدیریت پویای روش‌های ارسال فروشگاه"
        breadcrumbItems={[
          { label: "داشبورد", href: "/admin" },
          { label: "تنظیمات سایت", href: "/admin/settings" },
          { label: "پرداخت و ارسال" },
        ]}
        isSaving={isSaving}
        onSubmit={handleSubmit}
        mainContent={
          <>
            <AdminFormSection
              title="روش‌های پرداخت"
              subtitle="تنظیمات درگاه پرداخت بانکی فروشگاه"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SelectField
                  id="pay-gateway"
                  label="درگاه پرداخت فعال"
                  value={form.gateway}
                  onChange={(e) =>
                    updateForm({
                      gateway: e.target.value as PaymentShippingSettings["gateway"],
                    })
                  }
                >
                  <option value="zarinpal">زرین‌پال (درگاه پیش‌فرض)</option>
                </SelectField>

                <PasswordField
                  id="pay-merchant"
                  label="مرچنت‌کد (شناسه پذیرنده)"
                  dir="ltr"
                  value={form.merchantId}
                  onChange={(e) => updateForm({ merchantId: e.target.value })}
                  className="[&_input]:text-start [&_input]:font-mono"
                />

                <div className="sm:col-span-2 rounded-2xl border border-border-subtle bg-background/60 px-4 py-3">
                  <CheckboxField
                    id="pay-enabled"
                    label="پرداخت آنلاین برای سفارش‌ها فعال باشد"
                    checked={form.onlinePaymentEnabled}
                    onChange={(checked) => updateForm({ onlinePaymentEnabled: checked })}
                  />
                </div>

                <div className="sm:col-span-2 rounded-2xl border border-border-subtle bg-background/60 px-4 py-3">
                  <CheckboxField
                    id="pay-sandbox"
                    label="حالت آزمایشی زرین‌پال (Sandbox)"
                    checked={form.sandbox}
                    onChange={(checked) => updateForm({ sandbox: checked })}
                  />
                  <p className="mt-1.5 text-[11px] leading-5 text-text-muted">
                    {form.sandbox
                      ? "روشن است: پرداخت‌ها به محیط آزمایشی زرین‌پال می‌روند و پول واقعی جابه‌جا نمی‌شود. برای فروش واقعی خاموشش کنید."
                      : "خاموش است: پرداخت‌ها واقعی‌اند و به درگاه اصلی زرین‌پال می‌روند."}
                  </p>
                </div>
              </div>
            </AdminFormSection>

            <AdminFormSection
              title="روش‌های ارسال (پویا)"
              subtitle="تمام روش‌ها و هزینه‌های ارسال تسویه‌حساب فروشگاه مستقیماً از این فهرست خوانده می‌شوند."
              action={
                <Button
                  type="button"
                  size="sm"
                  onClick={openCreateModal}
                  startIcon={<PlusIcon className="h-3.5 w-3.5" />}
                >
                  افزودن روش ارسال
                </Button>
              }
              bodyClassName="p-0 sm:p-0"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-start text-xs">
                  <thead>
                    <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted">
                      <th scope="col" className="px-3 py-3 text-center font-bold">ترتیب</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">نام روش</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">هزینه</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">آستانه رایگان</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">وضعیت</th>
                      <th scope="col" className="px-4 py-3 text-end font-bold">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {shippingStore.methods.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-5 py-8 text-center text-xs text-text-muted"
                        >
                          هیچ روش ارسالی ثبت نشده است.
                        </td>
                      </tr>
                    ) : (
                      shippingStore.methods.map((method, idx) => (
                        <tr key={method.id} className="hover:bg-background/60">
                          <td className="px-3 py-3 text-center">
                            <div className="inline-flex flex-col gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveMethod(idx, -1)}
                                aria-label="انتقال به بالا"
                                className="flex h-6 w-6 items-center justify-center rounded-md border border-border-subtle bg-background text-text-muted hover:text-brand-dark disabled:opacity-35 cursor-pointer"
                              >
                                <ChevronDownIcon className="h-3.5 w-3.5 rotate-180" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === shippingStore.methods.length - 1}
                                onClick={() => handleMoveMethod(idx, 1)}
                                aria-label="انتقال به پایین"
                                className="flex h-6 w-6 items-center justify-center rounded-md border border-border-subtle bg-background text-text-muted hover:text-brand-dark disabled:opacity-35 cursor-pointer"
                              >
                                <ChevronDownIcon className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-brand-dark">{method.title}</p>
                            <p className="mt-0.5 text-[11px] text-text-muted">
                              {method.eta}
                              {method.allowedCity ? ` · محدود به ${method.allowedCity}` : ""}
                            </p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap font-bold tabular-nums text-brand-dark">
                            {method.price === 0 ? "رایگان" : formatToman(method.price)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap tabular-nums text-text-muted">
                            {method.freeShippingThreshold && method.freeShippingThreshold > 0
                              ? formatToman(method.freeShippingThreshold)
                              : "—"}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge
                              status={method.active ? "active" : "inactive"}
                              size="xs"
                            />
                          </td>
                          <td className="px-4 py-3 text-end">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="surface"
                                size="xs"
                                onClick={() => openEditModal(method)}
                                startIcon={<EditIcon className="h-3.5 w-3.5" />}
                              >
                                ویرایش
                              </Button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMethod(method)}
                                aria-label={`حذف ${method.title}`}
                                className="flex h-8 w-8 items-center justify-center rounded-full text-rose-text transition-colors hover:bg-rose-soft cursor-pointer"
                              >
                                <TrashIcon className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </AdminFormSection>
          </>
        }
        sideContent={
          <AdminFormSection title="راهنما">
            <div className="flex flex-col gap-3 text-xs leading-6 text-text-muted">
              <div className="flex items-start gap-2 rounded-2xl bg-surface-light p-3 text-brand-dark">
                <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                <p>
                  هر تغییری در روش‌های ارسال بلافاصله در صفحه‌ی تسویه‌حساب فروشگاه اعمال می‌شود.
                </p>
              </div>
              <p>
                اگر روشی در سفارش‌های قبلی ثبت شده باشد، با زدن حذف تنها «غیرفعال» می‌شود تا تاریخچه‌ی سفارش‌ها دست‌نخورده بماند.
              </p>
            </div>
          </AdminFormSection>
        }
      />

      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `ویرایش «${editing.title}»` : "افزودن روش ارسال جدید"}
        size="md"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
            >
              انصراف
            </Button>
            <Button type="button" size="sm" onClick={handleSaveMethod}>
              {editing ? "ذخیره تغییرات" : "افزودن روش ارسال"}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            id="ship-modal-title"
            label="نام روش ارسال"
            required
            placeholder="مثال: تیپاکس"
            value={mTitle}
            onChange={(e) => {
              setMTitle(e.target.value);
              setMError(null);
            }}
            className="sm:col-span-2"
          />
          <TextField
            id="ship-modal-price"
            label="هزینه ثابت (تومان)"
            dir="ltr"
            inputMode="numeric"
            placeholder="95000"
            value={mPrice}
            onChange={(e) => setMPrice(e.target.value)}
            className="[&_input]:text-start [&_input]:tabular-nums"
          />
          <TextField
            id="ship-modal-threshold"
            label="آستانه ارسال رایگان (اختیاری)"
            dir="ltr"
            inputMode="numeric"
            placeholder="2000000"
            value={mThreshold}
            onChange={(e) => setMThreshold(e.target.value)}
            className="[&_input]:text-start [&_input]:tabular-nums"
          />
          <TextField
            id="ship-modal-eta"
            label="زمان تحویل (اختیاری)"
            placeholder="۲ تا ۳ روز کاری"
            value={mEta}
            onChange={(e) => setMEta(e.target.value)}
          />
          <TextField
            id="ship-modal-province"
            label="محدودیت استان (اختیاری)"
            placeholder="مرکزی"
            value={mProvince}
            onChange={(e) => setMProvince(e.target.value)}
          />
          <TextField
            id="ship-modal-city"
            label="محدودیت شهر (اختیاری)"
            placeholder="اراک"
            value={mCity}
            onChange={(e) => setMCity(e.target.value)}
            className="sm:col-span-2"
          />
          <TextAreaField
            id="ship-modal-desc"
            label="توضیح کوتاه (اختیاری)"
            rows={2}
            placeholder="تحویل درب منزل با کد رهگیری"
            value={mDesc}
            onChange={(e) => setMDesc(e.target.value)}
            className="sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <ToggleField
              id="ship-modal-active"
              label="فعال در تسویه‌حساب فروشگاه"
              checked={mActive}
              onChange={setMActive}
            />
          </div>
          {mError && (
            <p role="alert" className="sm:col-span-2 text-xs font-bold text-rose-text">
              {mError}
            </p>
          )}
        </div>
      </AdminModal>
    </>
  );
}
