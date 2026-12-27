"use client";

import { normalizeCategorySlug } from "@/config/categories";
import { useEffect, useState, useSyncExternalStore } from "react";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveInventoryMovements,
  fireLive,
  isBackendId,
  liveAdjustInventory,
  liveEnabled,
} from "@/lib/live-mutations";
import type { CatalogProduct, ProductCategory, RiceQuality } from "@/data/products";
import type { AdminProduct, ProductVariant } from "@/lib/admin/catalog-types";
import {
  deriveProductAggregates,
  getVariantStockStatus,
  INITIAL_ADMIN_PRODUCTS,
  readAdminProducts,
  writeAdminProducts,
} from "@/lib/admin/products-store";
import { INITIAL_ADMIN_ORDERS } from "@/lib/admin/orders-store";
import {
  INITIAL_IN_STORE_INVOICES,
  INITIAL_WHOLESALE_PURCHASES,
} from "@/lib/in-store/mock-data";

/**
 * SHARED INVENTORY LEDGER (`کاردکس`) — Single source of truth for D15 / A05 / A06.
 * Every stock mutation (online sale, in-store sale, wholesale purchase receipt,
 * manual adjustment, cancel/return) MUST go through this store.
 */

export const INVENTORY_MOVEMENTS_STORAGE_KEY =
  "almasakhavan_inventory_movements_v1";
const MOVEMENTS_EVENT = "almasakhavan:inventory-movements";

export type StockMovementType =
  | "online_sale"
  | "in_store_sale"
  | "wholesale_purchase"
  | "manual_adjustment"
  | "return_cancel";

export const STOCK_MOVEMENT_LABELS: Record<StockMovementType, string> = {
  online_sale: "فروش آنلاین",
  in_store_sale: "فروش حضوری",
  wholesale_purchase: "خرید عمده",
  manual_adjustment: "تعدیل دستی",
  return_cancel: "لغو/مرجوعی",
};

export interface StockMovement {
  id: string;
  date: string; // ISO
  productId: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  sku: string;
  type: StockMovementType;
  /** Signed delta (+ in / - out) */
  delta: number;
  stockAfter: number;
  refCode?: string;
  refHref?: string;
  reason?: string;
  note?: string;
  actorName: string;
}

export interface StockMovementEntryInput {
  productId: string;
  variantId: string;
  delta: number;
  type: StockMovementType;
  refCode?: string;
  refHref?: string;
  reason?: string;
  note?: string;
  actorName?: string;
  date?: string;
}

export interface InventoryFlatRow {
  productId: string;
  productName: string;
  categoryLabel: string;
  unit: string;
  variant: ProductVariant;
  status: "in_stock" | "low_stock" | "out_of_stock";
}

export const INITIAL_INVENTORY_MOVEMENTS: StockMovement[] = [
  {
    id: "mv-1005",
    date: "2025-12-16T10:35:00+03:30",
    productId: "tarom-hashemi",
    productName: "برنج طارم هاشمی",
    variantId: "tarom-hashemi-5kg",
    variantLabel: "۵ کیلوگرم",
    sku: "TRM-5KG",
    type: "in_store_sale",
    delta: -10,
    stockAfter: 18,
    refCode: "#F-1042",
    refHref: "/in-store/sales/F-1042/edit",
    note: "فروش حضوری به علی محمدی",
    actorName: "مدیر ارشد",
  },
  {
    id: "mv-1004",
    date: "2025-12-16T10:18:00+03:30",
    productId: "hashemi-momtaz",
    productName: "برنج هاشمی ممتاز",
    variantId: "hashemi-momtaz-10kg",
    variantLabel: "۱۰ کیلوگرم",
    sku: "HSH-10KG",
    type: "online_sale",
    delta: -1,
    stockAfter: 16,
    refCode: "#10025",
    refHref: "/admin/orders/10025",
    note: "سفارش آنلاین سارا رضایی",
    actorName: "سیستم فروشگاه",
  },
  {
    id: "mv-1003",
    date: "2025-12-15T09:10:00+03:30",
    productId: "tarom-hashemi",
    productName: "برنج طارم هاشمی",
    variantId: "tarom-hashemi-10kg",
    variantLabel: "۱۰ کیلوگرم",
    sku: "TRM-10KG",
    type: "wholesale_purchase",
    delta: 20,
    stockAfter: 12,
    refCode: "#P-205",
    refHref: "/in-store/purchases/P-205/edit",
    note: "ورود محموله شالیکوبی شمال",
    actorName: "مدیر ارشد",
  },
  {
    id: "mv-1002",
    date: "2025-12-13T17:15:00+03:30",
    productId: "sadri",
    productName: "برنج صدری",
    variantId: "sadri-5kg",
    variantLabel: "۵ کیلوگرم",
    sku: "SDR-5KG",
    type: "manual_adjustment",
    delta: -2,
    stockAfter: 5,
    reason: "کسری انبارگردانی",
    note: "پارگی ۲ کیسه هنگام جابه‌جایی",
    actorName: "مدیر ارشد",
  },
  {
    id: "mv-1001",
    date: "2025-12-11T15:00:00+03:30",
    productId: "fajr-classic",
    productName: "برنج فجر",
    variantId: "fajr-classic-10kg",
    variantLabel: "۱۰ کیلوگرم",
    sku: "FJR-10KG",
    type: "return_cancel",
    delta: 2,
    stockAfter: 40,
    refCode: "#10020",
    refHref: "/admin/orders/10020",
    reason: "لغو سفارش توسط مشتری",
    actorName: "مدیر ارشد",
  },
];

function readMovements(): StockMovement[] {
  if (typeof window === "undefined") return INITIAL_INVENTORY_MOVEMENTS;
  try {
    const raw = window.localStorage.getItem(INVENTORY_MOVEMENTS_STORAGE_KEY);
    if (!raw) return INITIAL_INVENTORY_MOVEMENTS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as StockMovement[])
      : INITIAL_INVENTORY_MOVEMENTS;
  } catch {
    return INITIAL_INVENTORY_MOVEMENTS;
  }
}

function writeMovements(items: StockMovement[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      INVENTORY_MOVEMENTS_STORAGE_KEY,
      JSON.stringify(items),
    );
  } catch {
    // Ignore storage quota errors.
  }
  window.dispatchEvent(new Event(MOVEMENTS_EVENT));
}

export interface BatchMovementResult {
  ok: boolean;
  error?: string;
  movements?: StockMovement[];
}

/**
 * Validates and atomically commits one or more stock movements against the shared
 * product catalog (`almasakhavan_admin_products_v1`) and ledger (`almasakhavan_inventory_movements_v1`).
 */
export function recordBatchStockMovements(
  entries: readonly StockMovementEntryInput[],
  options: { allowNegative?: boolean } = {},
): BatchMovementResult {
  const activeEntries = entries.filter((e) => e.delta !== 0);
  if (activeEntries.length === 0) return { ok: true, movements: [] };

  const products = readAdminProducts().map((p) => ({
    ...p,
    variants: p.variants.map((v) => ({ ...v })),
  }));
  const currentMovements = readMovements();
  const created: StockMovement[] = [];
  const nowIso = new Date().toISOString();

  for (const entry of activeEntries) {
    const prod = products.find(
      (p) => p.id === entry.productId || p.slug === entry.productId,
    );
    if (!prod) continue;
    const variant =
      prod.variants.find((v) => v.id === entry.variantId) ?? prod.variants[0];
    if (!variant) continue;

    const nextStock = variant.stock + entry.delta;
    if (!options.allowNegative && prod.manageStock && nextStock < 0) {
      return {
        ok: false,
        error: `موجودی «${prod.name} - ${variant.weightLabel}» کافی نیست (موجودی فعلی: ${variant.stock}).`,
      };
    }

    variant.stock = Math.max(0, nextStock);
    const desiredPublish = prod.status === "draft" ? "draft" : "active";
    const derived = deriveProductAggregates(
      desiredPublish,
      prod.manageStock,
      prod.variants,
    );
    Object.assign(prod, derived, { updatedAt: nowIso });

    created.push({
      id: `mv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      date: entry.date ?? nowIso,
      productId: prod.id,
      productName: prod.name,
      variantId: variant.id,
      variantLabel: variant.weightLabel,
      sku: variant.sku,
      type: entry.type,
      delta: entry.delta,
      stockAfter: variant.stock,
      refCode: entry.refCode,
      refHref: entry.refHref,
      reason: entry.reason,
      note: entry.note,
      actorName: entry.actorName ?? "مدیر ارشد",
    });
  }

  if (created.length > 0) {
    writeAdminProducts(products);
    writeMovements([...created.reverse(), ...currentMovements]);
    // Only manual adjustments are standalone backend writes; sale/purchase/
    // order movements are already posted by those backend transactions.
    if (liveEnabled()) {
      for (const movement of created) {
        if (
          movement.type === "manual_adjustment" &&
          isBackendId(movement.variantId)
        ) {
          fireLive(
            "inventory adjustment",
            liveAdjustInventory(
              movement.variantId,
              movement.delta,
              movement.reason ?? movement.note ?? "تعدیل دستی موجودی",
            ),
          );
        }
      }
    }
  }
  return { ok: true, movements: created };
}

export function recordStockMovement(
  entry: StockMovementEntryInput,
  options?: { allowNegative?: boolean },
): BatchMovementResult {
  return recordBatchStockMovements([entry], options);
}

export function flattenInventoryRows(
  products: readonly AdminProduct[],
): InventoryFlatRow[] {
  const rows: InventoryFlatRow[] = [];
  for (const product of products) {
    for (const variant of product.variants) {
      if (!variant.active) continue;
      rows.push({
        productId: product.id,
        productName: product.name,
        categoryLabel: product.categoryLabel,
        unit: product.unit,
        variant,
        status: getVariantStockStatus(variant),
      });
    }
  }
  return rows;
}

export function getInventoryStats(products: readonly AdminProduct[]) {
  const rows = flattenInventoryRows(products);
  return {
    totalVariants: rows.length,
    totalProducts: new Set(rows.map((r) => r.productId)).size,
    totalUnits: rows.reduce((sum, r) => sum + Math.max(0, r.variant.stock), 0),
    inStockVariants: rows.filter((r) => r.status === "in_stock").length,
    lowStockVariants: rows.filter((r) => r.status === "low_stock").length,
    outOfStockVariants: rows.filter((r) => r.status === "out_of_stock").length,
  };
}

/**
 * Checks whether a variant appears in existing orders, in-store invoices, or purchases
 * so the product form can safely soft-deactivate instead of hard-deleting it (D12).
 */
export function isVariantReferenced(
  productId: string,
  variantId: string,
  weightLabel?: string,
): boolean {
  if (typeof window === "undefined") {
    return (
      INITIAL_ADMIN_ORDERS.some((o) =>
        o.items.some((i) => i.productId === productId && (!weightLabel || i.weight === weightLabel)),
      ) ||
      INITIAL_IN_STORE_INVOICES.some((inv) =>
        inv.items.some((i) => i.variantId === variantId || i.productId === productId),
      ) ||
      INITIAL_WHOLESALE_PURCHASES.some((p) =>
        p.items.some((i) => i.variantId === variantId || i.productId === productId),
      )
    );
  }

  try {
    const rawInvoices = window.localStorage.getItem("almasakhavan_instore_invoices_v1");
    const invoices = rawInvoices
      ? (JSON.parse(rawInvoices) as { items?: { productId?: string; variantId?: string }[] }[])
      : INITIAL_IN_STORE_INVOICES;
    if (
      invoices.some((inv) =>
        inv.items?.some((i) => i.variantId === variantId || i.productId === productId),
      )
    ) {
      return true;
    }

    const rawPurchases = window.localStorage.getItem("almasakhavan_instore_purchases_v1");
    const purchases = rawPurchases
      ? (JSON.parse(rawPurchases) as { items?: { productId?: string; variantId?: string }[] }[])
      : INITIAL_WHOLESALE_PURCHASES;
    if (
      purchases.some((pur) =>
        pur.items?.some((i) => i.variantId === variantId || i.productId === productId),
      )
    ) {
      return true;
    }

    const rawOrders = window.localStorage.getItem("almasakhavan_admin_orders_v1");
    const orders = rawOrders
      ? (JSON.parse(rawOrders) as { items?: { productId?: string; weight?: string }[] }[])
      : INITIAL_ADMIN_ORDERS;
    if (
      orders.some((ord) =>
        ord.items?.some(
          (i) => i.productId === productId && (!weightLabel || i.weight === weightLabel),
        ),
      )
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Maps an `AdminProduct` (created/updated in `/admin`) into the storefront `CatalogProduct`
 * shape so variable products created in admin immediately appear in the storefront (AC #1).
 */
export function adminProductToCatalogProduct(admin: AdminProduct): CatalogProduct {
  const activeVars = admin.variants.filter((v) => v.active);
  const pool = activeVars.length > 0 ? activeVars : admin.variants;
  const lowest =
    pool.length > 0
      ? pool.reduce((min, v) => (v.price < min.price ? v : min), pool[0])
      : null;

  const cat: ProductCategory = normalizeCategorySlug(admin.categorySlug);

  const quality: RiceQuality =
    admin.qualityGrade === "درجه دو" || admin.qualityGrade === "اقتصادی"
      ? "grade-2"
      : "grade-1";

  return {
    id: admin.slug || admin.id,
    title: admin.name,
    subtitle: admin.categoryLabel,
    description: admin.description || `${admin.name} با ضمانت اصالت و کیفیت الماس اخوان.`,
    longDescription: admin.longDescription || undefined,
    descriptionImage: admin.descriptionImage || undefined,
    attributes: admin.specs ?? [],
    variants: pool.map((v) => ({
      id: v.id,
      title: v.weightLabel,
      weightLabel: v.weightLabel,
      weight: v.weightValue,
      price: v.price,
      originalPrice: v.originalPrice,
      stock: v.stock,
      sku: v.sku,
    })),
    category: cat,
    quality,
    weights: pool.map((v) => v.weightValue),
    price: lowest?.price ?? admin.price,
    originalPrice: lowest?.originalPrice,
    isDiscounted: Boolean(
      lowest?.originalPrice && lowest.originalPrice > (lowest?.price ?? 0),
    ),
    salesRank: 50,
    createdAt: admin.updatedAt,
    image: admin.image || "/دسته بندی (1).png",
    gallery: [admin.image || "/دسته بندی (1).png"],
    href: `/products/${admin.slug || admin.id}`,
    rating: 4.8,
    reviewCount: 0,
    origin: "شمال کشور",
    highlights: ["بسته‌بندی بهداشتی و استاندارد", "ضمانت اصالت الماس اخوان"],
  };
}

function subscribeMovements(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === INVENTORY_MOVEMENTS_STORAGE_KEY || event.key === null) {
      listener();
    }
  };
  window.addEventListener(MOVEMENTS_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(MOVEMENTS_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

const SERVER_MOVEMENTS_SNAPSHOT = JSON.stringify(INITIAL_INVENTORY_MOVEMENTS);

function getMovementsSnapshot(): string {
  if (typeof window === "undefined") return SERVER_MOVEMENTS_SNAPSHOT;
  try {
    return (
      window.localStorage.getItem(INVENTORY_MOVEMENTS_STORAGE_KEY) ??
      SERVER_MOVEMENTS_SNAPSHOT
    );
  } catch {
    return SERVER_MOVEMENTS_SNAPSHOT;
  }
}

export function useInventoryMovements() {
  // Live mode: kardex comes from the backend; sample movements are
  // mock-only and must never show (loading = empty, failure = empty).
  const [liveMovements, setLiveMovements] = useState<StockMovement[] | null>(
    null,
  );
  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveInventoryMovements()
      .then((movements) => {
        if (!cancelled) {
          setLiveMovements(
            movements.map((movement) => ({
              ...movement,
              type: movement.type as StockMovementType,
            })),
          );
        }
      })
      .catch(() => {
        if (!cancelled) setLiveMovements([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const raw = useSyncExternalStore(
    subscribeMovements,
    getMovementsSnapshot,
    () => SERVER_MOVEMENTS_SNAPSHOT,
  );
  if (IS_LIVE_API) {
    return { movements: liveMovements ?? [], ready: liveMovements !== null };
  }
  try {
    const parsed = JSON.parse(raw) as StockMovement[];
    return {
      movements: Array.isArray(parsed) ? parsed : INITIAL_INVENTORY_MOVEMENTS,
      ready: true,
    };
  } catch {
    return { movements: INITIAL_INVENTORY_MOVEMENTS, ready: true };
  }
}

export { INITIAL_ADMIN_PRODUCTS };
