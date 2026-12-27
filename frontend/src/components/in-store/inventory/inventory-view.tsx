"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  BoxIcon,
  CheckIcon,
  EditIcon,
  SearchIcon,
  TrashIcon,
} from "@/components/icons";
import {
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import { AdminModal } from "@/components/admin/ui/modal";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { AdminEmptyState } from "@/components/admin/ui/states";
import { StatusBadge } from "@/components/admin/ui/status-badge";
import { useToast } from "@/components/admin/ui/toast";
import { InStoreStatCard } from "@/components/in-store/ui/in-store-stat-card";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/lib/admin/auth";
import { useAdminProducts } from "@/lib/admin/products-store";
import {
  IN_STORE_DATE_RANGE_OPTIONS,
  matchesDateRange,
} from "@/lib/in-store/date-filter";
import {
  formatAdminNumber,
  formatJalaliDateTime,
  toEnglishDigits,
} from "@/lib/in-store/format";
import type { InStoreDateRangeKey } from "@/lib/in-store/types";
import {
  flattenInventoryRows,
  getInventoryStats,
  recordStockMovement,
  STOCK_MOVEMENT_LABELS,
  useInventoryMovements,
  type InventoryFlatRow,
  type StockMovementType,
} from "@/lib/inventory/store";
import { cn } from "@/lib/cn";

type InventoryTab = "stock" | "ledger";
type AdjustMode = "delta" | "absolute";

/**
 * Shared Inventory & Stock Movement Ledger page (`/in-store/inventory`) — D15 / A05.
 */
export function InStoreInventoryView() {
  const toast = useToast();
  const searchParams = useSearchParams();
  const { user } = useAdminAuth();
  const { products } = useAdminProducts();
  const { movements } = useInventoryMovements();

  const initialVariantParam = searchParams.get("variant") ?? "";

  const [activeTab, setActiveTab] = useState<InventoryTab>("stock");
  const [stockSearch, setStockSearch] = useState("");
  const [stockStatusFilter, setStockStatusFilter] = useState("all");

  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<"all" | StockMovementType>("all");
  const [ledgerRange, setLedgerRange] = useState<InStoreDateRangeKey>("all");

  const [adjustOpen, setAdjustOpen] = useState(Boolean(initialVariantParam));
  const [adjustVariantId, setAdjustVariantId] = useState(initialVariantParam);
  const [adjustMode, setAdjustMode] = useState<AdjustMode>("delta");
  const [adjustQtyText, setAdjustQtyText] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [adjustNote, setAdjustNote] = useState("");
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const flatRows = useMemo(() => flattenInventoryRows(products), [products]);
  const stats = useMemo(() => getInventoryStats(products), [products]);

  const filteredStock = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return flatRows.filter((row) => {
      if (stockStatusFilter !== "all" && row.status !== stockStatusFilter) {
        return false;
      }
      if (!q) return true;
      return `${row.productName} ${row.variant.weightLabel} ${row.variant.sku} ${row.categoryLabel}`
        .toLowerCase()
        .includes(q);
    });
  }, [flatRows, stockSearch, stockStatusFilter]);

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return movements.filter((mv) => {
      if (ledgerTypeFilter !== "all" && mv.type !== ledgerTypeFilter) {
        return false;
      }
      if (!matchesDateRange(mv.date, ledgerRange)) {
        return false;
      }
      if (!q) return true;
      return `${mv.productName} ${mv.variantLabel} ${mv.sku} ${mv.refCode ?? ""} ${mv.reason ?? ""} ${mv.note ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [movements, ledgerSearch, ledgerTypeFilter, ledgerRange]);

  const selectedRow = useMemo<InventoryFlatRow | null>(
    () =>
      flatRows.find((r) => r.variant.id === adjustVariantId) ??
      flatRows[0] ??
      null,
    [flatRows, adjustVariantId],
  );

  const openAdjustFor = (row?: InventoryFlatRow) => {
    setAdjustVariantId(row?.variant.id ?? flatRows[0]?.variant.id ?? "");
    setAdjustMode("delta");
    setAdjustQtyText("");
    setAdjustReason("");
    setAdjustNote("");
    setAdjustError(null);
    setAdjustOpen(true);
  };

  const handleAdjustSubmit = () => {
    if (!selectedRow) {
      setAdjustError("لطفاً یک واریانت انتخاب کنید.");
      return;
    }
    const rawNum = toEnglishDigits(adjustQtyText).trim();
    if (!rawNum || !/^-?\d+$/.test(rawNum)) {
      setAdjustError("لطفاً یک عدد صحیح معتبر وارد کنید.");
      return;
    }
    const parsed = Number.parseInt(rawNum, 10);
    const delta =
      adjustMode === "absolute" ? parsed - selectedRow.variant.stock : parsed;
    if (delta === 0) {
      setAdjustError("تغییر موجودی نمی‌تواند صفر باشد.");
      return;
    }
    if (!adjustReason.trim()) {
      setAdjustError("وارد کردن «دلیل تعدیل» الزامی است.");
      return;
    }

    const result = recordStockMovement(
      {
        productId: selectedRow.productId,
        variantId: selectedRow.variant.id,
        delta,
        type: "manual_adjustment",
        reason: adjustReason.trim(),
        note: adjustNote.trim() || undefined,
        actorName: user?.displayName ?? "مدیر ارشد",
      },
      { allowNegative: false },
    );

    if (!result.ok) {
      setAdjustError(result.error ?? "خطا در ثبت تعدیل موجودی.");
      return;
    }

    toast.success(
      `موجودی «${selectedRow.productName} - ${selectedRow.variant.weightLabel}» با موفقیت تعدیل شد.`,
    );
    setAdjustOpen(false);
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <AdminPageHeader
        title="انبار و موجودی"
        subtitle={`موجودی یکپارچه سایت و فروشگاه حضوری به‌همراه کاردکس گردش انبار · ${formatAdminNumber(stats.totalProducts)} محصول · ${formatAdminNumber(stats.totalVariants)} واریانت`}
        action={
          <Button
            type="button"
            size="md"
            onClick={() => openAdjustFor()}
            startIcon={<EditIcon className="h-4 w-4" />}
          >
            تعدیل موجودی
          </Button>
        }
      />

      <section
        aria-label="آمار انبار"
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4"
      >
        <InStoreStatCard
          title="مجموع موجودی (واحد/کیسه)"
          value={stats.totalUnits}
          unit="واحد"
          variant="blue"
          icon={<BoxIcon className="h-4.5 w-4.5" />}
        />
        <InStoreStatCard
          title="واریانت‌های موجود"
          value={stats.inStockVariants}
          unit="واریانت"
          variant="green"
          icon={<CheckIcon className="h-4.5 w-4.5" />}
        />
        <InStoreStatCard
          title="موجودی کم"
          value={stats.lowStockVariants}
          unit="واریانت"
          variant="amber"
          icon={<AlertTriangleIcon className="h-4.5 w-4.5" />}
        />
        <InStoreStatCard
          title="ناموجود"
          value={stats.outOfStockVariants}
          unit="واریانت"
          variant="purple"
          icon={<TrashIcon className="h-4.5 w-4.5" />}
        />
      </section>

      <section className="overflow-hidden rounded-[24px] border border-border-subtle bg-surface-card shadow-card">
        <div
          role="tablist"
          aria-label="بخش‌های انبار"
          className="flex flex-wrap gap-1.5 border-b border-border-subtle px-5 pt-4 pb-3"
        >
          {[
            { key: "stock" as const, label: "موجودی فعلی", count: flatRows.length },
            { key: "ledger" as const, label: "گردش انبار (کاردکس)", count: movements.length },
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer",
                  active
                    ? "bg-brand-primary text-white"
                    : "text-text-muted hover:bg-surface-light hover:text-brand-dark",
                )}
              >
                {tab.label} ({formatAdminNumber(tab.count)})
              </button>
            );
          })}
        </div>

        {activeTab === "stock" && (
          <>
            <div className="flex flex-wrap items-center gap-2.5 p-5">
              <div className="relative flex h-10 w-full items-center gap-2 rounded-2xl border border-border-subtle bg-background/70 px-3 focus-within:border-brand-primary focus-within:bg-white sm:w-72">
                <SearchIcon className="h-4 w-4 shrink-0 text-text-muted" />
                <input
                  type="search"
                  placeholder="جستجو بر اساس محصول، وزن یا SKU..."
                  value={stockSearch}
                  onChange={(e) => setStockSearch(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none sm:text-[13px]"
                />
              </div>
              <select
                value={stockStatusFilter}
                onChange={(e) => setStockStatusFilter(e.target.value)}
                aria-label="فیلتر وضعیت موجودی"
                className="h-10 min-w-[144px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
              >
                <option value="all">همه وضعیت‌ها</option>
                <option value="in_stock">موجود</option>
                <option value="low_stock">موجودی کم</option>
                <option value="out_of_stock">ناموجود</option>
              </select>
            </div>

            {filteredStock.length === 0 ? (
              <AdminEmptyState title="واریانتی مطابق فیلتر یافت نشد" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-start text-xs sm:text-[13px]">
                  <thead>
                    <tr className="border-y border-border-subtle bg-background/60 text-[11px] text-text-muted sm:text-xs">
                      <th scope="col" className="px-5 py-3 text-start font-bold">محصول</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">واریانت / وزن</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">SKU</th>
                      <th scope="col" className="px-4 py-3 text-center font-bold">موجودی</th>
                      <th scope="col" className="px-4 py-3 text-center font-bold">آستانه هشدار</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">وضعیت</th>
                      <th scope="col" className="px-5 py-3 text-end font-bold">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {filteredStock.map((row) => (
                      <tr key={row.variant.id} className="hover:bg-background/60">
                        <td className="px-5 py-3.5">
                          <Link
                            href={`/admin/products/${row.productId}/edit`}
                            className="font-bold text-brand-dark hover:text-brand-primary"
                          >
                            {row.productName}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-text-muted">
                            {row.categoryLabel}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-bold text-text-primary">
                          {row.variant.weightLabel}
                        </td>
                        <td dir="ltr" className="px-4 py-3.5 text-end font-mono text-xs text-text-muted sm:text-start">
                          {row.variant.sku}
                        </td>
                        <td className="px-4 py-3.5 text-center font-bold tabular-nums text-brand-dark">
                          {formatAdminNumber(row.variant.stock)} {row.unit}
                        </td>
                        <td className="px-4 py-3.5 text-center tabular-nums text-text-muted">
                          {formatAdminNumber(row.variant.lowStockThreshold)}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={row.status} size="xs" />
                        </td>
                        <td className="px-5 py-3.5 text-end">
                          <Button
                            type="button"
                            variant="surface"
                            size="xs"
                            onClick={() => openAdjustFor(row)}
                            startIcon={<EditIcon className="h-3.5 w-3.5" />}
                          >
                            تعدیل
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {activeTab === "ledger" && (
          <>
            <div className="flex flex-wrap items-center gap-2.5 p-5">
              <div className="relative flex h-10 w-full items-center gap-2 rounded-2xl border border-border-subtle bg-background/70 px-3 focus-within:border-brand-primary focus-within:bg-white sm:w-64">
                <SearchIcon className="h-4 w-4 shrink-0 text-text-muted" />
                <input
                  type="search"
                  placeholder="جستجو در کاردکس..."
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none sm:text-[13px]"
                />
              </div>

              <select
                value={ledgerTypeFilter}
                onChange={(e) =>
                  setLedgerTypeFilter(e.target.value as "all" | StockMovementType)
                }
                aria-label="فیلتر نوع حرکت"
                className="h-10 min-w-[152px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
              >
                <option value="all">همه نوع حرکت‌ها</option>
                {(Object.keys(STOCK_MOVEMENT_LABELS) as StockMovementType[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {STOCK_MOVEMENT_LABELS[key]}
                    </option>
                  ),
                )}
              </select>

              <select
                value={ledgerRange}
                onChange={(e) =>
                  setLedgerRange(e.target.value as InStoreDateRangeKey)
                }
                aria-label="بازه زمانی کاردکس"
                className="h-10 min-w-[140px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
              >
                {IN_STORE_DATE_RANGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {filteredLedger.length === 0 ? (
              <AdminEmptyState title="حرکتی در بازه انتخاب‌شده ثبت نشده است" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-start text-xs sm:text-[13px]">
                  <thead>
                    <tr className="border-y border-border-subtle bg-background/60 text-[11px] text-text-muted sm:text-xs">
                      <th scope="col" className="px-5 py-3 text-start font-bold">تاریخ / ساعت</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">محصول / واریانت</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">نوع</th>
                      <th scope="col" className="px-4 py-3 text-center font-bold">تعداد (±)</th>
                      <th scope="col" className="px-4 py-3 text-center font-bold">موجودی پس از حرکت</th>
                      <th scope="col" className="px-4 py-3 text-start font-bold">ارجاع</th>
                      <th scope="col" className="px-5 py-3 text-end font-bold">کاربر</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {filteredLedger.map((mv) => (
                      <tr key={mv.id} className="hover:bg-background/60">
                        <td className="px-5 py-3.5 whitespace-nowrap tabular-nums text-text-muted">
                          {formatJalaliDateTime(mv.date)}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-brand-dark">{mv.productName}</p>
                          <p className="mt-0.5 text-[11px] text-text-muted">
                            {mv.variantLabel} ·{" "}
                            <span className="font-mono">{mv.sku}</span>
                          </p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="rounded-full bg-surface-light px-2.5 py-1 text-[11px] font-bold text-brand-dark">
                            {STOCK_MOVEMENT_LABELS[mv.type]}
                          </span>
                          {mv.reason && (
                            <p className="mt-0.5 text-[10px] text-text-muted">
                              {mv.reason}
                            </p>
                          )}
                        </td>
                        <td
                          dir="ltr"
                          className={cn(
                            "px-4 py-3.5 text-center font-bold tabular-nums",
                            mv.delta > 0 ? "text-brand-primary" : "text-rose-text",
                          )}
                        >
                          {mv.delta > 0 ? `+${formatAdminNumber(mv.delta)}` : `-${formatAdminNumber(Math.abs(mv.delta))}`}
                        </td>
                        <td className="px-4 py-3.5 text-center font-bold tabular-nums text-brand-dark">
                          {formatAdminNumber(mv.stockAfter)}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {mv.refHref && mv.refCode ? (
                            <Link
                              href={mv.refHref}
                              dir="ltr"
                              className="font-mono text-xs font-bold text-brand-primary hover:text-brand-dark"
                            >
                              {mv.refCode}
                            </Link>
                          ) : (
                            <span className="text-text-muted">—</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-end text-text-muted">
                          {mv.actorName}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {/* Manual stock adjustment modal */}
      <AdminModal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="تعدیل دستی موجودی انبار"
        description="ثبت این فرم یک حرکت تغییرناپذیر «تعدیل دستی» در کاردکس انبار ایجاد می‌کند."
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAdjustOpen(false)}
            >
              انصراف
            </Button>
            <Button type="button" size="sm" onClick={handleAdjustSubmit}>
              ثبت تعدیل
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <SelectField
            id="adj-variant"
            label="محصول / واریانت"
            required
            value={selectedRow?.variant.id ?? ""}
            onChange={(e) => {
              setAdjustVariantId(e.target.value);
              setAdjustError(null);
            }}
          >
            {flatRows.map((row) => (
              <option key={row.variant.id} value={row.variant.id}>
                {row.productName} — {row.variant.weightLabel} (فعلی:{" "}
                {formatAdminNumber(row.variant.stock)})
              </option>
            ))}
          </SelectField>

          <SelectField
            id="adj-mode"
            label="نوع تعدیل"
            value={adjustMode}
            onChange={(e) => setAdjustMode(e.target.value as AdjustMode)}
          >
            <option value="delta">افزایش یا کاهش نسبی (±)</option>
            <option value="absolute">تعیین موجودی جدید (مقدار مطلق)</option>
          </SelectField>

          <TextField
            id="adj-qty"
            label={adjustMode === "delta" ? "تعداد تغییر (مثال: 5 یا -2)" : "موجودی جدید"}
            required
            dir="ltr"
            placeholder={adjustMode === "delta" ? "-2" : "20"}
            value={adjustQtyText}
            onChange={(e) => {
              setAdjustQtyText(e.target.value);
              setAdjustError(null);
            }}
            className="[&_input]:text-start [&_input]:tabular-nums"
          />

          <TextField
            id="adj-reason"
            dir="auto"
            label="دلیل تعدیل"
            required
            placeholder="مثال: انبارگردانی، آسیب بسته‌بندی، هدیه تبلیغاتی"
            value={adjustReason}
            onChange={(e) => {
              setAdjustReason(e.target.value);
              setAdjustError(null);
            }}
          />

          <TextAreaField
            id="adj-note"
            dir="auto"
            label="یادداشت تکمیلی (اختیاری)"
            rows={2}
            value={adjustNote}
            onChange={(e) => setAdjustNote(e.target.value)}
          />

          {adjustError && (
            <p role="alert" className="text-xs font-bold text-rose-text">
              {adjustError}
            </p>
          )}
        </div>
      </AdminModal>
    </div>
  );
}
