"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeftIcon } from "@/components/icons";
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
import { InStoreFormPage } from "@/components/in-store/ui/in-store-form-page";
import { Button } from "@/components/ui/button";
import {
  formatInvoiceCode,
  formatJalaliDate,
  formatToman,
  nextReceiptCode,
  parseJalaliToIso,
  toEnglishDigits,
} from "@/lib/in-store/format";
import {
  PAYMENT_DIRECTION_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/in-store/mock-data";
import {
  applyPaymentToCustomerBalance,
  useInStoreChecks,
  useInStoreCustomers,
  useInStoreInvoices,
  useInStorePayments,
  useInStorePurchases,
  useInStoreSuppliers,
} from "@/lib/in-store/stores";
import type {
  InStoreCheck,
  InStoreCustomer,
  InStoreInvoice,
  InStorePayment,
  PaymentDirection,
  PaymentMethod,
  PaymentStatus,
  Supplier,
  WholesalePurchase,
} from "@/lib/in-store/types";

function parsePositiveInt(value: string): number {
  const cleaned = toEnglishDigits(value).replace(/[^\d]/g, "");
  return cleaned ? Number.parseInt(cleaned, 10) : 0;
}

export interface InStorePaymentFormProps {
  mode: "create" | "edit";
  paymentCode?: string;
}

/**
 * Shared create/edit payment & receipt form.
 * Dynamically switches party list between customers and suppliers, updates
 * customer balance reversibly when enabled, and shows live transaction summary.
 */
export function InStorePaymentForm({
  mode,
  paymentCode,
}: InStorePaymentFormProps) {
  const router = useRouter();
  const { value: payments, save: savePayments } = useInStorePayments();
  const { value: customers, save: saveCustomers } = useInStoreCustomers();
  const { value: suppliers } = useInStoreSuppliers();
  const { value: invoices } = useInStoreInvoices();
  const { value: purchases } = useInStorePurchases();
  const { value: checks } = useInStoreChecks();

  const normalizedCode = paymentCode
    ? decodeURIComponent(paymentCode).replace(/^#/, "")
    : "";
  const existing =
    mode === "edit" && normalizedCode
      ? payments.find((item) => item.code === normalizedCode) ?? null
      : null;

  if (mode === "edit" && !existing) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="سند پرداخت مورد نظر پیدا نشد"
          description="شماره سند واردشده در داده‌های موجود نیست."
          action={
            <Button
              href="/in-store/payments"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به پرداخت‌ها
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <PaymentFormInner
      key={existing?.code ?? "new-payment"}
      mode={mode}
      existing={existing}
      payments={payments}
      customers={customers}
      suppliers={suppliers}
      invoices={invoices}
      purchases={purchases}
      checks={checks}
      onSavePayments={savePayments}
      onSaveCustomers={saveCustomers}
      onDone={() => router.push("/in-store/payments")}
    />
  );
}

function PaymentFormInner({
  mode,
  existing,
  payments,
  customers,
  suppliers,
  invoices,
  purchases,
  checks,
  onSavePayments,
  onSaveCustomers,
  onDone,
}: {
  mode: "create" | "edit";
  existing: InStorePayment | null;
  payments: InStorePayment[];
  customers: InStoreCustomer[];
  suppliers: Supplier[];
  invoices: InStoreInvoice[];
  purchases: WholesalePurchase[];
  checks: InStoreCheck[];
  onSavePayments: (next: InStorePayment[]) => void;
  onSaveCustomers: (next: InStoreCustomer[]) => void;
  onDone: () => void;
}) {
  const isEdit = mode === "edit" && Boolean(existing);

  const [direction, setDirection] = useState<PaymentDirection>(
    existing?.direction ?? "receive_from_customer",
  );
  const [partyId, setPartyId] = useState(
    existing?.partyId ?? customers[0]?.id ?? "",
  );
  const [amountText, setAmountText] = useState(
    existing ? String(existing.amount) : "",
  );
  const [dateText, setDateText] = useState(
    existing ? formatJalaliDate(existing.date) : formatJalaliDate(new Date()),
  );
  const [method, setMethod] = useState<PaymentMethod>(existing?.method ?? "pos");
  const [trackingNumber, setTrackingNumber] = useState(
    existing?.trackingNumber ?? "",
  );
  const [description, setDescription] = useState(existing?.description ?? "");
  const [relatedInvoiceCode, setRelatedInvoiceCode] = useState(
    existing?.relatedInvoiceCode ?? "",
  );
  const [checkNumber, setCheckNumber] = useState(existing?.checkNumber ?? "");
  const [status, setStatus] = useState<PaymentStatus>(
    existing?.status ?? "recorded",
  );
  const [applyToBalance, setApplyToBalance] = useState(
    isEdit ? Boolean(existing?.appliedToBalance) : true,
  );
  const [receiptImageUrl, setReceiptImageUrl] = useState(
    existing?.receiptImageUrl ?? "",
  );

  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isCustomer = direction === "receive_from_customer";

  const partyOptions = useMemo(() => {
    return isCustomer
      ? customers.map((c) => ({ id: c.id, name: c.fullName }))
      : suppliers.map((s) => ({ id: s.id, name: s.name }));
  }, [isCustomer, customers, suppliers]);

  const relatedOptions = useMemo(() => {
    if (!partyId) return [];
    if (isCustomer) {
      return invoices
        .filter((inv) => inv.customerId === partyId)
        .map((inv) => ({
          code: inv.code,
          label: `${formatInvoiceCode(inv.code)} — ${formatToman(inv.total)}`,
        }));
    }
    return purchases
      .filter((pur) => pur.supplierId === partyId)
      .map((pur) => ({
        code: pur.code,
        label: `${formatInvoiceCode(pur.code)} — ${formatToman(pur.total)}`,
      }));
  }, [isCustomer, partyId, invoices, purchases]);

  const partyChecks = useMemo(
    () => checks.filter((c) => c.ownerId === partyId),
    [checks, partyId],
  );

  const selectedParty = partyOptions.find((p) => p.id === partyId) ?? null;
  const numericAmount = parsePositiveInt(amountText);

  const handleDirectionChange = (nextDir: PaymentDirection) => {
    setDirection(nextDir);
    const list =
      nextDir === "receive_from_customer"
        ? customers.map((c) => c.id)
        : suppliers.map((s) => s.id);
    setPartyId(list[0] ?? "");
    setRelatedInvoiceCode("");
    setCheckNumber("");
  };

  const handleSubmit = async () => {
    if (!selectedParty) {
      setErrorSummary("لطفاً طرف حساب تراکنش را انتخاب کنید.");
      return false;
    }
    if (numericAmount <= 0) {
      setErrorSummary("مبلغ تراکنش باید بیشتر از صفر باشد.");
      return false;
    }
    const parsedDate = parseJalaliToIso(dateText);
    if (!parsedDate) {
      setErrorSummary("تاریخ پرداخت نامعتبر است (مثال: ۱۴۰۴/۰۹/۲۵).");
      return false;
    }

    setErrorSummary(null);
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 300));

    const code =
      isEdit && existing
        ? existing.code
        : nextReceiptCode(payments.map((p) => p.code));

    const record: InStorePayment = {
      code,
      partyType: isCustomer ? "customer" : "supplier",
      partyId: selectedParty.id,
      partyName: selectedParty.name,
      date: parsedDate,
      method,
      amount: numericAmount,
      direction,
      status,
      trackingNumber: trackingNumber.trim(),
      relatedInvoiceCode: relatedInvoiceCode || null,
      checkNumber: method === "check" ? checkNumber.trim() || null : null,
      receiptImageUrl,
      description: description.trim(),
      appliedToBalance: isCustomer ? applyToBalance : false,
    };

    // Reversibly synchronize customer balance when toggled on
    let nextCustomers = [...customers];
    if (isEdit && existing?.appliedToBalance && existing.partyType === "customer") {
      nextCustomers = applyPaymentToCustomerBalance(
        nextCustomers,
        existing.partyId,
        existing.amount,
        existing.direction,
        -1,
      );
    }
    if (record.appliedToBalance && record.partyType === "customer") {
      nextCustomers = applyPaymentToCustomerBalance(
        nextCustomers,
        record.partyId,
        record.amount,
        record.direction,
        1,
      );
    }
    if (
      (isEdit && existing?.appliedToBalance) ||
      (record.appliedToBalance && record.partyType === "customer")
    ) {
      onSaveCustomers(nextCustomers);
    }

    if (isEdit && existing) {
      onSavePayments(
        payments.map((item) => (item.code === existing.code ? record : item)),
      );
    } else {
      onSavePayments([record, ...payments]);
    }

    setIsSaving(false);
    onDone();
    if (record.appliedToBalance && record.partyType === "customer") {
      return `سند ${formatInvoiceCode(code)} ثبت و مانده حساب «${selectedParty.name}» به‌روزرسانی شد.`;
    }
    return isEdit
      ? `سند ${formatInvoiceCode(code)} با موفقیت ویرایش شد.`
      : `سند پرداخت جدید ${formatInvoiceCode(code)} با موفقیت ثبت شد.`;
  };

  return (
    <InStoreFormPage
      formId="in-store-payment-form"
      title={
        isEdit && existing
          ? `ویرایش پرداخت ${formatInvoiceCode(existing.code)}`
          : "ثبت پرداخت"
      }
      subtitle="ثبت دریافت از مشتری یا پرداخت به تأمین‌کننده و پیوند به فاکتور یا چک"
      breadcrumbItems={
        isEdit && existing
          ? [
              { label: "پرداخت‌ها", href: "/in-store/payments" },
              { label: `ویرایش ${formatInvoiceCode(existing.code)}` },
            ]
          : [
              { label: "پرداخت‌ها", href: "/in-store/payments" },
              { label: "ثبت سند جدید" },
            ]
      }
      saveLabel="ثبت پرداخت"
      cancelHref="/in-store/payments"
      isSaving={isSaving}
      errorSummary={errorSummary}
      onSubmit={handleSubmit}
      mainContent={
        <>
          <AdminCard title="جزئیات پرداخت">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                id="payment-direction"
                label="نوع تراکنش"
                required
                value={direction}
                onChange={(event) =>
                  handleDirectionChange(event.target.value as PaymentDirection)
                }
              >
                <option value="receive_from_customer">دریافت از مشتری</option>
                <option value="pay_to_supplier">پرداخت به تأمین‌کننده</option>
              </SelectField>

              <SelectField
                id="payment-party"
                label={isCustomer ? "طرف حساب (مشتری)" : "طرف حساب (تأمین‌کننده)"}
                required
                value={partyId}
                onChange={(event) => {
                  setPartyId(event.target.value);
                  setRelatedInvoiceCode("");
                  setCheckNumber("");
                  if (errorSummary) setErrorSummary(null);
                }}
              >
                <option value="">
                  {isCustomer ? "انتخاب مشتری..." : "انتخاب تأمین‌کننده..."}
                </option>
                {partyOptions.map((party) => (
                  <option key={party.id} value={party.id}>
                    {party.name}
                  </option>
                ))}
              </SelectField>

              <TextField
                id="payment-amount"
                label="مبلغ (تومان)"
                required
                dir="ltr"
                inputMode="numeric"
                placeholder="2000000"
                value={amountText}
                onChange={(event) => {
                  setAmountText(event.target.value);
                  if (errorSummary) setErrorSummary(null);
                }}
                className="[&_input]:text-start [&_input]:tabular-nums"
              />

              <TextField
                id="payment-date"
                label="تاریخ پرداخت"
                required
                placeholder="۱۴۰۴/۰۹/۲۵"
                value={dateText}
                onChange={(event) => setDateText(event.target.value)}
                className="[&_input]:tabular-nums"
              />

              <SelectField
                id="payment-method"
                label="روش پرداخت"
                required
                value={method}
                onChange={(event) =>
                  setMethod(event.target.value as PaymentMethod)
                }
              >
                <option value="pos">کارت‌خوان</option>
                <option value="transfer">انتقال بانکی</option>
                <option value="cash">نقدی</option>
                <option value="check">چک</option>
              </SelectField>

              <TextField
                id="payment-tracking"
                label="شماره پیگیری (مرجع تراکنش)"
                dir="ltr"
                placeholder="POS-994821"
                value={trackingNumber}
                onChange={(event) => setTrackingNumber(event.target.value)}
                className="[&_input]:text-start [&_input]:font-mono"
              />

              <div className="sm:col-span-2">
                <TextAreaField
                  id="payment-description"
                  label="شرح تراکنش"
                  rows={3}
                  placeholder="توضیحات تکمیلی درباره پرداخت یا تسویه…"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </div>
            </div>
          </AdminCard>

          <AdminCard title="اسناد مرتبط">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                id="payment-related-invoice"
                label="فاکتور مربوط"
                value={relatedInvoiceCode}
                onChange={(event) => setRelatedInvoiceCode(event.target.value)}
              >
                <option value="">بدون فاکتور مرتبط</option>
                {relatedOptions.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </SelectField>

              <SelectField
                id="payment-status"
                label="وضعیت سند"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as PaymentStatus)
                }
              >
                <option value="recorded">ثبت شده</option>
                <option value="pending">در انتظار</option>
              </SelectField>

              {method === "check" && (
                <div className="sm:col-span-2">
                  <TextField
                    id="payment-check-number"
                    label="شماره چک"
                    dir="ltr"
                    placeholder={partyChecks[0]?.checkNumber ?? "10045"}
                    value={checkNumber}
                    onChange={(event) => setCheckNumber(event.target.value)}
                    hint={
                      partyChecks.length > 0
                        ? `چک‌های ثبت‌شده برای این طرف حساب: ${partyChecks.map((c) => `#${c.checkNumber.replace(/^#+/, "")}`).join("، ")}`
                        : undefined
                    }
                    className="[&_input]:text-start [&_input]:tabular-nums"
                  />
                </div>
              )}

              {isCustomer && (
                <div className="sm:col-span-2 pt-1">
                  <CheckboxField
                    id="payment-apply-balance"
                    label="مبلغ در حساب طرف حساب ثبت شود"
                    checked={applyToBalance}
                    onChange={setApplyToBalance}
                  />
                  <p className="mt-1.5 text-[11px] leading-5 text-text-muted">
                    با فعال بودن این گزینه، مبلغ دریافتی از مانده بدهی مشتری در
                    داده‌های پنل کسر می‌شود.
                  </p>
                </div>
              )}
            </div>
          </AdminCard>
        </>
      }
      sideContent={
        <>
          <AdminCard
            title="خلاصه تراکنش"
            action={<StatusBadge status={status} size="xs" />}
          >
            <dl className="divide-y divide-border-subtle text-xs sm:text-[13px]">
              <div className="flex items-center justify-between gap-2 py-2.5 first:pt-0">
                <dt className="text-text-muted">نوع تراکنش</dt>
                <dd className="font-bold text-brand-dark">
                  {PAYMENT_DIRECTION_LABELS[direction]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-text-muted">طرف حساب</dt>
                <dd className="font-bold text-brand-dark">
                  {selectedParty?.name ?? "انتخاب نشده"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-text-muted">روش پرداخت</dt>
                <dd className="font-bold text-brand-dark">
                  {PAYMENT_METHOD_LABELS[method]}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-light px-3.5 py-3 mt-2 text-sm font-bold text-brand-dark">
                <dt>مبلغ</dt>
                <dd className="tabular-nums text-brand-primary">
                  {formatToman(numericAmount)}
                </dd>
              </div>
            </dl>
          </AdminCard>

          <AdminCard title="رسید پرداخت">
            <AdminImageUploader
              value={receiptImageUrl}
              onChange={setReceiptImageUrl}
              alt="تصویر رسید پرداخت"
              addLabel="افزودن تصویر رسید"
              changeLabel="تغییر تصویر رسید"
              hint="فایل رسید را بارگذاری کنید"
              allowClear
            />
          </AdminCard>
        </>
      }
    />
  );
}
