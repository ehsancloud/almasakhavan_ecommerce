"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  InfoIcon,
  SendIcon,
} from "@/components/icons";
import {
  AdminCard,
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import { AdminImageUploader } from "@/components/admin/ui/image-uploader";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { InStoreFormPage } from "@/components/in-store/ui/in-store-form-page";
import { Button } from "@/components/ui/button";
import {
  CHECK_REMINDER_DAY_OPTIONS,
  computeCheckReminderMeta,
} from "@/lib/in-store/check-reminder";
import { toCanonicalMobile } from "@/lib/mobile";
import { smsProvider, useSmsTemplates } from "@/lib/sms/provider";
import {
  formatCheckNumber,
  formatInvoiceCode,
  formatJalaliDate,
  formatToman,
  nextCheckNumber,
  nextReceiptCode,
  parseJalaliToIso,
  toEnglishDigits,
} from "@/lib/in-store/format";
import {
  useInStoreChecks,
  useInStoreCustomers,
  useInStoreInvoices,
  useInStorePayments,
  useInStorePurchases,
  useInStoreSettings,
  useInStoreSuppliers,
} from "@/lib/in-store/stores";
import type {
  CheckBank,
  CheckStatus,
  CheckType,
  InStoreCheck,
  InStoreCustomer,
  InStoreInvoice,
  InStorePayment,
  Supplier,
  WholesalePurchase,
} from "@/lib/in-store/types";

function parsePositiveInt(value: string): number {
  const cleaned = toEnglishDigits(value).replace(/[^\d]/g, "");
  return cleaned ? Number.parseInt(cleaned, 10) : 0;
}

export interface InStoreCheckFormProps {
  mode: "create" | "edit";
  checkId?: string;
}

/**
 * Shared create/edit check form.
 * Automatically fills party mobile, filters related invoices/purchases by party,
 * and creates a recorded payment receipt when status transitions to `cashed`.
 */
export function InStoreCheckForm({ mode, checkId }: InStoreCheckFormProps) {
  const router = useRouter();
  const { value: checks, save: saveChecks } = useInStoreChecks();
  const { value: customers } = useInStoreCustomers();
  const { value: suppliers } = useInStoreSuppliers();
  const { value: invoices } = useInStoreInvoices();
  const { value: purchases } = useInStorePurchases();
  const { value: payments, save: savePayments } = useInStorePayments();
  const { value: settings } = useInStoreSettings();

  const decodedId = checkId ? decodeURIComponent(checkId) : "";
  const existing =
    mode === "edit" && decodedId
      ? checks.find((item) => item.id === decodedId) ?? null
      : null;

  if (mode === "edit" && !existing) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="چک مورد نظر پیدا نشد"
          description="شناسه چک واردشده در داده‌های موجود نیست."
          action={
            <Button
              href="/in-store/checks"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به مدیریت چک‌ها
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <CheckFormInner
      key={existing?.id ?? "new-check"}
      mode={mode}
      existing={existing}
      checks={checks}
      customers={customers}
      suppliers={suppliers}
      invoices={invoices}
      purchases={purchases}
      payments={payments}
      defaultReminderDays={
        typeof settings.checkReminderDays === "number"
          ? settings.checkReminderDays
          : 3
      }
      globalReminderEnabled={settings.checkReminderEnabled}
      onSaveChecks={saveChecks}
      onSavePayments={savePayments}
      onDone={() => router.push("/in-store/checks")}
    />
  );
}

function CheckFormInner({
  mode,
  existing,
  checks,
  customers,
  suppliers,
  invoices,
  purchases,
  payments,
  defaultReminderDays,
  globalReminderEnabled,
  onSaveChecks,
  onSavePayments,
  onDone,
}: {
  mode: "create" | "edit";
  existing: InStoreCheck | null;
  checks: InStoreCheck[];
  customers: InStoreCustomer[];
  suppliers: Supplier[];
  invoices: InStoreInvoice[];
  purchases: WholesalePurchase[];
  payments: InStorePayment[];
  defaultReminderDays: number;
  globalReminderEnabled: boolean;
  onSaveChecks: (next: InStoreCheck[]) => void;
  onSavePayments: (next: InStorePayment[]) => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const { templates: smsTemplates } = useSmsTemplates();
  const isEdit = mode === "edit" && Boolean(existing);

  const [checkNumber, setCheckNumber] = useState(
    existing?.checkNumber ?? nextCheckNumber(checks.map((c) => c.checkNumber)),
  );
  const [amountText, setAmountText] = useState(
    existing ? String(existing.amount) : "",
  );
  const [bank, setBank] = useState<CheckBank>(existing?.bank ?? "ملی");
  const [accountNumber, setAccountNumber] = useState(
    existing?.accountNumber ?? "",
  );
  const [dueDateText, setDueDateText] = useState(
    existing ? formatJalaliDate(existing.dueDate) : "۱۴۰۴/۱۰/۰۱",
  );
  const [checkType, setCheckType] = useState<CheckType>(
    existing?.type ?? "receivable",
  );
  const [description, setDescription] = useState(existing?.description ?? "");

  const [ownerId, setOwnerId] = useState(
    existing?.ownerId ?? customers[0]?.id ?? "",
  );
  const [mobile, setMobile] = useState(
    existing?.mobile ?? customers[0]?.mobile ?? "",
  );
  const [relatedInvoiceCode, setRelatedInvoiceCode] = useState(
    existing?.relatedInvoiceCode ?? "",
  );

  const [status, setStatus] = useState<CheckStatus>(
    existing?.status ?? "pending",
  );
  const [reminderEnabled, setReminderEnabled] = useState(
    existing?.type === "payable" ? false : existing?.reminderEnabled ?? true,
  );
  const [reminderDays, setReminderDays] = useState(
    String(
      typeof existing?.reminderDays === "number"
        ? existing.reminderDays
        : defaultReminderDays,
    ),
  );
  const [reminderSentAt, setReminderSentAt] = useState<string | null>(
    existing?.reminderSentAt ?? null,
  );
  const [isSendingReminder, setIsSendingReminder] = useState(false);
  const [imageUrl, setImageUrl] = useState(existing?.imageUrl ?? "");

  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const partyOptions = useMemo(() => {
    return checkType === "receivable"
      ? customers.map((c) => ({ id: c.id, label: c.fullName, mobile: c.mobile }))
      : suppliers.map((s) => ({ id: s.id, label: s.name, mobile: s.mobile }));
  }, [checkType, customers, suppliers]);

  const relatedOptions = useMemo(() => {
    if (!ownerId) return [];
    if (checkType === "receivable") {
      return invoices
        .filter((inv) => inv.customerId === ownerId)
        .map((inv) => ({
          code: inv.code,
          label: `${formatInvoiceCode(inv.code)} — ${formatToman(inv.total)}`,
        }));
    }
    return purchases
      .filter((pur) => pur.supplierId === ownerId)
      .map((pur) => ({
        code: pur.code,
        label: `${formatInvoiceCode(pur.code)} — ${formatToman(pur.total)}`,
      }));
  }, [checkType, ownerId, invoices, purchases]);

  const selectedPartyObj = partyOptions.find((opt) => opt.id === ownerId);
  const reminderMeta = useMemo(
    () =>
      computeCheckReminderMeta(
        {
          type: checkType,
          status,
          mobile,
          ownerName: selectedPartyObj?.label ?? existing?.ownerName ?? "",
          checkNumber,
          amount: parsePositiveInt(amountText),
          dueDate: parseJalaliToIso(dueDateText) ?? existing?.dueDate ?? new Date().toISOString(),
          reminderEnabled: checkType === "payable" ? false : reminderEnabled,
          reminderDays: Number.parseInt(reminderDays, 10) || 0,
          reminderSentAt,
        },
        globalReminderEnabled,
        smsTemplates,
      ),
    [
      checkType,
      status,
      mobile,
      selectedPartyObj,
      existing,
      checkNumber,
      amountText,
      dueDateText,
      reminderEnabled,
      reminderDays,
      reminderSentAt,
      globalReminderEnabled,
      smsTemplates,
    ],
  );

  const handleManualSendReminder = async () => {
    const canonical = toCanonicalMobile(mobile);
    if (checkType === "payable" || !canonical) return;
    setIsSendingReminder(true);
    try {
      await smsProvider.send({
        to: canonical,
        template: "check_reminder",
        variables: {
          name: selectedPartyObj?.label ?? existing?.ownerName ?? "مشتری گرامی",
          check_number: formatCheckNumber(checkNumber || "10000"),
          amount: formatToman(parsePositiveInt(amountText)).replace(/\s*تومان$/, ""),
          due_date: dueDateText,
        },
      });
      const sentIso = new Date().toISOString();
      setReminderSentAt(sentIso);
      if (isEdit && existing) {
        onSaveChecks(
          checks.map((item) =>
            item.id === existing.id
              ? { ...item, reminderSentAt: sentIso, reminderStatus: "sent" }
              : item,
          ),
        );
      }
      toast.success("پیامک یادآوری سررسید چک ثبت شد (حالت Mock).");
    } finally {
      setIsSendingReminder(false);
    }
  };

  const handleTypeChange = (nextType: CheckType) => {
    setCheckType(nextType);
    if (nextType === "payable") {
      setReminderEnabled(false);
    }
    const list =
      nextType === "receivable"
        ? customers.map((c) => ({ id: c.id, mobile: c.mobile }))
        : suppliers.map((s) => ({ id: s.id, mobile: s.mobile }));
    setOwnerId(list[0]?.id ?? "");
    setMobile(list[0]?.mobile ?? "");
    setRelatedInvoiceCode("");
  };

  const handleOwnerChange = (nextOwnerId: string) => {
    setOwnerId(nextOwnerId);
    const party = partyOptions.find((opt) => opt.id === nextOwnerId);
    setMobile(party?.mobile ?? "");
    setRelatedInvoiceCode("");
    if (errorSummary) setErrorSummary(null);
  };

  const handleSubmit = async () => {
    const cleanNumber = toEnglishDigits(checkNumber).replace(/[^\d]/g, "").trim();
    if (!cleanNumber) {
      setErrorSummary("شماره چک الزامی است.");
      return false;
    }

    const numericAmount = parsePositiveInt(amountText);
    if (numericAmount <= 0) {
      setErrorSummary("مبلغ چک باید بیشتر از صفر باشد.");
      return false;
    }

    const parsedDueIso = parseJalaliToIso(dueDateText);
    if (!parsedDueIso) {
      setErrorSummary("تاریخ سررسید نامعتبر است (مثال: ۱۴۰۴/۱۰/۰۱).");
      return false;
    }

    const selectedParty = partyOptions.find((opt) => opt.id === ownerId);
    if (!selectedParty) {
      setErrorSummary("لطفاً صاحب چک را انتخاب کنید.");
      return false;
    }

    setErrorSummary(null);
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 300));

    const parsedReminderDays = Number.parseInt(reminderDays, 10);
    const effectiveReminderEnabled = checkType === "receivable" && reminderEnabled;
    const record: InStoreCheck = {
      id: existing?.id ?? `chk-${Date.now().toString(36)}`,
      checkNumber: cleanNumber,
      ownerId: selectedParty.id,
      ownerName: selectedParty.label,
      mobile: toCanonicalMobile(mobile) ?? (toEnglishDigits(mobile).replace(/[^\d+]/g, "") || selectedParty.mobile),
      bank,
      accountNumber: toEnglishDigits(accountNumber).replace(/\s+/g, ""),
      amount: numericAmount,
      dueDate: parsedDueIso,
      type: checkType,
      description: description.trim(),
      status,
      reminderEnabled: effectiveReminderEnabled,
      reminderDays: Number.isNaN(parsedReminderDays) ? defaultReminderDays : parsedReminderDays,
      reminderSentAt: checkType === "payable" ? null : reminderSentAt,
      reminderStatus:
        checkType === "payable"
          ? undefined
          : reminderSentAt
            ? "sent"
            : effectiveReminderEnabled && status === "pending"
              ? "scheduled"
              : "not_sent",
      relatedInvoiceCode: relatedInvoiceCode || null,
      imageUrl,
    };

    if (isEdit && existing) {
      onSaveChecks(
        checks.map((item) => (item.id === existing.id ? record : item)),
      );
    } else {
      onSaveChecks([record, ...checks]);
    }

    // Automatically generate a recorded payment/receipt when transitioning to "cashed"
    const transitionedToCashed =
      status === "cashed" && (!isEdit || existing?.status !== "cashed");
    let createdReceiptCode: string | null = null;
    if (
      transitionedToCashed &&
      !payments.some((p) => p.checkNumber === cleanNumber)
    ) {
      createdReceiptCode = nextReceiptCode(payments.map((p) => p.code));
      const newReceipt: InStorePayment = {
        code: createdReceiptCode,
        partyType: checkType === "receivable" ? "customer" : "supplier",
        partyId: selectedParty.id,
        partyName: selectedParty.label,
        date: new Date().toISOString(),
        method: "check",
        amount: numericAmount,
        direction:
          checkType === "receivable"
            ? "receive_from_customer"
            : "pay_to_supplier",
        status: "recorded",
        trackingNumber: `CHK-${cleanNumber}`,
        relatedInvoiceCode: record.relatedInvoiceCode,
        checkNumber: cleanNumber,
        receiptImageUrl: imageUrl,
      };
      onSavePayments([newReceipt, ...payments]);
    }

    setIsSaving(false);
    onDone();
    if (createdReceiptCode) {
      return `چک ${formatCheckNumber(cleanNumber)} وصول شد و سند ${formatInvoiceCode(createdReceiptCode)} در پرداخت‌ها ثبت گردید.`;
    }
    return isEdit
      ? `اطلاعات چک ${formatCheckNumber(cleanNumber)} با موفقیت به‌روزرسانی شد.`
      : `چک جدید ${formatCheckNumber(cleanNumber)} با موفقیت ثبت شد.`;
  };

  return (
    <InStoreFormPage
      formId="in-store-check-form"
      title={
        isEdit && existing
          ? `ویرایش چک ${formatCheckNumber(existing.checkNumber)}`
          : "ثبت چک جدید"
      }
      subtitle="ثبت مشخصات چک، طرف حساب، فاکتور مرتبط و تنظیم یادآوری سررسید"
      breadcrumbItems={
        isEdit && existing
          ? [
              { label: "مدیریت چک‌ها", href: "/in-store/checks" },
              { label: `ویرایش ${formatCheckNumber(existing.checkNumber)}` },
            ]
          : [
              { label: "مدیریت چک‌ها", href: "/in-store/checks" },
              { label: "ثبت چک" },
            ]
      }
      saveLabel="ذخیره چک"
      cancelHref="/in-store/checks"
      isSaving={isSaving}
      errorSummary={errorSummary}
      onSubmit={handleSubmit}
      mainContent={
        <>
          <AdminCard title="مشخصات چک">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                id="check-number"
                label="شماره چک"
                required
                dir="ltr"
                placeholder="شماره صیادی یا شماره چک"
                value={checkNumber}
                onChange={(event) => {
                  setCheckNumber(event.target.value);
                  if (errorSummary) setErrorSummary(null);
                }}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <TextField
                id="check-amount"
                label="مبلغ چک (تومان)"
                required
                dir="ltr"
                inputMode="numeric"
                placeholder="2800000"
                value={amountText}
                onChange={(event) => {
                  setAmountText(event.target.value);
                  if (errorSummary) setErrorSummary(null);
                }}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <SelectField
                id="check-bank"
                label="بانک"
                required
                value={bank}
                onChange={(event) => setBank(event.target.value as CheckBank)}
              >
                <option value="ملی">ملی</option>
                <option value="ملت">ملت</option>
                <option value="صادرات">صادرات</option>
              </SelectField>

              <TextField
                id="check-account"
                label="شماره حساب (صادرکننده)"
                dir="ltr"
                placeholder="0105544332200"
                value={accountNumber}
                onChange={(event) => setAccountNumber(event.target.value)}
                className="[&_input]:text-start [&_input]:font-mono [&_input]:tabular-nums"
              />

              <TextField
                id="check-due-date"
                label="تاریخ سررسید"
                required
                placeholder="۱۴۰۴/۱۰/۰۱"
                value={dueDateText}
                onChange={(event) => {
                  setDueDateText(event.target.value);
                  if (errorSummary) setErrorSummary(null);
                }}
                className="[&_input]:tabular-nums"
              />

              <SelectField
                id="check-type"
                label="نوع چک"
                value={checkType}
                onChange={(event) =>
                  handleTypeChange(event.target.value as CheckType)
                }
              >
                <option value="receivable">دریافتی (از مشتری)</option>
                <option value="payable">پرداختی (به تأمین‌کننده)</option>
              </SelectField>

              <div className="sm:col-span-2">
                <TextAreaField
                  id="check-description"
                  label="شرح چک"
                  rows={3}
                  placeholder="توضیحات بابت فاکتور یا توافق سررسید…"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </div>
            </div>
          </AdminCard>

          <AdminCard title="اطلاعات طرف حساب">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                id="check-owner"
                label={
                  checkType === "receivable"
                    ? "صاحب چک (مشتری)"
                    : "صاحب چک (تأمین‌کننده)"
                }
                required
                value={ownerId}
                onChange={(event) => handleOwnerChange(event.target.value)}
              >
                <option value="">
                  {checkType === "receivable"
                    ? "انتخاب مشتری..."
                    : "انتخاب تأمین‌کننده..."}
                </option>
                {partyOptions.map((party) => (
                  <option key={party.id} value={party.id}>
                    {party.label}
                  </option>
                ))}
              </SelectField>

              <TextField
                id="check-mobile"
                label="شماره همراه"
                dir="ltr"
                placeholder="09121234567"
                value={mobile}
                onChange={(event) => setMobile(event.target.value)}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <div className="sm:col-span-2">
                <SelectField
                  id="check-related-invoice"
                  label={
                    checkType === "receivable"
                      ? "فاکتور مرتبط (از فاکتورهای این مشتری)"
                      : "سند خرید مرتبط (از خریدهای این تأمین‌کننده)"
                  }
                  value={relatedInvoiceCode}
                  onChange={(event) =>
                    setRelatedInvoiceCode(event.target.value)
                  }
                >
                  <option value="">بدون فاکتور مرتبط</option>
                  {relatedOptions.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label}
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>
          </AdminCard>
        </>
      }
      sideContent={
        <>
          <AdminCard
            title="وضعیت و یادآوری"
            action={<StatusBadge status={status} size="xs" />}
          >
            <div className="flex flex-col gap-3.5">
              <SelectField
                id="check-status"
                label="وضعیت چک"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as CheckStatus)
                }
              >
                <option value="pending">در انتظار وصول</option>
                <option value="cashed">وصول شده</option>
                <option value="unpaid">پرداخت نشده</option>
              </SelectField>

              {reminderMeta.isPayable ? (
                <div className="flex items-start gap-2 rounded-2xl border border-border-subtle bg-background/70 p-3 text-[11px] leading-5 text-text-muted">
                  <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                  <p>
                    یادآوری پیامکی برای چک‌های <strong>پرداختی</strong> غیرفعال است (A03)؛ تنها
                    نشانگر سررسید داخل پنل نمایش داده می‌شود.
                  </p>
                </div>
              ) : (
                <>
                  <SelectField
                    id="check-reminder-days"
                    label="یادآوری سررسید"
                    value={reminderDays}
                    disabled={!reminderEnabled}
                    onChange={(event) => setReminderDays(event.target.value)}
                  >
                    {CHECK_REMINDER_DAY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </SelectField>

                  <CheckboxField
                    id="check-reminder-enabled"
                    label="یادآوری پیامکی سررسید فعال باشد"
                    checked={reminderEnabled}
                    onChange={setReminderEnabled}
                  />

                  {reminderMeta.missingMobile && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-2xl border border-warning-text/20 bg-warning-soft p-3 text-[11px] font-bold leading-5 text-warning-text"
                    >
                      <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                      <p>
                        صاحب چک شماره موبایل معتبر ندارد؛ پیش از زمان‌بندی یا ارسال پیامک
                        یادآوری، شماره‌ی همراه را وارد کنید.
                      </p>
                    </div>
                  )}

                  <div className="rounded-2xl border border-border-subtle bg-background/70 p-3 text-[11px]">
                    <p className="font-bold text-brand-dark">
                      پیامک یادآوری: {reminderMeta.statusLabel}
                    </p>
                    <p className="mt-1.5 leading-5 text-text-muted">
                      {reminderMeta.previewBody}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      fullWidth
                      className="mt-2.5"
                      disabled={!reminderMeta.canSendManual || isSendingReminder}
                      isLoading={isSendingReminder}
                      onClick={handleManualSendReminder}
                      startIcon={<SendIcon className="h-3.5 w-3.5" />}
                    >
                      ارسال دستی یادآوری
                    </Button>
                  </div>
                </>
              )}

              {status === "cashed" && (!isEdit || existing?.status !== "cashed") && (
                <div className="flex items-start gap-2 rounded-2xl bg-brand-light/70 p-3 text-xs leading-5 text-brand-dark">
                  <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                  <p>
                    با ذخیره این چک با وضعیت «وصول شده»، یک سند ثبت‌شده در بخش
                    «پرداخت‌ها» به‌صورت خودکار ایجاد می‌شود.
                  </p>
                </div>
              )}
            </div>
          </AdminCard>

          <AdminCard title="تصویر چک">
            <AdminImageUploader
              value={imageUrl}
              onChange={setImageUrl}
              alt="تصویر چک"
              addLabel="+ افزودن تصویر چک"
              changeLabel="تغییر تصویر چک"
              hint="حداکثر ۵ مگابایت · PNG یا JPG"
              allowClear
            />
          </AdminCard>
        </>
      }
    />
  );
}
