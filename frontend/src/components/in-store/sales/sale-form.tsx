"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftIcon,
  PlusIcon,
  PrinterIcon,
  SearchIcon,
} from "@/components/icons";
import {
  AdminCard,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import { AdminModal } from "@/components/admin/ui/modal";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { InStoreFormPage } from "@/components/in-store/ui/in-store-form-page";
import { InStoreLineItemsTable } from "@/components/in-store/ui/line-items-table";
import { Button } from "@/components/ui/button";
import {
  formatAdminNumber,
  formatInvoiceCode,
  formatJalaliDate,
  formatToman,
  nextCheckNumber,
  nextInvoiceCode,
  parseJalaliToIso,
  sumLineItems,
  toEnglishDigits,
  toPersianDigits,
} from "@/lib/in-store/format";
import { SALE_PAYMENT_METHOD_LABELS } from "@/lib/in-store/mock-data";
import {
  useInStoreChecks,
  useInStoreCustomers,
  useInStoreInvoices,
  useInStoreSettings,
} from "@/lib/in-store/stores";
import type {
  CheckBank,
  InStoreCheck,
  InStoreCustomer,
  InStoreInvoice,
  InStoreLineItem,
  InStoreSalePaymentMethod,
} from "@/lib/in-store/types";
import {
  findUnifiedCustomerByMobile,
  upsertUnifiedCustomerByMobile,
} from "@/lib/customers/unified-store";
import { recordBatchStockMovements } from "@/lib/inventory/store";
import { toCanonicalMobile } from "@/lib/mobile";
import { cn } from "@/lib/cn";
import { LOGO_SRC } from "@/config/brand";

function parseDigits(value: string): number {
  const cleaned = toEnglishDigits(value).replace(/[^\d]/g, "");
  return cleaned ? Number.parseInt(cleaned, 10) : 0;
}

function formatPrefixedCode(rawCode: string, prefix: string): string {
  const numeric = rawCode.replace(/^#+/, "").replace(/^[A-Za-z-]+/, "");
  return `${prefix}${numeric || rawCode}`;
}

export interface InStoreSaleFormProps {
  mode: "create" | "edit";
  invoiceCode?: string;
}

/**
 * Shared create/edit in-store sale invoice form.
 * Includes searchable customer combobox, quick-add customer modal, live line-items,
 * conditional check entry (auto-adds pending check on save), and print invoice layout.
 */
export function InStoreSaleForm({ mode, invoiceCode }: InStoreSaleFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { value: invoices } = useInStoreInvoices();
  const { value: customers, save: saveCustomers } = useInStoreCustomers();
  const { value: checks, save: saveChecks } = useInStoreChecks();
  const { value: settings } = useInStoreSettings();

  const preselectedCustomerId = searchParams.get("customer") ?? "";
  const normalizedCode = invoiceCode ? decodeURIComponent(invoiceCode).replace(/^#/, "") : "";
  const existing =
    mode === "edit" && normalizedCode
      ? invoices.find((item) => item.code === normalizedCode) ?? null
      : null;

  if (mode === "edit" && !existing) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="فاکتور مورد نظر پیدا نشد"
          description="شماره فاکتور واردشده در داده‌های موجود نیست."
          action={
            <Button
              href="/in-store/sales"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به فروش حضوری
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <SaleFormInner
      key={existing?.code ?? `new-sale-${preselectedCustomerId}`}
      mode={mode}
      existing={existing}
      preselectedCustomerId={preselectedCustomerId}
      customers={customers}
      invoices={invoices}
      checks={checks}
      settings={settings}
      onAddCustomer={(customer) => saveCustomers([customer, ...customers])}
      onPersistInvoice={(invoice, newCheck) => {
        if (mode === "edit" && existing) {
          return invoice;
        }
        if (newCheck) {
          saveChecks([newCheck, ...checks]);
        }
        return invoice;
      }}
      onDone={() => router.push("/in-store/sales")}
    />
  );
}

/**
 * Clean inner form with direct invoice store write access.
 */
function SaleFormInner({
  mode,
  existing,
  preselectedCustomerId,
  customers,
  invoices,
  checks,
  settings,
  onAddCustomer,
  onPersistInvoice,
  onDone,
}: {
  mode: "create" | "edit";
  existing: InStoreInvoice | null;
  preselectedCustomerId: string;
  customers: InStoreCustomer[];
  invoices: InStoreInvoice[];
  checks: InStoreCheck[];
  settings: ReturnType<typeof useInStoreSettings>["value"];
  onAddCustomer: (customer: InStoreCustomer) => void;
  onPersistInvoice: (invoice: InStoreInvoice, newCheck: InStoreCheck | null) => InStoreInvoice;
  onDone: () => void;
}) {
  const { save: saveInvoices } = useInStoreInvoices();
  const toast = useToast();
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const isEdit = mode === "edit" && Boolean(existing);

  const [customerId, setCustomerId] = useState(
    existing?.customerId ?? preselectedCustomerId,
  );
  const [customerSearch, setCustomerSearch] = useState(() => {
    const initialId = existing?.customerId ?? preselectedCustomerId;
    return (
      customers.find((c) => c.id === initialId)?.fullName ??
      existing?.customerName ??
      ""
    );
  });
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);

  const [invoiceDate, setInvoiceDate] = useState(
    existing ? formatJalaliDate(existing.date) : formatJalaliDate(new Date()),
  );
  const [items, setItems] = useState<InStoreLineItem[]>(existing?.items ?? []);
  const [discountText, setDiscountText] = useState(
    existing ? String(existing.discount) : "0",
  );
  const [paymentMethod, setPaymentMethod] = useState<InStoreSalePaymentMethod>(
    existing?.paymentMethod ?? "pos",
  );
  const [note, setNote] = useState(existing?.note ?? "");

  // Conditional check fields when paymentMethod is "check" or "mixed"
  const [checkNumber, setCheckNumber] = useState(() =>
    nextCheckNumber(checks.map((c) => c.checkNumber)),
  );
  const [checkBank, setCheckBank] = useState<CheckBank>("ملی");
  const [checkDueDate, setCheckDueDate] = useState("۱۴۰۴/۱۰/۱۰");
  const [checkAmountText, setCheckAmountText] = useState("");

  // Quick-add customer modal state
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [qcName, setQcName] = useState("");
  const [qcMobile, setQcMobile] = useState("");
  const [qcAddress, setQcAddress] = useState("");
  const [qcError, setQcError] = useState<string | null>(null);

  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!customerDropdownOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) {
        setCustomerDropdownOpen(false);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [customerDropdownOpen]);

  const selectedCustomer = useMemo(
    () =>
      customers.find((c) => c.id === customerId) ??
      (existing
        ? (customers.find((c) => c.fullName === existing.customerName) ??
          null)
        : null),
    [customers, customerId, existing],
  );

  const matchingCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.mobile.includes(toEnglishDigits(q)),
    );
  }, [customers, customerSearch]);

  const subtotal = sumLineItems(items);
  const discount = Math.min(subtotal, parseDigits(discountText));
  const payable = Math.max(0, subtotal - discount);
  const showCheckFields = paymentMethod === "check" || paymentMethod === "mixed";

  const handleQuickAddCustomer = () => {
    if (!qcName.trim()) {
      setQcError("نام و نام خانوادگی مشتری الزامی است.");
      return;
    }
    const canonical = toCanonicalMobile(qcMobile);
    if (!canonical) {
      setQcError("شماره همراه معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).");
      return;
    }

    const existingUnified = findUnifiedCustomerByMobile(canonical);
    if (existingUnified) {
      const existingInStore = customers.find(
        (c) => toCanonicalMobile(c.mobile) === canonical || c.id === existingUnified.id,
      );
      if (existingInStore) {
        setCustomerId(existingInStore.id);
        setCustomerSearch(existingInStore.fullName);
        setQuickModalOpen(false);
        setQcName("");
        setQcMobile("");
        setQcAddress("");
        setQcError(null);
        toast.info(`مشتری «${existingInStore.fullName}» از قبل ثبت شده بود و انتخاب شد.`);
        return;
      }
      const linkedCustomer: InStoreCustomer = {
        id: existingUnified.id,
        fullName: existingUnified.fullName,
        mobile: canonical,
        landline: existingUnified.landline,
        nationalCode: existingUnified.nationalCode,
        province: existingUnified.province,
        city: existingUnified.city,
        address: existingUnified.address || qcAddress.trim(),
        group: existingUnified.group || "مشتری حضوری",
        balance: existingUnified.balance,
        balanceType: existingUnified.balanceType,
        status: existingUnified.status === "blocked" ? "inactive" : existingUnified.status,
        note: existingUnified.note,
        createdAt: existingUnified.createdAt,
      };
      upsertUnifiedCustomerByMobile({
        fullName: linkedCustomer.fullName,
        mobile: canonical,
        channel: "in_store",
        address: linkedCustomer.address,
      });
      onAddCustomer(linkedCustomer);
      setCustomerId(linkedCustomer.id);
      setCustomerSearch(linkedCustomer.fullName);
      setQuickModalOpen(false);
      setQcName("");
      setQcMobile("");
      setQcAddress("");
      setQcError(null);
      toast.info(`پرونده‌ی یکتای «${linkedCustomer.fullName}» به پنل حضوری متصل و انتخاب شد.`);
      return;
    }

    const newCustomer: InStoreCustomer = {
      id: `ic-${Date.now().toString(36)}`,
      fullName: qcName.trim(),
      mobile: canonical,
      landline: "",
      nationalCode: "",
      address: qcAddress.trim(),
      group: "مشتری حضوری",
      balance: 0,
      balanceType: "settled",
      status: "active",
      note: "",
      createdAt: new Date().toISOString(),
    };
    upsertUnifiedCustomerByMobile({
      fullName: newCustomer.fullName,
      mobile: canonical,
      channel: "in_store",
      address: newCustomer.address,
    });
    onAddCustomer(newCustomer);
    setCustomerId(newCustomer.id);
    setCustomerSearch(newCustomer.fullName);
    setQuickModalOpen(false);
    setQcName("");
    setQcMobile("");
    setQcAddress("");
    setQcError(null);
    setErrorSummary(null);
    toast.success(`مشتری «${newCustomer.fullName}» ثبت و انتخاب شد.`);
  };

  const handleSubmit = async () => {
    if (!selectedCustomer) {
      setErrorSummary("لطفاً مشتری فاکتور را انتخاب یا ثبت کنید.");
      return false;
    }
    if (items.length === 0) {
      setErrorSummary("حداقل یک محصول به اقلام فاکتور اضافه کنید.");
      return false;
    }
    if (showCheckFields && !checkNumber.trim()) {
      setErrorSummary("برای روش پرداخت چکی یا ترکیبی، شماره چک را وارد کنید.");
      return false;
    }

    setErrorSummary(null);
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 300));

    const code = isEdit && existing
      ? existing.code
      : nextInvoiceCode(invoices.map((inv) => inv.code));

    // Validate & record shared inventory deduction atomically (D15).
    const deltaByKey = new Map<string, { productId: string; variantId: string; delta: number }>();
    if (isEdit && existing) {
      for (const oldItem of existing.items) {
        const key = `${oldItem.productId}::${oldItem.variantId ?? ""}`;
        const prev = deltaByKey.get(key) ?? {
          productId: oldItem.productId,
          variantId: oldItem.variantId ?? "",
          delta: 0,
        };
        prev.delta += oldItem.quantity;
        deltaByKey.set(key, prev);
      }
    }
    for (const newItem of items) {
      const key = `${newItem.productId}::${newItem.variantId ?? ""}`;
      const prev = deltaByKey.get(key) ?? {
        productId: newItem.productId,
        variantId: newItem.variantId ?? "",
        delta: 0,
      };
      prev.delta -= newItem.quantity;
      deltaByKey.set(key, prev);
    }

    const stockResult = recordBatchStockMovements(
      Array.from(deltaByKey.values())
        .filter((entry) => entry.delta !== 0)
        .map((entry) => ({
          productId: entry.productId,
          variantId: entry.variantId,
          delta: entry.delta,
          type: entry.delta < 0 ? ("in_store_sale" as const) : ("return_cancel" as const),
          refCode: formatInvoiceCode(code),
          refHref: `/in-store/sales/${code}/edit`,
          note: `فاکتور فروش حضوری ${selectedCustomer.fullName}`,
          actorName: "مدیر ارشد",
        })),
      { allowNegative: false },
    );

    if (!stockResult.ok) {
      setIsSaving(false);
      setErrorSummary(stockResult.error ?? "موجودی انبار کافی نیست.");
      return false;
    }

    const parsedInvoiceDate =
      parseJalaliToIso(invoiceDate) ?? existing?.date ?? new Date().toISOString();

    const invoice: InStoreInvoice = {
      code,
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.fullName,
      date: parsedInvoiceDate,
      items,
      discount,
      total: payable,
      paymentMethod,
      // Editing never flips settlement status implicitly; only a new
      // cheque-based invoice starts pending.
      status: isEdit
        ? (existing?.status ?? "pending")
        : showCheckFields
          ? "pending"
          : "settled",
      backendStatus: existing?.backendStatus,
      paidAmount: existing?.paidAmount,
      note: note.trim(),
    };

    let createdCheck: InStoreCheck | null = null;
    if (!isEdit && showCheckFields) {
      const numericCheckAmount =
        paymentMethod === "mixed" && checkAmountText.trim()
          ? Math.min(payable, parseDigits(checkAmountText))
          : payable;
      const parsedDueIso =
        parseJalaliToIso(checkDueDate) ?? new Date().toISOString();

      createdCheck = {
        id: `chk-${Date.now().toString(36)}`,
        checkNumber: toEnglishDigits(checkNumber).replace(/\D/g, "") || checkNumber,
        ownerId: selectedCustomer.id,
        ownerName: selectedCustomer.fullName,
        mobile: selectedCustomer.mobile,
        bank: checkBank,
        accountNumber: "",
        amount: numericCheckAmount > 0 ? numericCheckAmount : payable,
        dueDate: parsedDueIso,
        type: "receivable",
        description: `ثبت‌شده از فاکتور فروش حضوری ${formatInvoiceCode(code)} (سررسید: ${toPersianDigits(checkDueDate)})`,
        status: "pending",
        reminderEnabled: true,
        relatedInvoiceCode: code,
        imageUrl: "",
      };
    }

    onPersistInvoice(invoice, createdCheck);

    if (isEdit && existing) {
      saveInvoices(invoices.map((inv) => (inv.code === existing.code ? invoice : inv)));
    } else {
      saveInvoices([invoice, ...invoices]);
    }

    setIsSaving(false);
    onDone();
    if (createdCheck) {
      return `فاکتور ${formatInvoiceCode(code)} و چک در انتظار #${toPersianDigits(createdCheck.checkNumber.replace(/^#+/, ""))} ثبت شدند.`;
    }
    return isEdit
      ? `فاکتور ${formatInvoiceCode(code)} با موفقیت ویرایش شد.`
      : `فاکتور جدید ${formatInvoiceCode(code)} با موفقیت ثبت شد.`;
  };

  const displayInvoiceLabel = existing
    ? `#${formatPrefixedCode(existing.code, settings.invoicePrefix)}`
    : `#${settings.invoicePrefix}جدید`;

  return (
    <>
      {/* Print-only invoice layout reading live settings prefix, visibility toggles, paper size & footer */}
      {isEdit && existing && (
        <section
          className={cn(
            "mx-auto hidden w-full rounded-2xl border border-border-subtle bg-white p-6 print:block",
            settings.paperSize === "thermal"
              ? "print:max-w-[80mm] print:p-3 print:text-[11px]"
              : settings.paperSize === "A5"
                ? "print:max-w-[148mm] print:p-4"
                : "print:max-w-full",
          )}
        >
          <div className="flex items-center justify-between border-b border-border-subtle pb-4">
            <div className="flex items-center gap-3">
              {settings.showLogoInInvoice && (
                <Image
                  src={LOGO_SRC}
                  alt={settings.storeName}
                  width={132}
                  height={34}
                  className="h-7 w-auto object-contain"
                />
              )}
              <div>
                <p className="text-base font-bold text-brand-dark">
                  {settings.storeName} — فاکتور {displayInvoiceLabel}
                </p>
                {settings.showAddressInInvoice && (
                  <p className="text-xs text-text-muted">{settings.storeAddress}</p>
                )}
              </div>
            </div>
            <div className="text-end text-xs text-text-muted tabular-nums">
              <p>تاریخ: {invoiceDate}</p>
              {settings.showPhoneInInvoice && (
                <p className="mt-1">تلفن: {settings.storePhone}</p>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap justify-between gap-3 rounded-xl bg-background p-3 text-xs">
            <p>
              <span className="text-text-muted">مشتری: </span>
              <strong className="text-brand-dark">{selectedCustomer?.fullName ?? existing.customerName}</strong>
            </p>
            <p>
              <span className="text-text-muted">موبایل: </span>
              <span dir="ltr" className="tabular-nums">
                {toPersianDigits(selectedCustomer?.mobile ?? "")}
              </span>
            </p>
            <p>
              <span className="text-text-muted">روش پرداخت: </span>
              <strong>{SALE_PAYMENT_METHOD_LABELS[paymentMethod]}</strong>
            </p>
          </div>

          <table className="mt-4 w-full text-start text-xs">
            <thead>
              <tr className="border-y border-border-subtle bg-background text-text-muted">
                <th scope="col" className="px-3 py-2 text-start font-bold">محصول</th>
                <th scope="col" className="px-3 py-2 text-center font-bold">تعداد</th>
                <th scope="col" className="px-3 py-2 text-start font-bold">قیمت واحد</th>
                <th scope="col" className="px-3 py-2 text-end font-bold">جمع</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2 font-bold text-brand-dark">{item.productName}</td>
                  <td className="px-3 py-2 text-center tabular-nums">
                    {formatAdminNumber(item.quantity)} {item.unit}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{formatToman(item.unitPrice)}</td>
                  <td className="px-3 py-2 text-end font-bold tabular-nums">
                    {formatToman(item.quantity * item.unitPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 flex flex-col items-end gap-1.5 border-t border-border-subtle pt-3 text-xs tabular-nums">
            <p>جمع اقلام: {formatToman(subtotal)}</p>
            <p>تخفیف: {formatToman(discount)}</p>
            <p className="text-sm font-bold text-brand-dark">
              مبلغ قابل پرداخت: {formatToman(payable)}
            </p>
          </div>

          <p className="mt-6 border-t border-dashed border-border-subtle pt-3 text-center text-xs text-text-muted">
            {settings.invoiceFooterText}
          </p>
        </section>
      )}

      <div className="print:hidden">
        <InStoreFormPage
          formId="in-store-sale-form"
          title={isEdit && existing ? `ویرایش فاکتور ${formatInvoiceCode(existing.code)}` : "ثبت فروش حضوری"}
          subtitle="انتخاب مشتری، اقلام فاکتور، تخفیف و روش تسویه"
          breadcrumbItems={
            isEdit && existing
              ? [
                  { label: "فروش حضوری", href: "/in-store/sales" },
                  { label: `ویرایش فاکتور ${formatInvoiceCode(existing.code)}` },
                ]
              : [
                  { label: "فروش حضوری", href: "/in-store/sales" },
                  { label: "فاکتور جدید" },
                ]
          }
          saveLabel={isEdit ? "ذخیره تغییرات" : "ثبت فاکتور"}
          cancelHref="/in-store/sales"
          isSaving={isSaving}
          errorSummary={errorSummary}
          onSubmit={handleSubmit}
          mainContent={
            <>
              {isEdit && (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => window.print()}
                    startIcon={<PrinterIcon className="h-4 w-4" />}
                  >
                    چاپ فاکتور
                  </Button>
                </div>
              )}

              <AdminCard title="اطلاعات فاکتور">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Searchable customer combobox */}
                  <div ref={dropdownRef} className="relative flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="sale-customer-search"
                        className="text-xs font-bold text-text-primary"
                      >
                        مشتری
                        <span className="ms-0.5 text-rose-text">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setQcError(null);
                          setQuickModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-primary hover:text-brand-dark cursor-pointer"
                      >
                        <PlusIcon className="h-3 w-3" />
                        افزودن مشتری جدید
                      </button>
                    </div>

                    <div className="flex h-11 items-center gap-2 rounded-2xl border border-border-subtle bg-background/60 px-3.5 focus-within:border-brand-primary focus-within:bg-white">
                      <SearchIcon className="h-4 w-4 shrink-0 text-text-muted" />
                      <input
                        id="sale-customer-search"
                        type="search"
                        autoComplete="off"
                        placeholder="انتخاب یا جستجوی مشتری"
                        value={
                          // Prefill from the live party once it arrives,
                          // without an effect syncing state.
                          customerId &&
                          customerSearch === existing?.customerName
                            ? (customers.find((c) => c.id === customerId)
                                ?.fullName ?? customerSearch)
                            : customerSearch
                        }
                        onFocus={() => setCustomerDropdownOpen(true)}
                        onChange={(event) => {
                          setCustomerSearch(event.target.value);
                          setCustomerId("");
                          setCustomerDropdownOpen(true);
                        }}
                        className="w-full min-w-0 bg-transparent text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
                      />
                    </div>

                    {customerDropdownOpen && (
                      <ul
                        role="listbox"
                        aria-label="فهرست مشتریان حضوری"
                        className="absolute inset-x-0 top-full z-40 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border border-border-subtle bg-surface-card p-1.5 shadow-card-hover"
                      >
                        {matchingCustomers.length === 0 ? (
                          <li className="px-3 py-3 text-center text-xs text-text-muted">
                            مشتری مطابق جستجو پیدا نشد.
                          </li>
                        ) : (
                          matchingCustomers.map((customer) => (
                            <li key={customer.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setCustomerId(customer.id);
                                  setCustomerSearch(customer.fullName);
                                  setCustomerDropdownOpen(false);
                                  if (errorSummary) setErrorSummary(null);
                                }}
                                className={cn(
                                  "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-xs transition-colors cursor-pointer",
                                  customer.id === customerId
                                    ? "bg-brand-light font-bold text-brand-dark"
                                    : "hover:bg-surface-light",
                                )}
                              >
                                <span className="font-bold text-brand-dark">
                                  {customer.fullName}
                                </span>
                                <span dir="ltr" className="tabular-nums text-[11px] text-text-muted">
                                  {toPersianDigits(customer.mobile)}
                                </span>
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>

                  <TextField
                    id="sale-date"
                    label="تاریخ فاکتور"
                    required
                    placeholder="۱۴۰۴/۰۹/۲۵"
                    value={invoiceDate}
                    onChange={(event) => setInvoiceDate(event.target.value)}
                    className="[&_input]:tabular-nums"
                  />
                </div>
              </AdminCard>

              <InStoreLineItemsTable
                items={items}
                onChange={(nextItems) => {
                  setItems(nextItems);
                  if (errorSummary) setErrorSummary(null);
                }}
                validateStock
              />

              <AdminCard title="توضیحات">
                <TextAreaField
                  id="sale-note"
                  label="یادداشت داخلی"
                  rows={3}
                  placeholder="توضیحات تکمیلی درباره تحویل یا تسویه…"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </AdminCard>
            </>
          }
          sideContent={
            <>
              <AdminCard
                title="خلاصه فاکتور"
                action={
                  <StatusBadge
                    status={
                      isEdit && existing
                        ? existing.status
                        : showCheckFields
                          ? "pending"
                          : "settled"
                    }
                    size="xs"
                  />
                }
              >
                <div className="flex flex-col gap-3.5 text-xs sm:text-[13px]">
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">جمع اقلام</span>
                    <span className="font-bold tabular-nums text-brand-dark">
                      {formatToman(subtotal)}
                    </span>
                  </div>

                  <TextField
                    id="sale-discount"
                    label="تخفیف (تومان)"
                    dir="ltr"
                    inputMode="numeric"
                    value={discountText}
                    onChange={(event) => setDiscountText(event.target.value)}
                    className="[&_input]:text-start [&_input]:tabular-nums"
                  />

                  <div className="flex items-center justify-between rounded-2xl bg-surface-light px-3.5 py-3 text-sm font-bold text-brand-dark">
                    <span>مبلغ قابل پرداخت</span>
                    <span className="tabular-nums text-brand-primary">
                      {formatToman(payable)}
                    </span>
                  </div>

                  <SelectField
                    id="sale-payment-method"
                    label="روش پرداخت"
                    value={paymentMethod}
                    onChange={(event) =>
                      setPaymentMethod(event.target.value as InStoreSalePaymentMethod)
                    }
                  >
                    <option value="pos">کارت‌خوان</option>
                    <option value="cash">نقدی</option>
                    <option value="check">چک</option>
                    <option value="mixed">ترکیبی</option>
                  </SelectField>

                  {showCheckFields && (
                    <div className="flex flex-col gap-3 rounded-2xl border border-warning-text/15 bg-warning-soft/60 p-3.5">
                      <p className="text-xs font-bold text-warning-text">
                        مشخصات چک (ثبت خودکار در مدیریت چک‌ها)
                      </p>
                      <TextField
                        id="sale-check-number"
                        label="شماره چک"
                        dir="ltr"
                        value={checkNumber}
                        onChange={(event) => setCheckNumber(event.target.value)}
                        className="[&_input]:bg-white [&_input]:text-start [&_input]:tabular-nums"
                      />
                      <SelectField
                        id="sale-check-bank"
                        label="بانک"
                        value={checkBank}
                        onChange={(event) => setCheckBank(event.target.value as CheckBank)}
                      >
                        <option value="ملی">ملی</option>
                        <option value="ملت">ملت</option>
                        <option value="صادرات">صادرات</option>
                      </SelectField>
                      {paymentMethod === "mixed" && (
                        <TextField
                          id="sale-check-amount"
                          label="مبلغ چک (تومان)"
                          dir="ltr"
                          inputMode="numeric"
                          placeholder={String(payable)}
                          value={checkAmountText}
                          onChange={(event) => setCheckAmountText(event.target.value)}
                          className="[&_input]:bg-white [&_input]:text-start [&_input]:tabular-nums"
                        />
                      )}
                      <TextField
                        id="sale-check-due"
                        label="تاریخ سررسید"
                        placeholder="۱۴۰۴/۱۰/۱۰"
                        value={checkDueDate}
                        onChange={(event) => setCheckDueDate(event.target.value)}
                        className="[&_input]:bg-white [&_input]:tabular-nums"
                      />
                    </div>
                  )}
                </div>
              </AdminCard>

              <AdminCard title="راهنمای ثبت فروش" bodyClassName="p-0 sm:p-0 overflow-hidden">
                <div className="relative aspect-[16/9] w-full">
                  <Image
                    src="/77.jpeg"
                    alt="شالیزار سرسبز برنج الماس اخوان"
                    fill
                    sizes="320px"
                    className="object-cover"
                  />
                </div>
                <p className="p-4 text-xs leading-6 text-text-muted">
                  مشتری و اقلام را انتخاب کنید، سپس روش تسویه را مشخص کنید.
                </p>
              </AdminCard>
            </>
          }
        />
      </div>

      {/* Quick-add customer modal */}
      <AdminModal
        open={quickModalOpen}
        onClose={() => setQuickModalOpen(false)}
        title="افزودن سریع مشتری جدید"
        description="پس از ثبت، مشتری جدید به‌صورت خودکار برای این فاکتور انتخاب می‌شود."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQuickModalOpen(false)}
            >
              انصراف
            </Button>
            <Button type="button" size="sm" onClick={handleQuickAddCustomer}>
              ثبت و انتخاب
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <TextField
            id="quick-cust-name"
            label="نام و نام خانوادگی"
            required
            placeholder="مثال: علی محمدی"
            value={qcName}
            onChange={(event) => {
              setQcName(event.target.value);
              setQcError(null);
            }}
          />
          <TextField
            id="quick-cust-mobile"
            label="شماره همراه"
            required
            dir="ltr"
            placeholder="09121234567"
            value={qcMobile}
            onChange={(event) => {
              setQcMobile(event.target.value);
              setQcError(null);
            }}
            className="[&_input]:text-start [&_input]:tabular-nums"
          />
          <TextAreaField
            id="quick-cust-address"
            label="نشانی"
            rows={2}
            placeholder="نشانی مشتری (اختیاری)…"
            value={qcAddress}
            onChange={(event) => setQcAddress(event.target.value)}
          />
          {qcError && (
            <p role="alert" className="text-xs font-bold text-rose-text">
              {qcError}
            </p>
          )}
        </div>
      </AdminModal>
    </>
  );
}
