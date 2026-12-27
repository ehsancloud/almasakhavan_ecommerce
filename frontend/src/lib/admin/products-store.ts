"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type {
  AdminProduct,
  AdminProductInput,
  AdminProductStatus,
  ProductVariant,
} from "@/lib/admin/catalog-types";
import { getAdminCategoryById, INITIAL_ADMIN_CATEGORIES } from "@/lib/admin/categories-store";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveAdminProductsFull,
  isBackendId,
  liveCreateProduct,
  liveDeleteProduct,
  liveEnabled,
  liveUpdateProduct,
} from "@/lib/live-mutations";

/**
 * PRODUCTS & VARIANTS MOCK ADAPTER — single seam to replace with `/api/admin/products`.
 * Holds the single shared stock source of truth for storefront, `/admin`, and `/in-store` (D12, D15).
 */

export const PRODUCTS_STORAGE_KEY = "almasakhavan_admin_products_v1";
const CHANGE_EVENT = "almasakhavan:admin-products";

export const DEFAULT_LOW_STOCK_THRESHOLD = 10;

export const PRODUCT_UNIT_OPTIONS = [
  "کیسه",
  "بسته",
  "قوطی",
  "کیلوگرم",
  "مثقال",
] as const;

export const PRODUCT_QUALITY_OPTIONS = [
  "درجه یک",
  "درجه دو",
  "ممتاز",
  "اقتصادی",
] as const;

/** Builds a product with derived legacy price/stock/weight fields synchronized from variants. */
function makeProduct(
  base: Omit<AdminProduct, "price" | "originalPrice" | "stock" | "weight" | "status">,
  publishStatus: "active" | "draft" = "active",
): AdminProduct {
  const derived = deriveProductAggregates(publishStatus, base.manageStock, base.variants);
  return {
    ...base,
    ...derived,
  };
}

/** Ordered gallery for a save: explicit list wins, else keep the previous one. */
function resolveProductImages(
  input: AdminProductInput,
  previous?: AdminProduct | null,
): NonNullable<AdminProduct["images"]> {
  const source =
    input.images ??
    previous?.images ??
    (input.image || previous?.image
      ? [{ url: input.image || previous?.image || "" }]
      : []);
  const images = source
    .filter((item) => item.url?.trim())
    .slice(0, 10)
    .map((item, index) => ({ ...item, sortOrder: index }));
  // An explicit empty list means "no images" (storefront falls back to a
  // category image); only an omitted list preserves the previous gallery.
  return images;
}

export function getActiveVariants(product: Pick<AdminProduct, "variants">): ProductVariant[] {
  return product.variants
    .filter((v) => v.active)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

export function getLowestActiveVariant(
  product: Pick<AdminProduct, "variants">,
): ProductVariant | null {
  const active = getActiveVariants(product);
  if (active.length === 0) return product.variants[0] ?? null;
  return active.reduce((min, v) => (v.price < min.price ? v : min), active[0]);
}

export function getProductDisplayPrice(product: Pick<AdminProduct, "variants" | "price">): number {
  const lowest = getLowestActiveVariant(product);
  return lowest ? lowest.price : product.price;
}

export function getProductTotalStock(product: Pick<AdminProduct, "variants" | "stock">): number {
  if (!product.variants || product.variants.length === 0) return product.stock;
  return getActiveVariants(product).reduce((sum, v) => sum + Math.max(0, v.stock), 0);
}

export function getVariantStockStatus(
  variant: Pick<ProductVariant, "stock" | "lowStockThreshold">,
): "in_stock" | "low_stock" | "out_of_stock" {
  if (variant.stock <= 0) return "out_of_stock";
  if (variant.stock <= variant.lowStockThreshold) return "low_stock";
  return "in_stock";
}

export function deriveProductAggregates(
  requested: "active" | "draft",
  manageStock: boolean,
  variants: readonly ProductVariant[],
): {
  price: number;
  originalPrice?: number;
  stock: number;
  weight: string;
  status: AdminProductStatus;
} {
  const active = variants.filter((v) => v.active);
  const pool = active.length > 0 ? active : variants;
  const lowest =
    pool.length > 0
      ? pool.reduce((min, v) => (v.price < min.price ? v : min), pool[0])
      : null;
  const totalStock = pool.reduce((sum, v) => sum + Math.max(0, v.stock), 0);

  let status: AdminProductStatus = "active";
  if (requested === "draft") {
    status = "draft";
  } else if (manageStock && pool.length > 0) {
    const anyInStock = pool.some((v) => v.stock > 0);
    const anyLow = pool.some((v) => v.stock > 0 && v.stock <= v.lowStockThreshold);
    if (!anyInStock) {
      status = "out_of_stock";
    } else if (anyLow) {
      status = "low_stock";
    }
  }

  return {
    price: lowest?.price ?? 0,
    originalPrice: lowest?.originalPrice,
    stock: totalStock,
    weight: lowest?.weightLabel ?? "۱۰ کیلوگرم",
    status,
  };
}

export const INITIAL_ADMIN_PRODUCTS: AdminProduct[] = [
  makeProduct({
    id: "tarom-hashemi",
    name: "برنج طارم هاشمی",
    slug: "tarom-hashemi",
    categorySlug: "rice",
    categoryLabel: "برنج طارم",
    description:
      "برنج طارم هاشمی کشت اول با عطر دلنشین، دانه کشیده و پخت مجلسی، مستقیم از شالیزارهای منتخب شمال کشور.",
    unit: "کیسه",
    manageStock: true,
    image: "/دسته بندی (1).png",
    qualityGrade: "درجه یک",
    salesCount: 312,
    updatedAt: "2025-12-16T10:30:00+03:30",
    variants: [
      { id: "tarom-hashemi-1kg", sku: "TRM-1KG", weightLabel: "۱ کیلوگرم", weightValue: 1000, price: 82000, originalPrice: 90000, active: true, stock: 24, lowStockThreshold: 8, sortOrder: 0 },
      { id: "tarom-hashemi-5kg", sku: "TRM-5KG", weightLabel: "۵ کیلوگرم", weightValue: 5000, price: 331500, originalPrice: 365000, active: true, stock: 18, lowStockThreshold: 6, sortOrder: 1 },
      { id: "tarom-hashemi-10kg", sku: "TRM-10KG", weightLabel: "۱۰ کیلوگرم", weightValue: 10000, price: 645000, originalPrice: 695000, active: true, stock: 12, lowStockThreshold: 5, sortOrder: 2 },
    ],
  }),
  makeProduct({
    id: "hashemi-momtaz",
    name: "برنج هاشمی ممتاز",
    slug: "hashemi-momtaz",
    categorySlug: "rice",
    categoryLabel: "برنج هاشمی",
    description:
      "برنج هاشمی ممتاز گیلان، سورت‌شده و یکدست با ماندگاری عالی پس از پخت.",
    unit: "کیسه",
    manageStock: true,
    image: "/دسته بندی (4).png",
    qualityGrade: "ممتاز",
    salesCount: 268,
    updatedAt: "2025-12-15T14:20:00+03:30",
    variants: [
      { id: "hashemi-momtaz-5kg", sku: "HSH-5KG", weightLabel: "۵ کیلوگرم", weightValue: 5000, price: 324000, originalPrice: 350000, active: true, stock: 19, lowStockThreshold: 6, sortOrder: 0 },
      { id: "hashemi-momtaz-10kg", sku: "HSH-10KG", weightLabel: "۱۰ کیلوگرم", weightValue: 10000, price: 629000, originalPrice: 675000, active: true, stock: 16, lowStockThreshold: 5, sortOrder: 1 },
    ],
  }),
  makeProduct({
    id: "irani-grade-1",
    name: "برنج ایرانی درجه یک",
    slug: "irani-grade-1",
    categorySlug: "rice",
    categoryLabel: "برنج طارم",
    description:
      "پخت یکدست و عطر دلپذیر، انتخاب محبوب خانواده‌های ایرانی برای مصرف روزانه و مهمانی‌ها.",
    unit: "کیسه",
    manageStock: true,
    image: "/دسته بندی (2).png",
    qualityGrade: "درجه یک",
    salesCount: 241,
    updatedAt: "2025-12-14T11:05:00+03:30",
    variants: [
      { id: "irani-grade-1-1kg", sku: "IRN-1KG", weightLabel: "۱ کیلوگرم", weightValue: 1000, price: 72000, active: true, stock: 30, lowStockThreshold: 8, sortOrder: 0 },
      { id: "irani-grade-1-5kg", sku: "IRN-5KG", weightLabel: "۵ کیلوگرم", weightValue: 5000, price: 320000, active: true, stock: 22, lowStockThreshold: 6, sortOrder: 1 },
      { id: "irani-grade-1-10kg", sku: "IRN-10KG", weightLabel: "۱۰ کیلوگرم", weightValue: 10000, price: 615000, active: true, stock: 10, lowStockThreshold: 5, sortOrder: 2 },
    ],
  }),
  makeProduct({
    id: "sadri",
    name: "برنج صدری",
    slug: "sadri",
    categorySlug: "rice",
    categoryLabel: "برنج صدری",
    description:
      "دانه‌های کشیده، سفید و خوش‌عطر صدری مناسب سفره‌های مجلسی و پذیرایی ویژه.",
    unit: "کیسه",
    manageStock: true,
    image: "/دسته بندی (3).png",
    qualityGrade: "ممتاز",
    salesCount: 194,
    updatedAt: "2025-12-13T17:10:00+03:30",
    variants: [
      { id: "sadri-5kg", sku: "SDR-5KG", weightLabel: "۵ کیلوگرم", weightValue: 5000, price: 336000, originalPrice: 360000, active: true, stock: 5, lowStockThreshold: 8, sortOrder: 0 },
      { id: "sadri-10kg", sku: "SDR-10KG", weightLabel: "۱۰ کیلوگرم", weightValue: 10000, price: 652000, active: true, stock: 3, lowStockThreshold: 6, sortOrder: 1 },
    ],
  }),
  makeProduct({
    id: "fajr-classic",
    name: "برنج فجر",
    slug: "fajr",
    categorySlug: "rice",
    categoryLabel: "برنج فجر",
    description:
      "برنج فجر خوش‌پخت با قیمت اقتصادی، مناسب مصرف روزانه، رستوران‌ها و کترینگ‌ها.",
    unit: "کیسه",
    manageStock: true,
    image: "/دسته بندی (4).png",
    qualityGrade: "درجه یک",
    salesCount: 176,
    updatedAt: "2025-12-12T09:45:00+03:30",
    variants: [
      { id: "fajr-classic-5kg", sku: "FJR-5KG", weightLabel: "۵ کیلوگرم", weightValue: 5000, price: 112000, active: true, stock: 34, lowStockThreshold: 10, sortOrder: 0 },
      { id: "fajr-classic-10kg", sku: "FJR-10KG", weightLabel: "۱۰ کیلوگرم", weightValue: 10000, price: 215000, active: true, stock: 40, lowStockThreshold: 10, sortOrder: 1 },
    ],
  }),
  makeProduct({
    id: "smoked-momtaz",
    name: "برنج دودی ممتاز",
    slug: "smoked-momtaz",
    categorySlug: "rice",
    categoryLabel: "برنج دودی",
    description:
      "برنج دودی‌شده با روش سنتی و چوب درختان شمال برای طعمی اصیل و متفاوت.",
    unit: "کیسه",
    manageStock: true,
    image: "/دسته بندی (5).png",
    qualityGrade: "ممتاز",
    salesCount: 129,
    updatedAt: "2025-12-11T16:30:00+03:30",
    variants: [
      { id: "smoked-momtaz-1kg", sku: "SMK-1KG", weightLabel: "۱ کیلوگرم", weightValue: 1000, price: 89000, active: true, stock: 2, lowStockThreshold: 6, sortOrder: 0 },
      { id: "smoked-momtaz-5kg", sku: "SMK-5KG", weightLabel: "۵ کیلوگرم", weightValue: 5000, price: 365000, active: true, stock: 3, lowStockThreshold: 6, sortOrder: 1 },
    ],
  }),
  makeProduct({
    id: "sadri-domsiah-reserve",
    name: "برنج صدری دم‌سیاه ویژه",
    slug: "sadri-domsiah-reserve",
    categorySlug: "rice",
    categoryLabel: "برنج صدری",
    description: "محصول دست‌چین و محدود صدری دم‌سیاه با عطر استثنایی.",
    unit: "کیسه",
    manageStock: true,
    image: "/دسته بندی (3).png",
    qualityGrade: "ممتاز",
    salesCount: 112,
    updatedAt: "2025-12-10T12:00:00+03:30",
    variants: [
      { id: "sadri-domsiah-reserve-5kg", sku: "SDM-5KG", weightLabel: "۵ کیلوگرم", weightValue: 5000, price: 445000, active: true, stock: 0, lowStockThreshold: 5, sortOrder: 0 },
    ],
  }),
  makeProduct({
    id: "hashemi-royal",
    name: "برنج هاشمی رویال ۱۰ کیلویی",
    slug: "hashemi-royal",
    categorySlug: "rice",
    categoryLabel: "برنج هاشمی",
    description: "کیسه ۱۰ کیلویی هاشمی رویال سورت لیزری با ضمانت اصالت.",
    unit: "کیسه",
    manageStock: true,
    image: "/دسته بندی (2).png",
    qualityGrade: "ممتاز",
    salesCount: 98,
    updatedAt: "2025-12-09T10:15:00+03:30",
    variants: [
      { id: "hashemi-royal-10kg", sku: "HRY-10KG", weightLabel: "۱۰ کیلوگرم", weightValue: 10000, price: 485000, originalPrice: 520000, active: true, stock: 21, lowStockThreshold: 6, sortOrder: 0 },
    ],
  }),
  makeProduct({
    id: "hashemi-eco",
    name: "برنج هاشمی اقتصادی",
    slug: "hashemi-eco",
    categorySlug: "rice",
    categoryLabel: "برنج هاشمی",
    description: "ترکیب خوش‌پخت هاشمی مناسب سفارش‌های خانوادگی و اقتصادی.",
    unit: "کیسه",
    manageStock: true,
    image: "/دسته بندی (2).png",
    qualityGrade: "اقتصادی",
    salesCount: 84,
    updatedAt: "2025-12-07T08:50:00+03:30",
    variants: [
      { id: "hashemi-eco-10kg", sku: "HEC-10KG", weightLabel: "۱۰ کیلوگرم", weightValue: 10000, price: 248000, active: true, stock: 0, lowStockThreshold: 5, sortOrder: 0 },
    ],
  }),
  makeProduct({
    id: "saffron-negin",
    name: "زعفران نگین قائنات",
    slug: "saffron-negin",
    categorySlug: "saffron",
    categoryLabel: "زعفران",
    description: "زعفران نگین اتویی درجه یک با قدرت رنگ‌دهی و عطر بی‌نظیر.",
    unit: "مثقال",
    manageStock: true,
    image: "/saffron-negin.svg",
    qualityGrade: "درجه یک",
    salesCount: 156,
    updatedAt: "2025-12-06T13:15:00+03:30",
    variants: [
      { id: "saffron-negin-1m", sku: "SFR-1M", weightLabel: "۱ مثقال", weightValue: 5, price: 460000, active: true, stock: 19, lowStockThreshold: 5, sortOrder: 0 },
      { id: "saffron-negin-2m", sku: "SFR-2M", weightLabel: "۲ مثقال", weightValue: 10, price: 895000, active: true, stock: 10, lowStockThreshold: 4, sortOrder: 1 },
    ],
  }),
  makeProduct({
    id: "tea-black",
    name: "چای سیاه بهاره لاهیجان",
    slug: "tea-black",
    categorySlug: "tea",
    categoryLabel: "چای",
    description: "چای سیاه قلم دست‌چین بهاره بدون اسانس افزودنی.",
    unit: "بسته",
    manageStock: true,
    image: "/tea-black.svg",
    qualityGrade: "درجه یک",
    salesCount: 138,
    updatedAt: "2025-12-05T11:40:00+03:30",
    variants: [
      { id: "tea-black-500g", sku: "TEA-500G", weightLabel: "۵۰۰ گرم", weightValue: 500, price: 189000, active: true, stock: 26, lowStockThreshold: 8, sortOrder: 0 },
      { id: "tea-black-1kg", sku: "TEA-1KG", weightLabel: "۱ کیلوگرم", weightValue: 1000, price: 358000, active: true, stock: 15, lowStockThreshold: 5, sortOrder: 1 },
    ],
  }),
  makeProduct(
    {
      id: "tarom-mini",
      name: "برنج طارم بسته‌بندی ۱ کیلویی",
      slug: "tarom-mini",
      categorySlug: "rice",
      categoryLabel: "برنج طارم",
      description: "بسته‌بندی آزمایشی ۱ کیلویی برنج طارم برای تست کیفیت پخت.",
      unit: "بسته",
      manageStock: true,
      image: "/دسته بندی (1).png",
      qualityGrade: "درجه یک",
      salesCount: 64,
      updatedAt: "2025-12-03T15:00:00+03:30",
      variants: [
        { id: "tarom-mini-1kg", sku: "TMN-1KG", weightLabel: "۱ کیلوگرم", weightValue: 1000, price: 175000, active: true, stock: 19, lowStockThreshold: 5, sortOrder: 0 },
      ],
    },
    "draft",
  ),
];

function resolveCategoryLabel(slug: string): string {
  const fromStore = INITIAL_ADMIN_CATEGORIES.find((cat) => cat.slug === slug);
  if (fromStore) return fromStore.name;
  const byId = getAdminCategoryById(slug);
  if (byId) return byId.name;
  return slug;
}

/** Upgrades any pre-D12 localStorage product record lacking `variants[]`. */
function normalizeProduct(raw: AdminProduct): AdminProduct {
  if (Array.isArray(raw.variants) && raw.variants.length > 0) {
    return raw;
  }
  const fallbackVariant: ProductVariant = {
    id: `${raw.id}-default`,
    sku: raw.slug.toUpperCase().slice(0, 8),
    weightLabel: raw.weight || "۱۰ کیلوگرم",
    weightValue: 10000,
    price: raw.price || 0,
    originalPrice: raw.originalPrice,
    active: true,
    stock: raw.stock ?? 0,
    lowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD,
    sortOrder: 0,
  };
  return {
    ...raw,
    variants: [fallbackVariant],
  };
}

export function readAdminProducts(): AdminProduct[] {
  if (typeof window === "undefined") return INITIAL_ADMIN_PRODUCTS;
  try {
    const raw = window.localStorage.getItem(PRODUCTS_STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_PRODUCTS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as AdminProduct[]).map(normalizeProduct)
      : INITIAL_ADMIN_PRODUCTS;
  } catch {
    return INITIAL_ADMIN_PRODUCTS;
  }
}

let lastLocalProductsWriteAt = 0;
let writingFromLiveSync = false;

export function writeAdminProducts(items: AdminProduct[]) {
  if (typeof window === "undefined") return;
  if (!writingFromLiveSync) lastLocalProductsWriteAt = Date.now();
  try {
    window.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function getAdminProductById(id: string): AdminProduct | null {
  return readAdminProducts().find((item) => item.id === id || item.slug === id) ?? null;
}

/**
 * Live mode: the backend save is AWAITED and errors propagate to the form.
 * Previously this wrote an optimistic local product, toasted success, and
 * fire-and-forgot the API call; when the create failed (e.g. duplicate
 * SKU -> 500) the next backend sync overwrote localStorage with the real
 * (empty) list and the product silently vanished. Mock mode stays local.
 */
export async function createAdminProduct(
  input: AdminProductInput,
  categoryLabelOverride?: string,
): Promise<AdminProduct> {
  if (liveEnabled()) {
    const created = await liveCreateProduct(input);
    writeAdminProducts([
      created,
      ...readAdminProducts().filter((item) => item.id !== created.id),
    ]);
    return created;
  }
  const current = readAdminProducts();
  const slug = input.slug.trim().toLowerCase() || `product-${Date.now()}`;
  const cleanVariants = input.variants.map((v, idx) => ({
    ...v,
    sortOrder: idx,
    price: Math.round(v.price),
    originalPrice:
      v.originalPrice && v.originalPrice > 0 ? Math.round(v.originalPrice) : undefined,
    stock: Math.max(0, Math.round(v.stock)),
    lowStockThreshold: Math.max(0, Math.round(v.lowStockThreshold)),
  }));
  const derived = deriveProductAggregates(
    input.status,
    input.manageStock,
    cleanVariants,
  );
  const product: AdminProduct = {
    id: `${slug}-${Date.now().toString(36)}`,
    name: input.name.trim(),
    slug,
    categorySlug: input.categorySlug,
    categoryLabel: categoryLabelOverride ?? resolveCategoryLabel(input.categorySlug),
    description: input.description.trim(),
    longDescription: (input.longDescription ?? "").trim(),
    descriptionImage: input.descriptionImage ?? "",
    specs: input.specs ?? [],
    faqs: input.faqs ?? [],
    unit: input.unit || "کیسه",
    manageStock: input.manageStock,
    image: resolveProductImages(input)[0]?.url || "/دسته بندی (1).png",
    images: resolveProductImages(input),
    qualityGrade: input.qualityGrade || "درجه یک",
    salesCount: 0,
    updatedAt: new Date().toISOString(),
    variants: cleanVariants,
    ...derived,
  };

  writeAdminProducts([product, ...current]);
  return product;
}

export async function updateAdminProduct(
  id: string,
  input: AdminProductInput,
  categoryLabelOverride?: string,
): Promise<AdminProduct | null> {
  const current = readAdminProducts();
  const index = current.findIndex((item) => item.id === id);
  if (index === -1) return null;

  const prevProduct = current[index];

  if (liveEnabled()) {
    // Awaited like create: a failed save must reach the form as an error,
    // not a success toast followed by the product reverting/vanishing.
    const saved = isBackendId(id)
      ? await liveUpdateProduct(id, input, prevProduct)
      : await liveCreateProduct(input);
    writeAdminProducts(
      readAdminProducts().map((item) => (item.id === id ? saved : item)),
    );
    return saved;
  }

  const prevStockByVariantId = new Map(
    prevProduct.variants.map((v) => [v.id, v.stock]),
  );

  // Stock for existing variants stays strictly controlled by StockMovement (A05).
  // Newly added variants during edit may supply initial stock.
  const cleanVariants = input.variants.map((v, idx) => ({
    ...v,
    sortOrder: idx,
    price: Math.round(v.price),
    originalPrice:
      v.originalPrice && v.originalPrice > 0 ? Math.round(v.originalPrice) : undefined,
    stock: prevStockByVariantId.has(v.id)
      ? prevStockByVariantId.get(v.id)!
      : Math.max(0, Math.round(v.stock)),
    lowStockThreshold: Math.max(0, Math.round(v.lowStockThreshold)),
  }));

  const derived = deriveProductAggregates(
    input.status,
    input.manageStock,
    cleanVariants,
  );
  const updated: AdminProduct = {
    ...prevProduct,
    name: input.name.trim(),
    slug: input.slug.trim().toLowerCase() || prevProduct.slug,
    categorySlug: input.categorySlug,
    categoryLabel: categoryLabelOverride ?? resolveCategoryLabel(input.categorySlug),
    description: input.description.trim(),
    longDescription: (input.longDescription ?? prevProduct.longDescription ?? "").trim(),
    descriptionImage: input.descriptionImage ?? prevProduct.descriptionImage ?? "",
    specs: input.specs ?? prevProduct.specs ?? [],
    faqs: input.faqs ?? prevProduct.faqs ?? [],
    unit: input.unit || "کیسه",
    manageStock: input.manageStock,
    image: resolveProductImages(input, prevProduct)[0]?.url || prevProduct.image,
    images: resolveProductImages(input, prevProduct),
    qualityGrade: input.qualityGrade || prevProduct.qualityGrade,
    updatedAt: new Date().toISOString(),
    variants: cleanVariants,
    ...derived,
  };

  const next = [...current];
  next[index] = updated;
  writeAdminProducts(next);
  return updated;
}

export async function deleteAdminProduct(id: string): Promise<boolean> {
  const current = readAdminProducts();
  const next = current.filter((item) => item.id !== id);
  if (next.length === current.length) return false;
  if (liveEnabled() && isBackendId(id)) {
    // Awaited: only remove locally once the backend confirms (delete also
    // releases the variant SKUs server-side for reuse).
    await liveDeleteProduct(id);
  }
  writeAdminProducts(next);
  return true;
}

/**
 * Product & variant-level KPIs (D12): lowStock & outOfStock count active variants.
 */
export function getProductStats(items: readonly AdminProduct[]) {
  let lowStockVariants = 0;
  let outOfStockVariants = 0;
  let activeProducts = 0;

  for (const product of items) {
    if (product.status !== "draft") {
      activeProducts += 1;
    }
    const activeVars = product.variants.filter((v) => v.active);
    for (const v of activeVars) {
      if (v.stock <= 0) outOfStockVariants += 1;
      else if (v.stock <= v.lowStockThreshold) lowStockVariants += 1;
    }
  }

  return {
    total: items.length,
    active: activeProducts,
    lowStock: lowStockVariants,
    outOfStock: outOfStockVariants,
  };
}

function subscribe(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === PRODUCTS_STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

const SERVER_SNAPSHOT = JSON.stringify(INITIAL_ADMIN_PRODUCTS);

function getSnapshot(): string {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    return window.localStorage.getItem(PRODUCTS_STORAGE_KEY) ?? SERVER_SNAPSHOT;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

let lastLiveProductsSync = 0;
let liveProductsSyncInFlight = false;
let liveProductsSyncDone = false;
let liveProductsSyncError: string | null = null;

/** Live mode: refresh the shared product store from the backend catalog. */
function syncLiveProducts(onDone?: () => void) {
  if (!IS_LIVE_API) return;
  if (liveProductsSyncInFlight) return;
  if (Date.now() - lastLiveProductsSync < 30_000) {
    if (liveProductsSyncDone) onDone?.();
    return;
  }
  liveProductsSyncInFlight = true;
  const fetchStartedAt = Date.now();
  fetchLiveAdminProductsFull()
    .then((products) => {
      liveProductsSyncError = null;
      if (lastLocalProductsWriteAt > fetchStartedAt) {
        // A save landed while this fetch was in flight; its result is
        // stale and must not overwrite the just-saved product. Force the
        // next mount to refetch instead.
        lastLiveProductsSync = 0;
        return;
      }
      lastLiveProductsSync = Date.now();
      writingFromLiveSync = true;
      try {
        writeAdminProducts(products);
      } finally {
        writingFromLiveSync = false;
      }
    })
    .catch((error: unknown) => {
      // Backend unreachable: keep the last live snapshot, never sample —
      // but surface the failure so an error is not read as "no products".
      liveProductsSyncError =
        error instanceof Error && error.message
          ? error.message
          : "دریافت فهرست محصولات از سرور ناموفق بود.";
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(CHANGE_EVENT));
      }
    })
    .finally(() => {
      liveProductsSyncInFlight = false;
      liveProductsSyncDone = true;
      onDone?.();
    });
}

export function useAdminProducts(): {
  products: AdminProduct[];
  ready: boolean;
  syncError: string | null;
} {
  const [liveReady, setLiveReady] = useState(
    !IS_LIVE_API || liveProductsSyncDone,
  );
  useEffect(() => {
    syncLiveProducts(() => setLiveReady(true));
  }, []);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  // Live mode: no sample/stale products before the first backend sync.
  if (IS_LIVE_API && !liveReady) {
    return { products: [], ready: false, syncError: liveProductsSyncError };
  }
  try {
    const parsed = JSON.parse(raw) as AdminProduct[];
    return {
      products: Array.isArray(parsed)
        ? parsed.map(normalizeProduct)
        : IS_LIVE_API
          ? []
          : INITIAL_ADMIN_PRODUCTS,
      ready: true,
      syncError: liveProductsSyncError,
    };
  } catch {
    return {
      products: IS_LIVE_API ? [] : INITIAL_ADMIN_PRODUCTS,
      ready: true,
      syncError: liveProductsSyncError,
    };
  }
}
