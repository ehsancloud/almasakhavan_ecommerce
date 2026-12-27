"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeftIcon,
  CheckIcon,
  CreditCardIcon,
  EditIcon,
  LockIcon,
  MapPinIcon,
  PhoneIcon,
  PlusIcon,
  PrinterIcon,
  SaveIcon,
  TrashIcon,
  TruckIcon,
  UserIcon,
} from "@/components/icons";
import { Can } from "@/components/admin/can";
import {
  AdminCard,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import { AdminModal } from "@/components/admin/ui/modal";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/lib/admin/auth";
import type {
  AdminOrder,
  AdminOrderItem,
  AdminOrderStatus,
} from "@/lib/admin/crm-types";
import {
  formatAdminNumber,
  formatJalaliDate,
  formatJalaliDateTime,
  formatToman,
  toEnglishDigits,
  toPersianDigits,
} from "@/lib/admin/format";
import {
  buildOrderTimelineSteps,
  formatOrderNumber,
  ORDER_STATUS_OPTIONS,
  updateAdminOrderFull,
  updateAdminOrderStatus,
  useAdminOrders,
} from "@/lib/admin/orders-store";
import { getActiveVariants, useAdminProducts } from "@/lib/admin/products-store";
import { recordBatchStockMovements } from "@/lib/inventory/store";
import { toCanonicalMobile } from "@/lib/mobile";
import { resolveStatus } from "@/lib/admin/status";
import { useShippingMethods } from "@/lib/shipping/store";
import { cn } from "@/lib/cn";
import { LOGO_SRC } from "@/config/brand";

function parseIntDigits(value: string): number {
  const cleaned = toEnglishDigits(value).replace(/[^\d]/g, "");
  return cleaned ? Number.parseInt(cleaned, 10) : 0;
}

export interface AdminOrderDetailViewProps {
  orderCode: string;
}

/**
 * Order detail view with full `super_admin` edit mode (`orders.edit` — D11),
 * live recalculation, diff confirmation modal, atomic inventory delta sync,
 * immutable edit history, and read-only view for `support`.
 */
export function AdminOrderDetailView({ orderCode }: AdminOrderDetailViewProps) {
  const { orders, ready } = useAdminOrders();
  const normalizedCode = decodeURIComponent(orderCode).replace(/^#+/, "");
  const order =
    orders.find((item) => item.code.replace(/^#+/, "") === normalizedCode) ??
    null;

  if (ready && !order) {
    return (
      <div className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card">
        <AdminEmptyState
          title="سفارش مورد نظر پیدا نشد"
          description="شماره سفارش واردشده معتبر نیست یا در فهرست موجود نمی‌باشد."
          action={
            <Button
              href="/admin/orders"
              size="sm"
              endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
            >
              بازگشت به سفارشات
            </Button>
          }
        />
      </div>
    );
  }

  if (!order) return null;

  return (
    <OrderDetailInner
      key={`${order.code}-${order.status}-${order.editHistory?.length ?? 0}`}
      order={order}
    />
  );
}

function OrderDetailInner({ order }: { order: AdminOrder }) {
  const toast = useToast();
  const { user } = useAdminAuth();
  const { products } = useAdminProducts();
  const { methods: shippingMethods } = useShippingMethods();

  const [selectedStatus, setSelectedStatus] = useState<AdminOrderStatus>(order.status);
  const [isSaving, setIsSaving] = useState(false);

  // Full edit mode state (`orders.edit` — D11)
  const [editMode, setEditMode] = useState(false);
  const [draftStatus, setDraftStatus] = useState<AdminOrderStatus>(order.status);
  const [draftCustomerName, setDraftCustomerName] = useState(order.customerName);
  const [draftCustomerMobile, setDraftCustomerMobile] = useState(order.customerMobile);
  const [draftAddress, setDraftAddress] = useState(order.shippingAddress);
  const [draftShippingMethod, setDraftShippingMethod] = useState(order.shippingMethod);
  const [draftShippingCost, setDraftShippingCost] = useState(String(order.shippingCost));
  const [draftPaymentMethod, setDraftPaymentMethod] = useState(order.paymentMethod);
  const [draftDiscount, setDraftDiscount] = useState(String(order.discount ?? 0));
  const [draftNote, setDraftNote] = useState(order.internalNote ?? "");
  const [draftItems, setDraftItems] = useState<AdminOrderItem[]>(() =>
    order.items.map((item) => ({ ...item })),
  );
  const [addProdId, setAddProdId] = useState(products[0]?.id ?? "");
  const [addVarId, setAddVarId] = useState(() =>
    products[0] ? getActiveVariants(products[0])[0]?.id ?? "" : "",
  );
  const [diffOpen, setDiffOpen] = useState(false);

  const timeline = buildOrderTimelineSteps(order);
  const formattedCode = formatOrderNumber(order.code);
  const orderDate = formatJalaliDate(order.createdAt);

  const draftSubtotal = useMemo(
    () => draftItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    [draftItems],
  );
  const numericDiscount = Math.min(draftSubtotal, parseIntDigits(draftDiscount));
  const numericShipping = parseIntDigits(draftShippingCost);
  const draftTotal = Math.max(0, draftSubtotal - numericDiscount + numericShipping);

  const diffLines = useMemo(() => {
    const lines: string[] = [];
    if (draftStatus !== order.status) {
      lines.push(
        `وضعیت سفارش: ${resolveStatus(order.status).label} ← ${resolveStatus(draftStatus).label}`,
      );
    }
    if (draftCustomerName.trim() !== order.customerName) {
      lines.push(`نام مشتری: «${order.customerName}» ← «${draftCustomerName.trim()}»`);
    }
    if (draftCustomerMobile.trim() !== order.customerMobile) {
      lines.push(`موبایل: ${order.customerMobile} ← ${draftCustomerMobile.trim()}`);
    }
    if (draftAddress.trim() !== order.shippingAddress) {
      lines.push("نشانی ارسال تغییر کرده است.");
    }
    if (draftShippingMethod !== order.shippingMethod || numericShipping !== order.shippingCost) {
      lines.push(
        `روش/هزینه ارسال: ${order.shippingMethod} (${formatToman(order.shippingCost)}) ← ${draftShippingMethod} (${formatToman(numericShipping)})`,
      );
    }
    if (numericDiscount !== (order.discount ?? 0)) {
      lines.push(`تخفیف: ${formatToman(order.discount ?? 0)} ← ${formatToman(numericDiscount)}`);
    }
    if (draftPaymentMethod !== order.paymentMethod) {
      lines.push(`روش پرداخت: ${order.paymentMethod} ← ${draftPaymentMethod}`);
    }
    if (draftItems.length !== order.items.length || draftSubtotal !== order.subtotal) {
      lines.push(`اقلام سفارش: جمع اقلام ${formatToman(order.subtotal)} ← ${formatToman(draftSubtotal)}`);
    }
    if (draftTotal !== order.total) {
      lines.push(`مبلغ کل: ${formatToman(order.total)} ← ${formatToman(draftTotal)}`);
    }
    if (draftNote.trim() !== (order.internalNote ?? "")) {
      lines.push("یادداشت داخلی به‌روزرسانی شد.");
    }
    return lines;
  }, [
    draftStatus,
    draftCustomerName,
    draftCustomerMobile,
    draftAddress,
    draftShippingMethod,
    numericShipping,
    numericDiscount,
    draftPaymentMethod,
    draftItems.length,
    draftSubtotal,
    draftTotal,
    draftNote,
    order,
  ]);

  const handleStatusSave = async () => {
    if (selectedStatus === order.status) {
      toast.info("وضعیت سفارش تغییری نکرده است.");
      return;
    }

    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    updateAdminOrderStatus(order.code, selectedStatus);
    setIsSaving(false);
    toast.success(`وضعیت سفارش ${formattedCode} با موفقیت به‌روزرسانی شد.`);
  };

  const handleAddItem = () => {
    const prod = products.find((p) => p.id === addProdId);
    if (!prod) return;
    const vars = getActiveVariants(prod);
    const chosen = vars.find((v) => v.id === addVarId) ?? vars[0];
    if (!chosen) return;
    setDraftItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        variantId: chosen.id,
        sku: chosen.sku,
        title: prod.name,
        weight: chosen.weightLabel,
        quantity: 1,
        unitPrice: chosen.price,
        image: prod.image,
      },
    ]);
  };

  const handleConfirmFullEdit = () => {
    if (draftItems.length === 0) {
      toast.error("سفارش باید حداقل یک قلم کالا داشته باشد.");
      return;
    }
    const cleanMobile =
      toCanonicalMobile(draftCustomerMobile) ?? draftCustomerMobile.trim();

    // Compute net inventory delta between original items and edited items (D15).
    const deltaMap = new Map<string, { productId: string; variantId: string; delta: number }>();
    for (const oldItem of order.items) {
      const key = `${oldItem.productId}::${oldItem.variantId ?? oldItem.weight}`;
      const cur = deltaMap.get(key) ?? {
        productId: oldItem.productId,
        variantId: oldItem.variantId ?? "",
        delta: 0,
      };
      cur.delta += oldItem.quantity;
      deltaMap.set(key, cur);
    }
    for (const newItem of draftItems) {
      const key = `${newItem.productId}::${newItem.variantId ?? newItem.weight}`;
      const cur = deltaMap.get(key) ?? {
        productId: newItem.productId,
        variantId: newItem.variantId ?? "",
        delta: 0,
      };
      cur.delta -= newItem.quantity;
      deltaMap.set(key, cur);
    }

    const stockRes = recordBatchStockMovements(
      Array.from(deltaMap.values())
        .filter((e) => e.delta !== 0)
        .map((e) => ({
          productId: e.productId,
          variantId: e.variantId,
          delta: e.delta,
          type: e.delta < 0 ? ("online_sale" as const) : ("return_cancel" as const),
          refCode: formattedCode,
          refHref: `/admin/orders/${order.code.replace(/^#+/, "")}`,
          reason: "ویرایش سفارش توسط ادمین",
          actorName: user?.displayName ?? "مدیر ارشد",
        })),
      { allowNegative: false },
    );

    if (!stockRes.ok) {
      toast.error(stockRes.error ?? "موجودی انبار برای این تغییر کافی نیست.");
      return;
    }

    updateAdminOrderFull(
      order.code,
      {
        status: draftStatus,
        customerName: draftCustomerName,
        customerMobile: cleanMobile,
        shippingAddress: draftAddress,
        shippingMethod: draftShippingMethod,
        shippingCost: numericShipping,
        paymentMethod: draftPaymentMethod,
        discount: numericDiscount,
        internalNote: draftNote,
        items: draftItems,
      },
      user?.displayName ?? "مدیر ارشد",
      diffLines.join(" | ") || "ویرایش جزئیات سفارش",
    );

    setDiffOpen(false);
    setEditMode(false);
    toast.success(`سفارش ${formattedCode} با موفقیت ویرایش و در تاریخچه ثبت شد.`);
  };

  const selectedAddProd = products.find((p) => p.id === addProdId);
  const selectedAddVars = selectedAddProd ? getActiveVariants(selectedAddProd) : [];

  return (
    <div className="flex flex-col gap-5 sm:gap-6 print:gap-4">
      <div className="hidden items-center justify-between border-b border-border-subtle pb-4 print:flex">
        <div className="flex items-center gap-3">
          <Image
            src={LOGO_SRC}
            alt="الماس اخوان"
            width={130}
            height={32}
            className="h-7 w-auto object-contain"
          />
          <div>
            <p className="text-sm font-bold text-brand-dark">فاکتور سفارش {formattedCode}</p>
            <p className="text-[11px] text-text-muted">فروشگاه تخصصی برنج ایرانی الماس اخوان</p>
          </div>
        </div>
        <div className="text-end text-xs text-text-muted">
          <p>تاریخ ثبت: {orderDate}</p>
          <StatusBadge status={order.status} size="xs" />
        </div>
      </div>

      <AdminPageHeader
        title={`سفارش ${formattedCode}`}
        subtitle={`ثبت‌شده در تاریخ ${orderDate} · ${order.customerName}`}
        badge={<StatusBadge status={order.status} />}
        breadcrumbItems={[
          { label: "داشبورد", href: "/admin" },
          { label: "سفارشات", href: "/admin/orders" },
          { label: "جزئیات سفارش" },
          { label: orderDate },
        ]}
        className="print:hidden"
        secondaryAction={
          <div className="flex items-center gap-2">
            <Can permission="orders.edit">
              <Button
                type="button"
                variant={editMode ? "surface" : "outline"}
                size="md"
                onClick={() => setEditMode((prev) => !prev)}
                startIcon={<EditIcon className="h-4 w-4" />}
              >
                {editMode ? "لغو ویرایش" : "ویرایش سفارش"}
              </Button>
            </Can>
            <Button
              href="/admin/orders"
              variant="outline"
              size="md"
              endIcon={<ArrowLeftIcon className="h-4 w-4" />}
            >
              بازگشت
            </Button>
          </div>
        }
        action={
          editMode ? (
            <Button
              type="button"
              size="md"
              onClick={() => setDiffOpen(true)}
              startIcon={<SaveIcon className="h-4 w-4" />}
            >
              ثبت تغییرات
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              onClick={() => window.print()}
              startIcon={<PrinterIcon className="h-4 w-4" />}
            >
              چاپ سفارش
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 print:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-8">
          {/* Items Card */}
          <AdminCard title="اقلام سفارش" bodyClassName="p-0 sm:p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-start text-xs sm:text-[13px]">
                <thead>
                  <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted">
                    <th scope="col" className="px-5 py-3 text-start font-bold">محصول / واریانت</th>
                    <th scope="col" className="px-4 py-3 text-center font-bold">تعداد</th>
                    <th scope="col" className="px-4 py-3 text-start font-bold">قیمت واحد</th>
                    <th scope="col" className="px-5 py-3 text-end font-bold">مبلغ کل</th>
                    {editMode && <th scope="col" className="px-3 py-3 text-end font-bold">حذف</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {(editMode ? draftItems : order.items).map((item, idx) => (
                    <tr key={`${item.productId}-${item.variantId ?? idx}`}>
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-brand-dark">{item.title}</p>
                        <p className="text-[11px] text-text-muted">{item.weight}</p>
                      </td>
                      <td className="px-4 py-3.5 text-center tabular-nums">
                        {editMode ? (
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) => {
                              const nextQty = Math.max(1, Number.parseInt(e.target.value, 10) || 1);
                              setDraftItems((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, quantity: nextQty } : r)),
                              );
                            }}
                            className="h-8 w-16 rounded-lg border border-border-subtle bg-background px-2 text-center text-xs font-bold"
                          />
                        ) : (
                          `${formatAdminNumber(item.quantity)}`
                        )}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        {editMode ? (
                          <input
                            type="text"
                            dir="ltr"
                            value={item.unitPrice}
                            onChange={(e) => {
                              const nextPrice = parseIntDigits(e.target.value);
                              setDraftItems((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, unitPrice: nextPrice } : r)),
                              );
                            }}
                            className="h-8 w-24 rounded-lg border border-border-subtle bg-background px-2 text-start text-xs font-bold tabular-nums"
                          />
                        ) : (
                          formatToman(item.unitPrice)
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-end font-bold tabular-nums text-brand-dark">
                        {formatToman(item.quantity * item.unitPrice)}
                      </td>
                      {editMode && (
                        <td className="px-3 py-3.5 text-end">
                          <button
                            type="button"
                            onClick={() =>
                              setDraftItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="حذف قلم"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-rose-text hover:bg-rose-soft cursor-pointer"
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {editMode && (
              <div className="flex flex-wrap items-end gap-2 border-t border-border-subtle bg-background/50 p-4">
                <SelectField
                  id="ord-add-prod"
                  label="محصول"
                  value={addProdId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setAddProdId(nextId);
                    const p = products.find((x) => x.id === nextId);
                    setAddVarId(p ? getActiveVariants(p)[0]?.id ?? "" : "");
                  }}
                  className="min-w-[160px] flex-1"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </SelectField>
                <SelectField
                  id="ord-add-var"
                  label="واریانت"
                  value={addVarId}
                  onChange={(e) => setAddVarId(e.target.value)}
                  className="min-w-[140px] flex-1"
                >
                  {selectedAddVars.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.weightLabel} ({formatToman(v.price)})
                    </option>
                  ))}
                </SelectField>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddItem}
                  startIcon={<PlusIcon className="h-3.5 w-3.5" />}
                >
                  افزودن قلم
                </Button>
              </div>
            )}

            <div className="flex flex-col gap-1.5 border-t border-border-subtle bg-surface-light/40 px-5 py-4 text-xs sm:text-[13px] tabular-nums">
              <div className="flex justify-between">
                <span className="text-text-muted">جمع اقلام</span>
                <span className="font-bold">{formatToman(editMode ? draftSubtotal : order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">تخفیف</span>
                <span className="font-bold text-rose-text">
                  −{formatToman(editMode ? numericDiscount : order.discount ?? 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">هزینه ارسال ({editMode ? draftShippingMethod : order.shippingMethod})</span>
                <span className="font-bold">{formatToman(editMode ? numericShipping : order.shippingCost)}</span>
              </div>
              <div className="mt-1 flex justify-between border-t border-border-subtle pt-2 text-sm font-bold text-brand-dark">
                <span>جمع کل با هزینه ارسال:</span>
                <span className="text-brand-primary">
                  {formatToman(editMode ? draftTotal : order.total)}
                </span>
              </div>
            </div>
          </AdminCard>

          {editMode && (
            <AdminCard title="تنظیمات ارسال، تخفیف و یادداشت داخلی">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SelectField
                  id="ord-ship-method"
                  label="روش ارسال"
                  value={draftShippingMethod}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setDraftShippingMethod(nextTitle);
                    const found = shippingMethods.find((m) => m.title === nextTitle);
                    if (found) setDraftShippingCost(String(found.price));
                  }}
                >
                  {shippingMethods.map((m) => (
                    <option key={m.id} value={m.title}>
                      {m.title}
                    </option>
                  ))}
                  {!shippingMethods.some((m) => m.title === draftShippingMethod) && (
                    <option value={draftShippingMethod}>{draftShippingMethod}</option>
                  )}
                </SelectField>
                <TextField
                  id="ord-ship-cost"
                  label="هزینه ارسال (تومان)"
                  dir="ltr"
                  value={draftShippingCost}
                  onChange={(e) => setDraftShippingCost(e.target.value)}
                  className="[&_input]:text-start [&_input]:tabular-nums"
                />
                <TextField
                  id="ord-discount"
                  label="تخفیف (تومان)"
                  dir="ltr"
                  value={draftDiscount}
                  onChange={(e) => setDraftDiscount(e.target.value)}
                  className="[&_input]:text-start [&_input]:tabular-nums"
                />
                <TextField
                  id="ord-pay-method"
                  label="روش پرداخت"
                  value={draftPaymentMethod}
                  onChange={(e) => setDraftPaymentMethod(e.target.value)}
                />
                <div className="sm:col-span-2">
                  <TextAreaField
                    id="ord-note"
                    label="یادداشت داخلی"
                    rows={2}
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                  />
                </div>
              </div>
            </AdminCard>
          )}

          {/* Vertical 4-step timeline */}
          <AdminCard title="روند سفارش">
            <ol className="flex flex-col gap-4">
              {timeline.map((step) => (
                <li key={step.step} className="flex items-start gap-3">
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      step.done
                        ? "bg-brand-primary text-white"
                        : "bg-disabled-bg text-text-muted",
                    )}
                  >
                    {step.done ? <CheckIcon className="h-3.5 w-3.5" /> : toPersianDigits(step.step)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className={cn("text-xs font-bold sm:text-sm", step.done ? "text-brand-dark" : "text-text-muted")}>
                        {step.title}
                      </p>
                      {step.at && (
                        <span className="text-[11px] tabular-nums text-text-muted">
                          {formatJalaliDateTime(step.at)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-text-muted">{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </AdminCard>

          {order.editHistory && order.editHistory.length > 0 && (
            <AdminCard title="تاریخچه ویرایش‌ها">
              <ul className="flex flex-col gap-2.5 text-xs">
                {order.editHistory.map((h) => (
                  <li key={h.id} className="rounded-xl bg-background/70 px-3.5 py-2.5">
                    <div className="flex flex-wrap justify-between gap-2 font-bold text-brand-dark">
                      <span>{h.actorName}</span>
                      <span className="tabular-nums text-[11px] text-text-muted">
                        {formatJalaliDateTime(h.at)}
                      </span>
                    </div>
                    <p className="mt-1 text-text-muted">{h.summary}</p>
                  </li>
                ))}
              </ul>
            </AdminCard>
          )}
        </div>

        {/* Side Column */}
        <aside className="flex min-w-0 flex-col gap-5 lg:col-span-4 lg:sticky lg:top-6">
          <AdminCard title="وضعیت سفارش" className="print:hidden">
            <Can
              permission="orders.changeStatus"
              fallback={
                <div className="flex items-start gap-2 rounded-2xl bg-background p-3 text-xs text-text-muted">
                  <LockIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>نقش فعلی شما تنها مجوز مشاهده‌ی سفارش را دارد.</span>
                </div>
              }
            >
              {editMode ? (
                <SelectField
                  id="ord-draft-status"
                  label="وضعیت سفارش"
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as AdminOrderStatus)}
                >
                  {ORDER_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectField>
              ) : (
                <div className="flex flex-col gap-3.5">
                  <SelectField
                    id="order-status-select"
                    label="وضعیت فعلی سفارش"
                    value={selectedStatus}
                    onChange={(event) =>
                      setSelectedStatus(event.target.value as AdminOrderStatus)
                    }
                  >
                    {ORDER_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </SelectField>
                  <Button
                    type="button"
                    size="md"
                    fullWidth
                    isLoading={isSaving}
                    onClick={handleStatusSave}
                    startIcon={<SaveIcon className="h-4 w-4" />}
                  >
                    ثبت تغییرات
                  </Button>
                </div>
              )}
            </Can>
          </AdminCard>

          <AdminCard title="اطلاعات مشتری">
            {editMode ? (
              <div className="flex flex-col gap-3">
                <TextField
                  id="ord-cust-name"
                  label="نام مشتری"
                  value={draftCustomerName}
                  onChange={(e) => setDraftCustomerName(e.target.value)}
                />
                <TextField
                  id="ord-cust-mobile"
                  label="شماره همراه"
                  dir="ltr"
                  value={draftCustomerMobile}
                  onChange={(e) => setDraftCustomerMobile(e.target.value)}
                  className="[&_input]:text-start [&_input]:tabular-nums"
                />
                <TextAreaField
                  id="ord-cust-addr"
                  label="نشانی ارسال"
                  rows={3}
                  value={draftAddress}
                  onChange={(e) => setDraftAddress(e.target.value)}
                />
              </div>
            ) : (
              <dl className="flex flex-col gap-3.5 text-xs sm:text-[13px]">
                <div className="flex items-start gap-2.5">
                  <UserIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                  <div>
                    <dt className="text-[11px] text-text-muted">نام مشتری</dt>
                    <dd className="mt-0.5 font-bold text-brand-dark">
                      <Link href={`/admin/customers/${order.customerId}`} className="hover:text-brand-primary">
                        {order.customerName}
                      </Link>
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <PhoneIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                  <div>
                    <dt className="text-[11px] text-text-muted">شماره همراه</dt>
                    <dd dir="ltr" className="mt-0.5 text-end font-bold tabular-nums text-text-primary">
                      {toPersianDigits(order.customerMobile)}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <CreditCardIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                  <div>
                    <dt className="text-[11px] text-text-muted">روش پرداخت</dt>
                    <dd className="mt-0.5 font-bold text-text-primary">{order.paymentMethod}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <TruckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                  <div>
                    <dt className="text-[11px] text-text-muted">روش ارسال</dt>
                    <dd className="mt-0.5 font-bold text-text-primary">{order.shippingMethod}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 border-t border-border-subtle pt-3.5">
                  <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                  <div>
                    <dt className="text-[11px] text-text-muted">نشانی ارسال</dt>
                    <dd className="mt-0.5 font-bold leading-6 text-text-primary">{order.shippingAddress}</dd>
                  </div>
                </div>
              </dl>
            )}
          </AdminCard>
        </aside>
      </div>

      {/* Diff confirmation modal */}
      <AdminModal
        open={diffOpen}
        onClose={() => setDiffOpen(false)}
        title="تأیید تغییرات سفارش"
        description="تفاوت‌های زیر اعمال شده و در تاریخچه‌ی سفارش و انبار مشترک ثبت می‌شوند."
        size="md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setDiffOpen(false)}>
              بازگشت
            </Button>
            <Button size="sm" onClick={handleConfirmFullEdit}>
              تأیید و ذخیره نهایی
            </Button>
          </>
        }
      >
        {diffLines.length === 0 ? (
          <p className="text-xs text-text-muted">تغییر جدیدی نسبت به نسخه‌ی فعلی ثبت نشده است.</p>
        ) : (
          <ul className="flex flex-col gap-2 text-xs">
            {diffLines.map((line, i) => (
              <li key={i} className="rounded-xl bg-surface-light px-3.5 py-2 font-bold text-brand-dark">
                {line}
              </li>
            ))}
          </ul>
        )}
      </AdminModal>
    </div>
  );
}
