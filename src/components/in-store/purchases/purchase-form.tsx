"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeftIcon, InfoIcon, PlusIcon } from "@/components/icons";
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
import { recordBatchStockMovements } from "@/lib/inventory/store";
import {
  formatAdminNumber,
  formatInvoiceCode,
  formatJalaliDate,
  formatToman,
  nextPurchaseCode,
  parseJalaliToIso,
  sumLineItems,
  toEnglishDigits,
} from "@/lib/in-store/format";
import {
  useInStorePurchases,
  useInStoreSuppliers,
} from "@/lib/in-store/stores";
import type {
  InStoreLineItem,
  PurchaseDeliveryStatus,
  PurchaseSettlementMethod,
  Supplier,
  WholesalePurchase,
} from "@/lib/in-store/types";

function parseDigits(value: string): number {
  const cleaned = toEnglishDigits(value).replace(/[^\d]/g, "");
  return cleaned ? Number.parseInt(cleaned, 10) : 0;
}

export interface InStorePurchaseFormProps {
  mode: "create" | "edit";
  purchaseCode?: string;
}

/**
 * Shared create/edit wholesale purchase form.
 * Includes quick-add supplier modal, live line-items & shipping calculation,
 * and optional inventory sync into the shared product catalog on create.
 */
export function InStorePurchaseForm({
  mode,
  purchaseCode,
}: InStorePurchaseFormProps) {
  const router = useRouter();
  const { value: purchases, save: savePurchases } = useInStorePurchases();
  const { value: suppliers, save: saveSuppliers } = useInStoreSuppliers();

  const normalizedCode = purchaseCode
    ? decodeURIComponent(purchaseCode).replace(/^#/, "")
    : "";
  const existing =
    mode === "edit" && normalizedCode
      ? purchases.find((item) => item.code === normalizedCode) ?? null
      : null;

  if (mode === "edit" && !existing) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="سند خرید مورد نظر پیدا نشد"
          description="شماره سند خرید واردشده در داده‌های موجود نیست."
          action={
            <Button
              href="/in-store/purchases"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به خرید عمده
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <PurchaseFormInner
      key={existing?.code ?? "new-purchase"}
      mode={mode}
      existing={existing}
      purchases={purchases}
      suppliers={suppliers}
      onAddSupplier={(supplier) => saveSuppliers([supplier, ...suppliers])}
      onSavePurchases={savePurchases}
      onDone={() => router.push("/in-store/purchases")}
    />
  );
}

function PurchaseFormInner({
  mode,
  existing,
  purchases,
  suppliers,
  onAddSupplier,
  onSavePurchases,
  onDone,
}: {
  mode: "create" | "edit";
  existing: WholesalePurchase | null;
  purchases: WholesalePurchase[];
  suppliers: Supplier[];
  onAddSupplier: (supplier: Supplier) => void;
  onSavePurchases: (next: WholesalePurchase[]) => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const isEdit = mode === "edit" && Boolean(existing);

  const [supplierId, setSupplierId] = useState(
    existing?.supplierId ?? suppliers[0]?.id ?? "",
  );
  const [purchaseDate, setPurchaseDate] = useState(
    existing ? formatJalaliDate(existing.date) : formatJalaliDate(new Date()),
  );
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState(
    existing?.supplierInvoiceNumber ?? "",
  );
  const [deliveryStatus, setDeliveryStatus] = useState<PurchaseDeliveryStatus>(
    existing?.deliveryStatus ?? "received",
  );
  const [items, setItems] = useState<InStoreLineItem[]>(existing?.items ?? []);
  const [shippingCostText, setShippingCostText] = useState(
    existing ? String(existing.shippingCost) : "0",
  );
  const [settlementMethod, setSettlementMethod] =
    useState<PurchaseSettlementMethod>(existing?.settlementMethod ?? "transfer");
  const [paymentStatus, setPaymentStatus] = useState<
    "settled" | "pending" | "cancelled"
  >(existing?.status ?? "pending");
  const [note, setNote] = useState(existing?.note ?? "");

  // Quick-add supplier modal state
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supName, setSupName] = useState("");
  const [supPhone, setSupPhone] = useState("");
  const [supAddress, setSupAddress] = useState("");
  const [supError, setSupError] = useState<string | null>(null);

  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === supplierId) ?? null,
    [suppliers, supplierId],
  );

  const itemsSubtotal = sumLineItems(items);
  const shippingCost = parseDigits(shippingCostText);
  const totalBags = items.reduce((sum, item) => sum + item.quantity, 0);
  const grandTotal = itemsSubtotal + shippingCost;

  const handleQuickAddSupplier = () => {
    if (!supName.trim()) {
      setSupError("نام تأمین‌کننده الزامی است.");
      return;
    }
    if (!supPhone.trim()) {
      setSupError("شماره تماس تأمین‌کننده الزامی است.");
      return;
    }

    const newSupplier: Supplier = {
      id: `sup-${Date.now().toString(36)}`,
      name: supName.trim(),
      contactName: supName.trim(),
      mobile: toEnglishDigits(supPhone).replace(/[^\d+]/g, "") || supPhone.trim(),
      city: supAddress.trim() || "ثبت نشده",
      address: supAddress.trim(),
      status: "active",
    };

    onAddSupplier(newSupplier);
    setSupplierId(newSupplier.id);
    setSupplierModalOpen(false);
    setSupName("");
    setSupPhone("");
    setSupAddress("");
    setSupError(null);
    setErrorSummary(null);
    toast.success(`تأمین‌کننده «${newSupplier.name}» ثبت و انتخاب شد.`);
  };

  const handleSubmit = async () => {
    if (!selectedSupplier) {
      setErrorSummary("لطفاً تأمین‌کننده را انتخاب یا ثبت کنید.");
      return false;
    }
    if (items.length === 0) {
      setErrorSummary("حداقل یک محصول به اقلام خرید اضافه کنید.");
      return false;
    }

    const parsedDate = parseJalaliToIso(purchaseDate);
    if (!parsedDate) {
      setErrorSummary("فرمت تاریخ خرید نامعتبر است (مثال: ۱۴۰۴/۰۹/۲۵).");
      return false;
    }

    setErrorSummary(null);
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 300));

    const code =
      isEdit && existing
        ? existing.code
        : nextPurchaseCode(purchases.map((p) => p.code));

    // A06: Stock increases strictly when deliveryStatus becomes "received" (once).
    const becameReceived =
      deliveryStatus === "received" &&
      !(isEdit && existing?.stockUpdated);

    const record: WholesalePurchase = {
      code,
      supplierId: selectedSupplier.id,
      supplierName: selectedSupplier.name,
      date: parsedDate,
      bagCount: totalBags,
      total: grandTotal,
      supplierInvoiceNumber: supplierInvoiceNumber.trim(),
      deliveryStatus,
      shippingCost,
      settlementMethod,
      status: paymentStatus,
      note: note.trim(),
      items,
      stockUpdated: becameReceived ? true : Boolean(existing?.stockUpdated),
    };

    if (becameReceived) {
      recordBatchStockMovements(
        items.map((item) => ({
          productId: item.productId,
          variantId: item.variantId ?? "",
          delta: item.quantity,
          type: "wholesale_purchase" as const,
          refCode: formatInvoiceCode(code),
          refHref: `/in-store/purchases/${code}/edit`,
          note: `دریافت کالا از ${selectedSupplier.name}`,
          actorName: "مدیر ارشد",
        })),
        { allowNegative: true },
      );
    }

    if (isEdit && existing) {
      onSavePurchases(
        purchases.map((item) => (item.code === existing.code ? record : item)),
      );
    } else {
      onSavePurchases([record, ...purchases]);
    }

    setIsSaving(false);
    onDone();
    if (becameReceived) {
      return `سند خرید ${formatInvoiceCode(code)} با وضعیت «دریافت شده» ثبت و موجودی انبار افزایش یافت.`;
    }
    return isEdit
      ? `سند خرید ${formatInvoiceCode(code)} با موفقیت ویرایش شد.`
      : `سند خرید ${formatInvoiceCode(code)} با موفقیت ثبت شد.`;
  };

  return (
    <>
      <InStoreFormPage
        formId="in-store-purchase-form"
        title={
          isEdit && existing
            ? `ویرایش خرید ${formatInvoiceCode(existing.code)}`
            : "ثبت خرید عمده"
        }
        subtitle="ثبت مشخصات تأمین‌کننده، اقلام خریداری‌شده، هزینه حمل و وضعیت ورود کالا"
        breadcrumbItems={
          isEdit && existing
            ? [
                { label: "خرید عمده", href: "/in-store/purchases" },
                { label: `ویرایش ${formatInvoiceCode(existing.code)}` },
              ]
            : [
                { label: "خرید عمده", href: "/in-store/purchases" },
                { label: "ثبت سند خرید" },
              ]
        }
        saveLabel="ذخیره خرید"
        cancelHref="/in-store/purchases"
        isSaving={isSaving}
        errorSummary={errorSummary}
        onSubmit={handleSubmit}
        mainContent={
          <>
            <AdminCard title="اطلاعات خرید">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="purchase-supplier"
                      className="text-xs font-bold text-text-primary"
                    >
                      تأمین‌کننده
                      <span className="ms-0.5 text-rose-text">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setSupError(null);
                        setSupplierModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-primary hover:text-brand-dark cursor-pointer"
                    >
                      <PlusIcon className="h-3 w-3" />
                      افزودن تأمین‌کننده
                    </button>
                  </div>
                  <select
                    id="purchase-supplier"
                    value={supplierId}
                    onChange={(event) => {
                      setSupplierId(event.target.value);
                      if (errorSummary) setErrorSummary(null);
                    }}
                    className="h-11 w-full cursor-pointer rounded-2xl border border-border-subtle bg-background/60 px-3.5 text-xs sm:text-sm font-bold text-text-primary transition-colors focus:border-brand-primary focus:bg-white focus:outline-none"
                  >
                    <option value="">انتخاب تأمین‌کننده...</option>
                    {suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))}
                  </select>
                </div>

                <TextField
                  id="purchase-date"
                  label="تاریخ خرید"
                  required
                  placeholder="۱۴۰۴/۰۹/۲۵"
                  value={purchaseDate}
                  onChange={(event) => setPurchaseDate(event.target.value)}
                  className="[&_input]:tabular-nums"
                />

                <TextField
                  id="purchase-supplier-invoice"
                  label="شماره فاکتور تأمین‌کننده"
                  dir="ltr"
                  placeholder="SH-8841"
                  value={supplierInvoiceNumber}
                  onChange={(event) =>
                    setSupplierInvoiceNumber(event.target.value)
                  }
                  className="[&_input]:text-start [&_input]:font-mono"
                />

                <SelectField
                  id="purchase-delivery-status"
                  label="وضعیت دریافت کالا"
                  value={deliveryStatus}
                  onChange={(event) =>
                    setDeliveryStatus(
                      event.target.value as PurchaseDeliveryStatus,
                    )
                  }
                >
                  <option value="received">دریافت شده</option>
                  <option value="ready">آماده بارگیری</option>
                  <option value="pending">در انتظار</option>
                </SelectField>
              </div>
            </AdminCard>

            <InStoreLineItemsTable
              title="اقلام خرید"
              subtitle="محصولات خریداری‌شده، تعداد کیسه و بهای واحد را وارد کنید."
              unitPriceLabel="بهای واحد"
              addConfirmLabel="افزودن به سند خرید"
              items={items}
              onChange={(nextItems) => {
                setItems(nextItems);
                if (errorSummary) setErrorSummary(null);
              }}
              footerContent={
                <TextAreaField
                  id="purchase-note"
                  label="یادداشت خرید"
                  rows={3}
                  placeholder="جزئیات حمل، بارنامه یا توافق تسویه با تأمین‌کننده…"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              }
            />
          </>
        }
        sideContent={
          <>
            <AdminCard
              title="خلاصه خرید"
              action={<StatusBadge status={paymentStatus} size="xs" />}
            >
              <div className="flex flex-col gap-3.5 text-xs sm:text-[13px]">
                <div className="flex items-center justify-between">
                  <span className="text-text-muted">تعداد کل کیسه</span>
                  <span className="font-bold tabular-nums text-brand-dark">
                    {formatAdminNumber(totalBags)} کیسه
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-text-muted">جمع اقلام</span>
                  <span className="font-bold tabular-nums text-brand-dark">
                    {formatToman(itemsSubtotal)}
                  </span>
                </div>

                <TextField
                  id="purchase-shipping"
                  label="هزینه حمل (تومان)"
                  dir="ltr"
                  inputMode="numeric"
                  value={shippingCostText}
                  onChange={(event) => setShippingCostText(event.target.value)}
                  className="[&_input]:text-start [&_input]:tabular-nums"
                />

                <div className="flex items-center justify-between rounded-2xl bg-surface-light px-3.5 py-3 text-sm font-bold text-brand-dark">
                  <span>مبلغ کل</span>
                  <span className="tabular-nums text-brand-primary">
                    {formatToman(grandTotal)}
                  </span>
                </div>

                <SelectField
                  id="purchase-settlement-method"
                  label="روش تسویه"
                  value={settlementMethod}
                  onChange={(event) => {
                    const method = event.target.value as PurchaseSettlementMethod;
                    setSettlementMethod(method);
                    if (!isEdit) {
                      setPaymentStatus(
                        method === "check" || method === "mixed"
                          ? "pending"
                          : "settled",
                      );
                    }
                  }}
                >
                  <option value="transfer">انتقال بانکی</option>
                  <option value="check">چک</option>
                  <option value="cash">نقدی</option>
                  <option value="mixed">ترکیبی</option>
                </SelectField>

                <SelectField
                  id="purchase-payment-status"
                  label="وضعیت پرداخت"
                  value={paymentStatus}
                  onChange={(event) =>
                    setPaymentStatus(
                      event.target.value as "settled" | "pending",
                    )
                  }
                >
                  <option value="pending">در انتظار</option>
                  <option value="settled">تسویه شده</option>
                </SelectField>
              </div>
            </AdminCard>

            <AdminCard title="ورود به انبار">
              <div className="flex items-start gap-2.5 rounded-2xl bg-surface-light/80 p-3.5 text-xs leading-6 text-text-muted">
                <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                <p>
                  {isEdit && existing?.stockUpdated
                    ? "موجودی این سند خرید پس از دریافت کالا در کاردکس انبار ثبت شده است."
                    : "با تنظیم «وضعیت دریافت کالا» روی «دریافت شده»، موجودی واریانت‌ها به‌صورت خودکار در انبار مشترک افزایش می‌یابد و در کاردکس ثبت می‌شود."}
                </p>
              </div>
            </AdminCard>
          </>
        }
      />

      {/* Quick-add supplier modal */}
      <AdminModal
        open={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        title="افزودن سریع تأمین‌کننده"
        description="پس از ثبت، تأمین‌کننده جدید برای این سند خرید انتخاب می‌شود."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSupplierModalOpen(false)}
            >
              انصراف
            </Button>
            <Button type="button" size="sm" onClick={handleQuickAddSupplier}>
              ثبت و انتخاب
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <TextField
            id="quick-sup-name"
            label="نام تأمین‌کننده"
            required
            placeholder="مثال: شالیکوبی شمال"
            value={supName}
            onChange={(event) => {
              setSupName(event.target.value);
              setSupError(null);
            }}
          />
          <TextField
            id="quick-sup-phone"
            label="تلفن تماس"
            required
            dir="ltr"
            placeholder="09111112233"
            value={supPhone}
            onChange={(event) => {
              setSupPhone(event.target.value);
              setSupError(null);
            }}
            className="[&_input]:text-start [&_input]:tabular-nums"
          />
          <TextAreaField
            id="quick-sup-address"
            label="نشانی"
            rows={2}
            placeholder="شهر و نشانی انبار یا شالیکوبی (اختیاری)…"
            value={supAddress}
            onChange={(event) => setSupAddress(event.target.value)}
          />
          {supError && (
            <p role="alert" className="text-xs font-bold text-rose-text">
              {supError}
            </p>
          )}
        </div>
      </AdminModal>
    </>
  );
}
