"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  BellIcon,
  CreditCardIcon,
  InfoIcon,
  PlusIcon,
  PrinterIcon,
  SaveIcon,
  ShieldCheckIcon,
  StoreIcon,
  TrashIcon,
} from "@/components/icons";
import {
  AdminCard,
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
  ToggleField,
} from "@/components/admin/ui/fields";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/lib/admin/permissions";
import {
  DEFAULT_PANEL_ADMINS,
  SETTINGS_STORAGE_KEYS,
  usePersistedSetting,
} from "@/lib/admin/settings-store";
import { canPerformInStore } from "@/lib/in-store/permissions";
import {
  formatToman,
  toPersianDigits,
} from "@/lib/in-store/format";
import { useInStoreSettings } from "@/lib/in-store/stores";
import type {
  InStoreBankAccount,
  InStorePaperSize,
  InStoreSettings,
} from "@/lib/in-store/types";
import { CHECK_REMINDER_DAY_OPTIONS } from "@/lib/in-store/check-reminder";
import { renderSmsTemplate, useSmsTemplates } from "@/lib/sms/provider";
import { cn } from "@/lib/cn";
import { LOGO_SRC } from "@/config/brand";

type SettingsSectionKey =
  | "store"
  | "print"
  | "payments"
  | "notifications"
  | "admins";

const SETTINGS_NAV: {
  key: SettingsSectionKey;
  label: string;
  description: string;
  icon: ReactNode;
}[] = [
  {
    key: "store",
    label: "اطلاعات فروشگاه",
    description: "هویت، تماس و پیشوند فاکتور",
    icon: <StoreIcon className="h-4 w-4 shrink-0" />,
  },
  {
    key: "print",
    label: "فاکتور و چاپ",
    description: "اندازه کاغذ، لوگو و پیش‌نمایش",
    icon: <PrinterIcon className="h-4 w-4 shrink-0" />,
  },
  {
    key: "payments",
    label: "حساب‌ها و پرداخت",
    description: "روش‌های فعال و حساب‌های بانکی",
    icon: <CreditCardIcon className="h-4 w-4 shrink-0" />,
  },
  {
    key: "notifications",
    label: "اعلان‌ها",
    description: "یادآوری چک و هشدار موجودی",
    icon: <BellIcon className="h-4 w-4 shrink-0" />,
  },
  {
    key: "admins",
    label: "مدیران و دسترسی",
    description: "سطوح دسترسی بر اساس نقش‌های پنل سایت",
    icon: <ShieldCheckIcon className="h-4 w-4 shrink-0" />,
  },
];

const PAPER_SIZE_LABELS: Record<InStorePaperSize, string> = {
  A4: "A4 (استاندارد)",
  A5: "A5 (نیم‌صفحه)",
  thermal: "حرارتی (۸۰ میلی‌متری)",
};

/**
 * In-store panel settings (`/in-store/settings`) with an internal sidebar menu
 * and 5 persistent sub-sections. Uses `draft ?? store.value` so SSR defaults
 * never overwrite persisted client state after reload.
 */
export function InStoreSettingsView() {
  const toast = useToast();
  const settingsStore = useInStoreSettings();
  const { templates: smsTemplates } = useSmsTemplates();
  const adminsStore = usePersistedSetting(
    SETTINGS_STORAGE_KEYS.admins,
    DEFAULT_PANEL_ADMINS,
  );

  const [activeSection, setActiveSection] =
    useState<SettingsSectionKey>("store");
  const [draft, setDraft] = useState<InStoreSettings | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Quick-add bank account inputs
  const [newBankName, setNewBankName] = useState("");
  const [newAccountNumber, setNewAccountNumber] = useState("");
  const [newSheba, setNewSheba] = useState("");

  const form = draft ?? settingsStore.value;
  const isDirty = draft !== null;

  const updateForm = (patch: Partial<InStoreSettings>) => {
    setDraft({ ...form, ...patch });
  };

  const handleSave = async () => {
    if (!form.storeName.trim()) {
      toast.error("نام فروشگاه نمی‌تواند خالی باشد.");
      setActiveSection("store");
      return;
    }
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    settingsStore.save({
      ...form,
      storeName: form.storeName.trim(),
      invoicePrefix: form.invoicePrefix.trim() || "F-",
      storeCode: form.storeCode.trim() || "ALMAS-AKHAVAN",
      currencyLabel: form.currencyLabel.trim() || "تومان",
      invoiceFooterText: form.invoiceFooterText.trim(),
      storePhone: form.storePhone.trim(),
      storeAddress: form.storeAddress.trim(),
    });
    setDraft(null);
    setIsSaving(false);
    toast.success("تنظیمات پنل حضوری با موفقیت ذخیره شد.");
  };

  const handleCancel = () => {
    setDraft(null);
    toast.info("تغییرات ذخیره‌نشده بازگردانی شد.");
  };

  const handleAddBankAccount = () => {
    if (!newBankName.trim() || !newAccountNumber.trim()) {
      toast.error("نام بانک و شماره حساب را وارد کنید.");
      return;
    }
    const account: InStoreBankAccount = {
      id: `ba-${Date.now().toString(36)}`,
      bankName: newBankName.trim(),
      accountHolder: form.storeName || "فروشگاه برنج الماس اخوان",
      accountNumber: newAccountNumber.trim(),
      sheba: newSheba.trim(),
    };
    updateForm({ bankAccounts: [...form.bankAccounts, account] });
    setNewBankName("");
    setNewAccountNumber("");
    setNewSheba("");
  };

  const handleRemoveBankAccount = (id: string) => {
    updateForm({
      bankAccounts: form.bankAccounts.filter((item) => item.id !== id),
    });
  };

  const previewWidthClass =
    form.paperSize === "thermal"
      ? "max-w-[290px]"
      : form.paperSize === "A5"
        ? "max-w-[440px]"
        : "max-w-full";

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <AdminPageHeader
        title="تنظیمات پنل حضوری"
        subtitle="اطلاعات فروشگاه، حساب و فاکتور"
        secondaryAction={
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={!isDirty || isSaving}
            onClick={handleCancel}
          >
            انصراف
          </Button>
        }
        action={
          <Button
            type="button"
            size="md"
            isLoading={isSaving}
            onClick={handleSave}
            startIcon={<SaveIcon className="h-4 w-4" />}
          >
            ذخیره تغییرات
          </Button>
        }
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Internal sidebar navigation */}
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-6">
          <div className="overflow-hidden rounded-[24px] border border-border-subtle bg-surface-card p-3 shadow-card">
            <nav aria-label="زیربخش‌های تنظیمات پنل حضوری" className="flex flex-col gap-1">
              {SETTINGS_NAV.map((item) => {
                const active = activeSection === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => setActiveSection(item.key)}
                    className={cn(
                      "flex items-center gap-3 rounded-2xl px-3.5 py-3 text-start transition-colors cursor-pointer",
                      active
                        ? "bg-brand-light text-brand-dark"
                        : "text-text-muted hover:bg-background hover:text-brand-dark",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                        active
                          ? "bg-brand-primary text-white"
                          : "bg-background text-text-muted",
                      )}
                    >
                      {item.icon}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={cn(
                          "block text-xs sm:text-[13px]",
                          active ? "font-bold text-brand-dark" : "font-bold",
                        )}
                      >
                        {item.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-text-muted">
                        {item.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Active settings section */}
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-8 xl:col-span-9">
          {activeSection === "store" && (
            <>
              <AdminCard title="اطلاعات فروشگاه">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <TextField
                    id="instore-store-name"
                    label="نام فروشگاه"
                    required
                    value={form.storeName}
                    onChange={(event) =>
                      updateForm({ storeName: event.target.value })
                    }
                  />
                  <TextField
                    id="instore-store-phone"
                    label="شماره تماس"
                    dir="ltr"
                    value={form.storePhone}
                    onChange={(event) =>
                      updateForm({ storePhone: event.target.value })
                    }
                    className="[&_input]:text-start [&_input]:tabular-nums"
                  />
                  <div className="sm:col-span-2">
                    <TextField
                      id="instore-store-address"
                      label="نشانی فروشگاه"
                      placeholder="اراک، نشانی فروشگاه"
                      value={form.storeAddress}
                      onChange={(event) =>
                        updateForm({ storeAddress: event.target.value })
                      }
                    />
                  </div>
                  <TextField
                    id="instore-store-code"
                    label="شناسه فروشگاه"
                    dir="ltr"
                    value={form.storeCode}
                    onChange={(event) =>
                      updateForm({ storeCode: event.target.value })
                    }
                    className="[&_input]:text-start [&_input]:font-mono"
                  />
                  <TextField
                    id="instore-currency"
                    label="واحد پول"
                    value={form.currencyLabel}
                    onChange={(event) =>
                      updateForm({ currencyLabel: event.target.value })
                    }
                  />
                </div>
              </AdminCard>

              <AdminCard title="تنظیمات فاکتور">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <TextField
                    id="instore-invoice-prefix"
                    label="پیشوند شماره فاکتور"
                    dir="ltr"
                    placeholder="F-"
                    value={form.invoicePrefix}
                    onChange={(event) =>
                      updateForm({ invoicePrefix: event.target.value })
                    }
                    className="[&_input]:text-start [&_input]:font-mono"
                  />
                  <TextField
                    id="instore-purchase-prefix"
                    label="پیشوند سند خرید"
                    dir="ltr"
                    placeholder="P-"
                    value={form.purchasePrefix}
                    onChange={(event) =>
                      updateForm({ purchasePrefix: event.target.value })
                    }
                    className="[&_input]:text-start [&_input]:font-mono"
                  />
                  <div className="sm:col-span-2">
                    <TextAreaField
                      id="instore-invoice-footer"
                      label="متن انتهای فاکتور"
                      rows={2}
                      placeholder="از خرید شما سپاسگزاریم"
                      value={form.invoiceFooterText}
                      onChange={(event) =>
                        updateForm({ invoiceFooterText: event.target.value })
                      }
                    />
                  </div>
                  <CheckboxField
                    id="instore-show-phone"
                    label="نمایش شماره تماس در فاکتور"
                    checked={form.showPhoneInInvoice}
                    onChange={(checked) =>
                      updateForm({ showPhoneInInvoice: checked })
                    }
                  />
                  <CheckboxField
                    id="instore-show-address"
                    label="نمایش نشانی فروشگاه در فاکتور"
                    checked={form.showAddressInInvoice}
                    onChange={(checked) =>
                      updateForm({ showAddressInInvoice: checked })
                    }
                  />
                </div>
              </AdminCard>

              <div className="flex items-start gap-3 rounded-[24px] border border-info-text/15 bg-info-soft/60 p-4 text-xs leading-6 text-info-text">
                <InfoIcon className="mt-0.5 h-4.5 w-4.5 shrink-0" />
                <div>
                  <p className="font-bold">یادآوری</p>
                  <p className="mt-0.5">
                    اطلاعات نمایشی هستند. پیش از استفاده، جزئیات واقعی فروشگاه
                    و شیوه‌های پرداخت را تکمیل کنید.
                  </p>
                </div>
              </div>
            </>
          )}

          {activeSection === "print" && (
            <>
              <AdminCard title="تنظیمات چاپ فاکتور">
                <div className="flex flex-col gap-4">
                  <SelectField
                    id="instore-paper-size"
                    label="اندازه‌ی کاغذ"
                    value={form.paperSize}
                    onChange={(event) =>
                      updateForm({
                        paperSize: event.target.value as InStorePaperSize,
                      })
                    }
                  >
                    <option value="A4">{PAPER_SIZE_LABELS.A4}</option>
                    <option value="A5">{PAPER_SIZE_LABELS.A5}</option>
                    <option value="thermal">{PAPER_SIZE_LABELS.thermal}</option>
                  </SelectField>

                  <ToggleField
                    id="instore-show-logo"
                    label="نمایش لوگو در فاکتور"
                    description="لوگوی «الماس اخوان» در بالای فاکتور چاپی نمایش داده شود."
                    checked={form.showLogoInInvoice}
                    onChange={(checked) =>
                      updateForm({ showLogoInInvoice: checked })
                    }
                  />

                  <ToggleField
                    id="instore-auto-print"
                    label="چاپ خودکار پس از ثبت فاکتور"
                    description="بلافاصله پس از ذخیره فاکتور فروش حضوری، پنجره‌ی چاپ باز شود."
                    checked={form.autoPrintAfterSave}
                    onChange={(checked) =>
                      updateForm({ autoPrintAfterSave: checked })
                    }
                  />
                </div>
              </AdminCard>

              <AdminCard
                title="پیش‌نمایش ساده‌ی فاکتور"
                subtitle={`اندازه انتخابی: ${PAPER_SIZE_LABELS[form.paperSize]}`}
              >
                <div className="flex justify-center rounded-2xl bg-background/80 p-4 sm:p-6">
                  <div
                    className={cn(
                      "w-full rounded-2xl border border-border-subtle bg-white p-5 shadow-card transition-all",
                      previewWidthClass,
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3">
                      <div className="flex items-center gap-2.5">
                        {form.showLogoInInvoice && (
                          <Image
                            src={LOGO_SRC}
                            alt={form.storeName}
                            width={108}
                            height={28}
                            className="h-6 w-auto object-contain"
                          />
                        )}
                        <div>
                          <p className="text-xs font-bold text-brand-dark sm:text-sm">
                            {form.storeName}
                          </p>
                          <p className="font-mono text-[11px] text-text-muted" dir="ltr">
                            #{form.invoicePrefix}1042
                          </p>
                        </div>
                      </div>
                      <div className="text-end text-[11px] text-text-muted tabular-nums">
                        <p>۱۴۰۴/۰۹/۲۵</p>
                        {form.showPhoneInInvoice && (
                          <p className="mt-0.5">{form.storePhone}</p>
                        )}
                      </div>
                    </div>

                    {form.showAddressInInvoice && (
                      <p className="mt-2.5 text-[11px] text-text-muted">
                        نشانی: {form.storeAddress}
                      </p>
                    )}

                    <div className="mt-3 flex items-center justify-between rounded-xl bg-background px-3 py-2 text-xs">
                      <span className="font-bold text-brand-dark">
                        برنج طارم هاشمی (۲ کیسه)
                      </span>
                      <span className="font-bold tabular-nums text-brand-primary">
                        {formatToman(783000)}
                      </span>
                    </div>

                    <p className="mt-4 border-t border-dashed border-border-subtle pt-3 text-center text-[11px] text-text-muted">
                      {form.invoiceFooterText || "از خرید شما سپاسگزاریم"}
                    </p>
                  </div>
                </div>
              </AdminCard>
            </>
          )}

          {activeSection === "payments" && (
            <>
              <AdminCard title="روش‌های پرداخت فعال">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    {
                      key: "pos" as const,
                      label: "کارت‌خوان",
                      desc: "تسویه با دستگاه POS فروشگاه",
                    },
                    {
                      key: "cash" as const,
                      label: "نقدی",
                      desc: "دریافت مستقیم در صندوق",
                    },
                    {
                      key: "check" as const,
                      label: "چک",
                      desc: "ثبت چک صیادی و پیگیری سررسید",
                    },
                    {
                      key: "transfer" as const,
                      label: "انتقال بانکی",
                      desc: "کارت‌به‌کارت، پایا یا ساتنا",
                    },
                  ].map((method) => (
                    <ToggleField
                      key={method.key}
                      id={`instore-pay-${method.key}`}
                      label={method.label}
                      description={method.desc}
                      checked={form.activePaymentMethods[method.key]}
                      onChange={(checked) =>
                        updateForm({
                          activePaymentMethods: {
                            ...form.activePaymentMethods,
                            [method.key]: checked,
                          },
                        })
                      }
                    />
                  ))}
                </div>
              </AdminCard>

              <AdminCard
                title="لیست بانک‌ها و حساب‌های فروشگاه"
                subtitle="شماره حساب‌های مرجع برای تسویه فاکتورها و اسناد انتقال بانکی"
              >
                <div className="flex flex-col gap-3">
                  {form.bankAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-background/60 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-brand-dark sm:text-[13px]">
                          {acc.bankName} — {acc.accountHolder}
                        </p>
                        <p
                          dir="ltr"
                          className="mt-1 text-end font-mono text-[11px] text-text-muted tabular-nums sm:text-start"
                        >
                          حساب: {acc.accountNumber}
                          {acc.sheba ? ` · ${acc.sheba}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveBankAccount(acc.id)}
                        aria-label={`حذف حساب ${acc.bankName}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-rose-text transition-colors hover:bg-rose-soft cursor-pointer"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  ))}

                  <div className="mt-2 grid grid-cols-1 gap-3 rounded-2xl border border-dashed border-brand-primary/25 p-4 sm:grid-cols-3">
                    <TextField
                      id="new-bank-name"
                      label="نام بانک"
                      placeholder="بانک صادرات"
                      value={newBankName}
                      onChange={(event) => setNewBankName(event.target.value)}
                    />
                    <TextField
                      id="new-bank-account"
                      label="شماره حساب"
                      dir="ltr"
                      placeholder="03122334455"
                      value={newAccountNumber}
                      onChange={(event) =>
                        setNewAccountNumber(event.target.value)
                      }
                      className="[&_input]:text-start [&_input]:font-mono"
                    />
                    <TextField
                      id="new-bank-sheba"
                      label="شماره شبا (اختیاری)"
                      dir="ltr"
                      placeholder="IR..."
                      value={newSheba}
                      onChange={(event) => setNewSheba(event.target.value)}
                      className="[&_input]:text-start [&_input]:font-mono"
                    />
                    <div className="sm:col-span-3 flex justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddBankAccount}
                        startIcon={<PlusIcon className="h-3.5 w-3.5" />}
                      >
                        افزودن حساب بانکی
                      </Button>
                    </div>
                  </div>
                </div>
              </AdminCard>
            </>
          )}

          {activeSection === "notifications" && (
            <AdminCard title="اعلان‌ها و یادآوری‌ها">
              <div className="flex flex-col gap-3.5">
                <ToggleField
                  id="notif-check-reminder"
                  label="یادآوری پیامکی سررسید چک‌های دریافتی"
                  description="برای چک‌های دریافتی پیامک یادآوری زمان‌بندی می‌شود؛ چک‌های پرداختی فقط نشانگر داخل پنل دارند (A03)."
                  checked={form.checkReminderEnabled}
                  onChange={(checked) =>
                    updateForm({ checkReminderEnabled: checked })
                  }
                />

                <div className="max-w-xs">
                  <SelectField
                    id="notif-check-days"
                    label="پیش‌فرض چند روز قبل"
                    disabled={!form.checkReminderEnabled}
                    value={String(form.checkReminderDays)}
                    onChange={(event) =>
                      updateForm({
                        checkReminderDays: Number.parseInt(event.target.value, 10) || 0,
                      })
                    }
                  >
                    {CHECK_REMINDER_DAY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </SelectField>
                </div>

                <div className="rounded-2xl border border-border-subtle bg-background/70 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-brand-dark">
                      پیش‌نمایش زنده‌ی قالب «یادآوری سررسید چک»
                    </span>
                    <Link
                      href="/admin/settings/sms?template=check_reminder"
                      className="font-bold text-brand-primary hover:text-brand-dark"
                    >
                      ویرایش قالب در پنل سایت ←
                    </Link>
                  </div>
                  <p className="mt-2 leading-6 text-text-muted">
                    {renderSmsTemplate(
                      "check_reminder",
                      {
                        name: "علی محمدی",
                        check_number: "#۱۰۰۴۵",
                        amount: "۱۲,۵۰۰,۰۰۰",
                        due_date: "۱۴۰۴/۱۰/۰۱",
                      },
                      smsTemplates,
                    )}
                  </p>
                  <p className="mt-2 text-[11px] text-text-muted">
                    نکته: این متن مستقیماً از تنظیمات پیامک پنل سایت خوانده می‌شود (بدون کپی).
                    ارسال خودکار زمان‌بندی‌شده در فاز بک‌اند انجام خواهد شد.
                  </p>
                </div>

                <ToggleField
                  id="notif-low-stock"
                  label="هشدار موجودی کم"
                  description="در صورت کاهش موجودی محصولات انبار به زیر حد مجاز، هشدار نمایش داده شود."
                  checked={form.lowStockAlertEnabled}
                  onChange={(checked) =>
                    updateForm({ lowStockAlertEnabled: checked })
                  }
                />

                <ToggleField
                  id="notif-new-invoice"
                  label="اعلان فاکتور جدید"
                  description="پس از ثبت هر فاکتور فروش حضوری جدید، خلاصه‌ی اعلان در پنل ثبت شود."
                  checked={form.newInvoiceAlertEnabled}
                  onChange={(checked) =>
                    updateForm({ newInvoiceAlertEnabled: checked })
                  }
                />
              </div>
            </AdminCard>
          )}

          {activeSection === "admins" && (
            <AdminCard
              title="مدیران و دسترسی پنل حضوری"
              subtitle="نقش‌ها از سیستم دسترسی مرکزی پنل مدیریت سایت خوانده می‌شوند؛ در حال حاضر فقط «مدیر کل» به پنل حضوری دسترسی دارد."
              bodyClassName="p-0 sm:p-0"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-start text-xs sm:text-[13px]">
                  <thead>
                    <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted sm:text-xs">
                      <th scope="col" className="px-5 py-3 text-start font-bold">نام کاربر</th>
                      <th scope="col" className="px-5 py-3 text-start font-bold">نقش</th>
                      <th scope="col" className="px-5 py-3 text-start font-bold">شماره همراه</th>
                      <th scope="col" className="px-5 py-3 text-start font-bold">دسترسی پنل حضوری</th>
                      <th scope="col" className="px-5 py-3 text-end font-bold">وضعیت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {adminsStore.value.map((admin) => {
                      const hasAccess = canPerformInStore(
                        admin.role,
                        "dashboard.view",
                      );
                      return (
                        <tr key={admin.id} className="hover:bg-background/60">
                          <td className="px-5 py-3.5 font-bold text-brand-dark">
                            {admin.fullName}
                          </td>
                          <td className="px-5 py-3.5">
                            <span className="rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
                              {ROLE_LABELS[admin.role]}
                            </span>
                          </td>
                          <td
                            dir="ltr"
                            className="px-5 py-3.5 text-end tabular-nums text-text-muted sm:text-start"
                          >
                            {toPersianDigits(admin.mobile)}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold",
                                hasAccess
                                  ? "bg-brand-light text-brand-dark"
                                  : "bg-disabled-bg text-text-muted",
                              )}
                            >
                              {hasAccess ? "دسترسی کامل" : "عدم دسترسی"}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-end">
                            <StatusBadge status={admin.status} size="xs" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </AdminCard>
          )}
        </div>
      </div>
    </div>
  );
}
