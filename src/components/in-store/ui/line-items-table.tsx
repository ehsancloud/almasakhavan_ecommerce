"use client";

import { useState, type ReactNode } from "react";
import { EditIcon, PlusIcon, TrashIcon } from "@/components/icons";
import {
  AdminCard,
  SelectField,
  TextField,
} from "@/components/admin/ui/fields";
import { AdminModal } from "@/components/admin/ui/modal";
import { Button } from "@/components/ui/button";
import {
  getActiveVariants,
  useAdminProducts,
} from "@/lib/admin/products-store";
import {
  formatAdminNumber,
  formatToman,
  sumLineItems,
  toEnglishDigits,
} from "@/lib/in-store/format";
import type { InStoreLineItem } from "@/lib/in-store/types";

let lineItemSeq = 1;
function nextLineItemId(): string {
  lineItemSeq += 1;
  return `li-${Date.now().toString(36)}-${lineItemSeq}`;
}

function parsePositiveInt(value: string): number {
  const digits = toEnglishDigits(value).replace(/[^\d]/g, "");
  return digits ? Number.parseInt(digits, 10) : 0;
}

export interface InStoreLineItemsTableProps {
  items: InStoreLineItem[];
  onChange: (nextItems: InStoreLineItem[]) => void;
  title?: string;
  subtitle?: string;
  unitPriceLabel?: string;
  addConfirmLabel?: string;
  /** When true (sales), blocks selecting a quantity greater than live variant stock. */
  validateStock?: boolean;
  footerContent?: ReactNode;
}

/**
 * Shared variable-product line-items table for in-store sales and wholesale purchases (D12 / D15).
 * Modal workflow: Product → Variant → Quantity (default price comes from selected variant).
 */
export function InStoreLineItemsTable({
  items,
  onChange,
  title = "اقلام فاکتور",
  subtitle = "محصول، واریانت، تعداد و قیمت واحد را وارد کنید تا جمع کل به‌صورت زنده محاسبه شود.",
  unitPriceLabel = "قیمت واحد",
  addConfirmLabel = "افزودن به فاکتور",
  validateStock = false,
  footerContent,
}: InStoreLineItemsTableProps) {
  const { products } = useAdminProducts();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InStoreLineItem | null>(null);
  const [productId, setProductId] = useState("");
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [error, setError] = useState<string | null>(null);

  const selectedProduct = products.find((p) => p.id === productId) ?? null;
  const availableVariants = selectedProduct
    ? getActiveVariants(selectedProduct)
    : [];
  const selectedVariant =
    availableVariants.find((v) => v.id === variantId) ??
    availableVariants[0] ??
    null;

  const openAdd = () => {
    const firstProd = products[0];
    const firstVars = firstProd ? getActiveVariants(firstProd) : [];
    const firstVar = firstVars[0] ?? null;
    setEditingItem(null);
    setProductId(firstProd?.id ?? "");
    setVariantId(firstVar?.id ?? "");
    setQuantity("1");
    setUnitPrice(String(firstVar?.price ?? firstProd?.price ?? 0));
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (item: InStoreLineItem) => {
    const prod = products.find((p) => p.id === item.productId);
    const vars = prod ? getActiveVariants(prod) : [];
    const matchedVar =
      vars.find((v) => v.id === item.variantId) ?? vars[0] ?? null;
    setEditingItem(item);
    setProductId(item.productId);
    setVariantId(item.variantId ?? matchedVar?.id ?? "");
    setQuantity(String(item.quantity));
    setUnitPrice(String(item.unitPrice));
    setError(null);
    setModalOpen(true);
  };

  const handleProductSelect = (nextId: string) => {
    setProductId(nextId);
    const match = products.find((p) => p.id === nextId);
    const vars = match ? getActiveVariants(match) : [];
    const firstVar = vars[0] ?? null;
    setVariantId(firstVar?.id ?? "");
    setUnitPrice(String(firstVar?.price ?? match?.price ?? 0));
    setError(null);
  };

  const handleVariantSelect = (nextVarId: string) => {
    setVariantId(nextVarId);
    const matched = availableVariants.find((v) => v.id === nextVarId);
    if (matched) {
      setUnitPrice(String(matched.price));
    }
    setError(null);
  };

  const handleConfirm = () => {
    if (!selectedProduct) {
      setError("لطفاً یک محصول را انتخاب کنید.");
      return;
    }
    if (!selectedVariant) {
      setError("این محصول واریانت فعالی ندارد.");
      return;
    }
    const qty = parsePositiveInt(quantity);
    const price = parsePositiveInt(unitPrice);
    if (qty <= 0) {
      setError("تعداد باید بیشتر از صفر باشد.");
      return;
    }
    if (price <= 0) {
      setError("مبلغ واحد باید عدد مثبت باشد.");
      return;
    }

    if (validateStock && selectedProduct.manageStock) {
      // Allow re-using quantity already held by the row being edited.
      const prevHeld =
        editingItem && editingItem.variantId === selectedVariant.id
          ? editingItem.quantity
          : 0;
      const otherHeld = items
        .filter((i) => i.id !== editingItem?.id && i.variantId === selectedVariant.id)
        .reduce((sum, i) => sum + i.quantity, 0);
      const maxAllowed = Math.max(0, selectedVariant.stock + prevHeld - otherHeld);
      if (qty > maxAllowed) {
        setError(
          `موجودی کافی نیست؛ حداکثر مقدار قابل فروش برای «${selectedVariant.weightLabel}»: ${formatAdminNumber(maxAllowed)} ${selectedProduct.unit}.`,
        );
        return;
      }
    }

    // Snapshot name, variant label, SKU, and unit price on the line item (D12).
    const row: InStoreLineItem = {
      id: editingItem?.id ?? nextLineItemId(),
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      variantId: selectedVariant.id,
      variantLabel: selectedVariant.weightLabel,
      sku: selectedVariant.sku,
      quantity: qty,
      unitPrice: price,
      unit: selectedProduct.unit || "کیسه",
    };

    if (editingItem) {
      onChange(items.map((item) => (item.id === editingItem.id ? row : item)));
    } else {
      onChange([...items, row]);
    }
    setModalOpen(false);
  };

  const handleRemove = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const total = sumLineItems(items);

  return (
    <>
      <AdminCard title={title} subtitle={subtitle} bodyClassName="p-0 sm:p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-start text-xs sm:text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted sm:text-xs">
                <th scope="col" className="px-5 py-3 text-start font-bold">
                  محصول
                </th>
                <th scope="col" className="px-4 py-3 text-start font-bold">
                  واریانت
                </th>
                <th scope="col" className="px-4 py-3 text-center font-bold">
                  تعداد
                </th>
                <th scope="col" className="px-4 py-3 text-start font-bold">
                  {unitPriceLabel}
                </th>
                <th scope="col" className="px-4 py-3 text-start font-bold">
                  جمع
                </th>
                <th scope="col" className="px-5 py-3 text-end font-bold">
                  عملیات
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-8 text-center text-xs text-text-muted"
                  >
                    هنوز محصولی اضافه نشده است.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-background/60"
                  >
                    <td className="px-5 py-3.5 font-bold text-brand-dark">
                      {item.productName}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
                        {item.variantLabel ?? "استاندارد"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center font-bold tabular-nums text-text-primary">
                      {formatAdminNumber(item.quantity)} {item.unit}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap tabular-nums text-text-muted">
                      {formatToman(item.unitPrice)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-bold tabular-nums text-brand-dark">
                      {formatToman(item.quantity * item.unitPrice)}
                    </td>
                    <td className="px-5 py-3.5 text-end">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="surface"
                          size="xs"
                          onClick={() => openEdit(item)}
                          startIcon={<EditIcon className="h-3.5 w-3.5" />}
                        >
                          ویرایش
                        </Button>
                        <button
                          type="button"
                          onClick={() => handleRemove(item.id)}
                          aria-label={`حذف ${item.productName}`}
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

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-background/50 px-5 py-4 sm:px-6">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openAdd}
            startIcon={<PlusIcon className="h-4 w-4" />}
          >
            افزودن محصول
          </Button>

          <div className="flex items-baseline gap-2 text-sm font-bold text-brand-dark">
            <span>جمع اقلام:</span>
            <span className="text-base tabular-nums text-brand-primary">
              {formatToman(total)}
            </span>
          </div>
        </div>

        {footerContent && (
          <div className="border-t border-border-subtle px-5 py-4 sm:px-6">
            {footerContent}
          </div>
        )}
      </AdminCard>

      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? "ویرایش ردیف محصول" : "افزودن محصول"}
        size="sm"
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
            <Button type="button" size="sm" onClick={handleConfirm}>
              {editingItem ? "اعمال تغییرات" : addConfirmLabel}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <SelectField
            id="line-item-product"
            label="محصول"
            required
            value={productId}
            onChange={(event) => handleProductSelect(event.target.value)}
          >
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </SelectField>

          <SelectField
            id="line-item-variant"
            label="واریانت / وزن"
            required
            value={selectedVariant?.id ?? ""}
            onChange={(event) => handleVariantSelect(event.target.value)}
          >
            {availableVariants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.weightLabel} — {formatToman(v.price)} (موجودی: {formatAdminNumber(v.stock)})
              </option>
            ))}
          </SelectField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              id="line-item-qty"
              label="تعداد"
              required
              dir="ltr"
              inputMode="numeric"
              value={quantity}
              onChange={(event) => {
                setQuantity(event.target.value);
                setError(null);
              }}
              className="[&_input]:text-start [&_input]:tabular-nums"
            />
            <TextField
              id="line-item-price"
              label={`${unitPriceLabel} (تومان)`}
              required
              dir="ltr"
              inputMode="numeric"
              value={unitPrice}
              onChange={(event) => {
                setUnitPrice(event.target.value);
                setError(null);
              }}
              className="[&_input]:text-start [&_input]:tabular-nums"
            />
          </div>

          {selectedVariant && validateStock && (
            <p className="text-[11px] text-text-muted tabular-nums">
              موجودی فعلی واریانت انتخاب‌شده:{" "}
              <strong className="text-brand-dark">
                {formatAdminNumber(selectedVariant.stock)} {selectedProduct?.unit}
              </strong>
            </p>
          )}

          <div className="rounded-2xl bg-surface-light px-4 py-2.5 text-xs font-bold text-brand-dark tabular-nums">
            جمع ردیف:{" "}
            {formatToman(parsePositiveInt(quantity) * parsePositiveInt(unitPrice))}
          </div>

          {error && (
            <p role="alert" className="text-xs font-bold text-rose-text">
              {error}
            </p>
          )}
        </div>
      </AdminModal>
    </>
  );
}
