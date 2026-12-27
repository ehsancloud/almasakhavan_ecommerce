"use client";

/**
 * LIVE MUTATIONS — write side of `NEXT_PUBLIC_API_MODE=live`.
 *
 * Stores keep their synchronous optimistic localStorage behaviour (mock mode
 * is untouched); in live mode they additionally call the helpers here, then
 * reconcile the local entry with the backend entity (real id/code) or resync
 * the list. Server-originated list syncs are wrapped in
 * `withLiveSyncSuppressed` so a refresh never echoes back as a mutation.
 */
import { apiRequest } from "@/api/client";
import { isTestRecord } from "@/lib/customers/customer-counts";
import { IS_LIVE_API } from "@/config/env";
import type { BlogPost } from "@/data/blog";
import { mapBackendPublicBlogPost } from "@/lib/blog-live";
import type {
  AdminCategory,
  AdminCategoryInput,
  AdminProduct,
  AdminProductImage,
  AdminProductInput,
} from "@/lib/admin/catalog-types";
import type {
  AdminCustomer,
  AdminCustomerInput,
  AdminOrderStatus,
} from "@/lib/admin/crm-types";
import type {
  AdminBannerItem,
  EditablePageGroup,
  PanelAdminRecord,
  SocialLinkItem,
} from "@/lib/admin/settings-store";
import type {
  AdminBlogCategory,
  AdminBlogPost,
  AdminBlogPostInput,
  AdminDiscount,
  AdminDiscountInput,
  AdminTicket,
  AdminTicketCreateInput,
  AdminTicketStatus,
} from "@/lib/admin/stage4-types";
import type {
  InStoreCheck,
  InStoreCustomer,
  InStoreInvoice,
  InStorePayment,
  Supplier,
  WholesalePurchase,
} from "@/lib/in-store/types";
import {
  mapBackendAdminOrder,
  mapBackendAdminProduct,
  resolveMediaUrl,
} from "@/lib/live-api";
import type { DemoOrder } from "@/lib/orders";
import { mapBackendAccountOrder } from "@/lib/live-api";
import type { ProductReviewRecord } from "@/lib/reviews/store";
import type { ShippingMethodRecord } from "@/lib/shipping/store";
import type {
  WholesaleRequest,
  WholesaleRequestInput,
  WholesaleRequestStatus,
} from "@/lib/wholesale/store";

type Json = Record<string, unknown>;

function asArray(value: unknown): Json[] {
  if (Array.isArray(value)) return value as Json[];
  if (value && typeof value === "object") {
    const data = (value as Json).data;
    if (Array.isArray(data)) return data as Json[];
    const items = (value as Json).items;
    if (Array.isArray(items)) return items as Json[];
  }
  return [];
}
function num(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}
function str(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}
function bool(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/* ------------------------------------------------------------------ */
/* Suppression + fire-and-forget                                       */
/* ------------------------------------------------------------------ */

let suppressDepth = 0;
export function isLiveSyncSuppressed(): boolean {
  return suppressDepth > 0;
}
export function withLiveSyncSuppressed<T>(fn: () => T): T {
  suppressDepth += 1;
  try {
    return fn();
  } finally {
    suppressDepth -= 1;
  }
}

/** Runs a live mutation; failures are logged, never break the optimistic UI. */
export function fireLive(label: string, work: Promise<unknown>): void {
  if (!IS_LIVE_API) return;
  work.catch((error) => {
    console.error(`[live-api] ${label} failed`, error);
  });
}

export const liveEnabled = (): boolean => IS_LIVE_API && !isLiveSyncSuppressed();

/** Backend cuid-ish ids vs local mock ids (`cat-…`, `dsc-…`, `chk-…`). */
export function isBackendId(id: string): boolean {
  return /^[a-z0-9]{20,}$/i.test(id) && !id.includes("-");
}

/* ------------------------------------------------------------------ */
/* Jalali <-> ISO (discount / banner dates are Jalali strings in UI)   */
/* ------------------------------------------------------------------ */

function toEnglishDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/** Jalali Y/M/D -> Gregorian Date (jalaali algorithm, arithmetic calendar). */
export function jalaliToIso(value: string): string | undefined {
  const parts = toEnglishDigits(value).match(/(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (!parts) return undefined;
  const jy = Number(parts[1]);
  const jm = Number(parts[2]);
  const jd = Number(parts[3]);
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
    2192, 2262, 2324, 2394, 2456, 3178,
  ];
  const div = (a: number, b: number) => Math.trunc(a / b);
  const mod = (a: number, b: number) => a - div(a, b) * b;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jump = 0;
  for (let i = 1; i < breaks.length; i += 1) {
    const jmBreak = breaks[i];
    jump = jmBreak - jp;
    if (jy < jmBreak) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jmBreak;
  }
  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  void leap;
  const dayOfYear = (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  const date = new Date(Date.UTC(gy, 2, march + dayOfYear));
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function isoToJalali(value: unknown): string {
  const raw = str(value);
  if (!raw) return "";
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("fa-IR-u-nu-latn", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "Asia/Tehran",
    })
      .format(date)
      .replace(/-/g, "/");
  } catch {
    return raw.slice(0, 10);
  }
}

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

const QUALITY_TO_BACKEND: Record<string, string> = {
  "درجه یک": "GRADE_1",
  "درجه دو": "GRADE_2",
  ممتاز: "GRADE_1",
  اقتصادی: "ECONOMY",
};

function productPayload(
  input: AdminProductInput,
  previous?: AdminProduct | null,
  includeImages = false,
): Json {
  const variants: Json[] = input.variants.map((v, idx) => ({
    ...(previous && isBackendId(v.id) ? { id: v.id } : {}),
    // Title is the display label; grams are the pack weight. Both are
    // stored now — sending only weightKg dropped the admin's title.
    title: v.weightLabel.trim() || undefined,
    weightGrams: Math.max(1, Math.round(v.weightValue) || 1000),
    weightKg: Math.max(1, Math.round(v.weightValue / 1000) || 1),
    sku: v.sku || undefined,
    price: Math.round(v.price),
    compareAtPrice: v.originalPrice ? Math.round(v.originalPrice) : null,
    stock: Math.max(0, Math.round(v.stock)),
    lowStockThreshold: Math.round(v.lowStockThreshold),
    active: v.active,
    isDefault: idx === 0,
  }));
  // Variants removed in the form: backend has no variant delete, deactivate.
  if (previous) {
    for (const old of previous.variants) {
      if (isBackendId(old.id) && !input.variants.some((v) => v.id === old.id)) {
        variants.push({ id: old.id, active: false });
      }
    }
  }
  // Images are NOT part of the update payload: the product PATCH ignores
  // them, and a replace-style payload could wipe the gallery. Existing
  // products sync images through the dedicated image endpoints below
  // (POST/DELETE .../images, PATCH .../images/order). Only create seeds
  // the gallery inline (backend create maps array order to sortOrder,
  // first = primary), and only with http(s) urls — mock uploads are
  // data: urls, which syncLiveProductImages posts afterwards instead.
  const seedImages = includeImages
    ? (input.images ?? (input.image ? [{ url: input.image }] : []))
        .filter((item) => /^https?:\/\//i.test(item.url?.trim() ?? ""))
        .slice(0, 10)
        .map((item, index) => ({
          url: item.url.trim(),
          ...(item.thumbUrl ? { thumbUrl: item.thumbUrl } : {}),
          ...(item.alt ? { alt: item.alt } : {}),
          sortOrder: index,
        }))
    : [];
  return {
    name: input.name.trim(),
    slug: input.slug.trim().toLowerCase() || undefined,
    description: input.description.trim(),
    longDescription: (input.longDescription ?? "").trim(),
    // Only real uploaded urls persist; mock data: urls clear to null.
    descriptionImage:
      input.descriptionImage && /^https?:\/\//i.test(input.descriptionImage.trim())
        ? input.descriptionImage.trim()
        : null,
    specs: (input.specs ?? [])
      .map((s) => ({ key: s.key.trim(), value: s.value.trim() }))
      .filter((s) => s.key && s.value),
    // Replace-on-save like specs; empty array clears the FAQ tab.
    faqs: (input.faqs ?? [])
      .map((row) => ({ question: row.question.trim(), answer: row.answer.trim() }))
      .filter((row) => row.question && row.answer),
    categoryId: input.categorySlug,
    status: input.status === "active" ? "ACTIVE" : "DRAFT",
    qualityGrade: QUALITY_TO_BACKEND[input.qualityGrade] ?? "GRADE_1",
    manageStock: input.manageStock,
    saleUnit: input.unit || "bag",
    variants,
    ...(seedImages.length > 0 ? { images: seedImages } : {}),
  };
}

/**
 * Syncs the ordered gallery of an existing backend product:
 * removed rows -> DELETE /admin/products/:id/images/:imageId,
 * new rows -> POST /admin/products/:id/images {url, thumbUrl?, alt?, sortOrder},
 * final order -> PATCH /admin/products/:id/images/order {imageIds}
 * (sortOrder = index, first image is primary).
 *
 * Best-effort per step (logged, never throws) so a rejected upload —
 * e.g. a mock data: url the backend validation refuses — cannot break
 * product save reconciliation. Returns the desired list with backend
 * ids filled in where known. Alt-text edits on already-saved rows have
 * no endpoint and are kept locally only.
 */
export async function syncLiveProductImages(
  productId: string,
  desiredInput: AdminProductImage[],
  previousImages: AdminProductImage[],
  options?: { strict?: boolean },
): Promise<AdminProductImage[]> {
  const failures: unknown[] = [];
  const desired = desiredInput
    .filter((item) => item.url?.trim())
    .slice(0, 10)
    .map((item, index) => ({ ...item, url: item.url.trim(), sortOrder: index }));
  const base = `/api/v1/admin/products/${encodeURIComponent(productId)}/images`;

  // Match desired rows to saved rows by id first, then by url (create
  // flow: inline-seeded rows come back with ids but desired has none).
  const unmatchedPrevious = [...previousImages];
  const matchedIdByIndex = new Map<number, string>();
  desired.forEach((item, index) => {
    const byId = item.id
      ? unmatchedPrevious.findIndex((row) => row.id === item.id)
      : -1;
    const matchIndex =
      byId >= 0
        ? byId
        : unmatchedPrevious.findIndex(
            // Canonical compare: created rows come back normalized
            // (/media/<key>) while desired still holds the raw upload
            // url (http://localhost:9000/almas-akhavan/<key>). Exact
            // string match missed, so sync deleted every inline-seeded
            // image (storage cleanup removed the objects) and re-added
            // rows pointing at deleted files.
            (row) => resolveMediaUrl(row.url) === resolveMediaUrl(item.url),
          );
    if (matchIndex >= 0) {
      const [row] = unmatchedPrevious.splice(matchIndex, 1);
      if (row.id) matchedIdByIndex.set(index, row.id);
    }
  });

  for (const removed of unmatchedPrevious) {
    if (!removed.id) continue;
    try {
      await apiRequest(`${base}/${encodeURIComponent(removed.id)}`, {
        method: "DELETE",
      });
    } catch (error) {
      console.error("[live-api] product image delete failed", error);
      failures.push(error);
    }
  }

  const finalImages: AdminProductImage[] = [];
  for (let index = 0; index < desired.length; index += 1) {
    const item = desired[index];
    const knownId = matchedIdByIndex.get(index);
    if (knownId) {
      finalImages.push({ ...item, id: knownId });
      continue;
    }
    try {
      const res = await apiRequest<Json>(base, {
        method: "POST",
        body: {
          url: item.url,
          ...(item.thumbUrl ? { thumbUrl: item.thumbUrl } : {}),
          ...(item.alt ? { alt: item.alt } : {}),
          sortOrder: index,
        },
      });
      const createdId =
        (typeof res?.id === "string" && res.id) ||
        (typeof (res?.image as Json)?.id === "string" &&
          ((res.image as Json).id as string)) ||
        (typeof (res?.data as Json)?.id === "string" &&
          ((res.data as Json).id as string)) ||
        undefined;
      finalImages.push({ ...item, id: createdId });
    } catch (error) {
      console.error("[live-api] product image create failed", error);
      failures.push(error);
      finalImages.push(item);
    }
  }

  const imageIds = finalImages
    .map((item) => item.id)
    .filter((id): id is string => Boolean(id));
  if (imageIds.length > 0) {
    try {
      await apiRequest(`${base}/order`, {
        method: "PATCH",
        body: { imageIds },
      });
    } catch (error) {
      console.error("[live-api] product image order failed", error);
      failures.push(error);
    }
  }
  if (options?.strict && failures.length > 0) {
    throw failures[0] instanceof Error
      ? failures[0]
      : new Error("ذخیره تصاویر محصول ناموفق بود.");
  }
  return finalImages;
}

export async function liveCreateProduct(
  input: AdminProductInput,
): Promise<AdminProduct> {
  const res = await apiRequest<Json>("/api/v1/admin/products", {
    method: "POST",
    body: productPayload(input, null, true),
  });
  const created = mapBackendAdminProduct(res);
  if (!input.images) return created;
  const images = isBackendId(created.id)
    ? await syncLiveProductImages(created.id, input.images, created.images ?? [])
    : input.images;
  return { ...created, images, image: images[0]?.url ?? created.image };
}

export async function liveUpdateProduct(
  id: string,
  input: AdminProductInput,
  previous?: AdminProduct | null,
): Promise<AdminProduct> {
  const res = await apiRequest<Json>(
    `/api/v1/admin/products/${encodeURIComponent(id)}`,
    { method: "PATCH", body: productPayload(input, previous) },
  );
  const saved = mapBackendAdminProduct(res);
  // No images in the input = leave the stored gallery exactly as-is.
  if (!input.images) return saved;
  const previousImages =
    previous?.images && previous.images.length > 0
      ? previous.images
      : (saved.images ?? []);
  const images = await syncLiveProductImages(id, input.images, previousImages);
  return { ...saved, images, image: images[0]?.url ?? saved.image };
}

export async function liveDeleteProduct(id: string): Promise<void> {
  await apiRequest(`/api/v1/admin/products/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/** Admin list (includes drafts); falls back to the public catalog. */
export async function fetchLiveAdminProductsFull(): Promise<AdminProduct[]> {
  try {
    const res = await apiRequest<unknown>("/api/v1/admin/products", {
      query: { limit: 100 },
    });
    return asArray(res).map(mapBackendAdminProduct);
  } catch {
    const res = await apiRequest<unknown>("/api/v1/products", {
      query: { limit: 100 },
    });
    return asArray(res).map(mapBackendAdminProduct);
  }
}

export async function liveAdjustInventory(
  variantId: string,
  delta: number,
  reason: string,
): Promise<void> {
  await apiRequest("/api/v1/admin/inventory/adjustments", {
    method: "POST",
    body: { variantId, delta, reason: reason || "تعدیل دستی موجودی" },
  });
}

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export function mapBackendCategory(raw: Json): AdminCategory {
  return {
    id: str(raw.id),
    name: str(raw.name),
    slug: str(raw.slug),
    parentId: null,
    productCount: num(
      raw.productCount ??
        raw.productCounts ??
        (raw._count as Json)?.products,
    ),
    status: str(raw.status, "ACTIVE") === "ACTIVE" ? "active" : "inactive",
    description: str(raw.description),
    createdAt: str(raw.createdAt, new Date().toISOString()),
  };
}

export async function fetchLiveAdminCategories(): Promise<AdminCategory[]> {
  const res = await apiRequest<unknown>("/api/v1/admin/categories", {
    query: { limit: 100 },
  });
  const rows = asArray(res);
  const categories = rows.map(mapBackendCategory);
  // The admin endpoint may omit productCount; derive it from the live
  // product list (by category slug) instead of showing 0/sample counts.
  const missingCount = rows.some(
    (row) =>
      row.productCount === undefined &&
      row.productCounts === undefined &&
      (row._count as Json | undefined)?.products === undefined,
  );
  if (missingCount) {
    // The admin categories endpoint omits counts; the public categories
    // endpoint reports productCount per category — use it as the source
    // of truth instead of showing 0/sample counts in the admin list.
    try {
      const publicRes = await apiRequest<unknown>("/api/v1/categories", {
        query: { limit: 100 },
      });
      const counts = new Map<string, number>();
      for (const row of asArray(publicRes)) {
        const count = num(
          row.productCount ??
            row.productCounts ??
            (row._count as Json | undefined)?.products,
        );
        const slug = str(row.slug);
        const id = str(row.id);
        if (slug) counts.set(slug, count);
        if (id) counts.set(id, count);
      }
      if (counts.size > 0) {
        for (const category of categories) {
          category.productCount =
            counts.get(category.slug) ?? counts.get(category.id) ?? 0;
        }
        return categories;
      }
    } catch {
      // Fall through to deriving counts from the product list.
    }
    try {
      const productsRes = await apiRequest<unknown>("/api/v1/products", {
        query: { limit: 100 },
      });
      const counts = new Map<string, number>();
      for (const product of asArray(productsRes)) {
        const slug = str(
          product.categorySlug,
          str((product.category as Json)?.slug),
        );
        if (slug) counts.set(slug, (counts.get(slug) ?? 0) + 1);
      }
      for (const category of categories) {
        category.productCount = counts.get(category.slug) ?? 0;
      }
    } catch {
      // Keep backend-provided counts (0) when products cannot load.
    }
  }
  return categories;
}

function categoryPayload(input: AdminCategoryInput): Json {
  return {
    name: input.name.trim(),
    slug: input.slug.trim().toLowerCase() || undefined,
    status: input.status === "active" ? "ACTIVE" : "INACTIVE",
  };
}

export async function liveCreateCategory(
  input: AdminCategoryInput,
): Promise<AdminCategory> {
  const res = await apiRequest<Json>("/api/v1/admin/categories", {
    method: "POST",
    body: categoryPayload(input),
  });
  return mapBackendCategory(res);
}
export async function liveUpdateCategory(
  id: string,
  input: AdminCategoryInput,
): Promise<AdminCategory> {
  const res = await apiRequest<Json>(
    `/api/v1/admin/categories/${encodeURIComponent(id)}`,
    { method: "PATCH", body: categoryPayload(input) },
  );
  return mapBackendCategory(res);
}
export async function liveDeleteCategory(id: string): Promise<void> {
  await apiRequest(`/api/v1/admin/categories/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

const ORDER_STATUS_TO_BACKEND: Record<AdminOrderStatus, string> = {
  pending_review: "PENDING_REVIEW",
  paid: "PAID",
  processing: "PROCESSING",
  delivered: "DELIVERED",
  completed: "COMPLETED",
};

export async function liveUpdateOrderStatus(
  code: string,
  status: AdminOrderStatus,
): Promise<void> {
  await apiRequest(
    `/api/v1/admin/orders/${encodeURIComponent(code.replace(/^#+/, ""))}/status`,
    { method: "PATCH", body: { status: ORDER_STATUS_TO_BACKEND[status] } },
  );
}

export async function liveEditOrder(
  code: string,
  patch: {
    status: AdminOrderStatus;
    shippingCost: number;
    discount: number;
    internalNote: string;
    shippingAddress: string;
  },
): Promise<void> {
  await apiRequest(
    `/api/v1/admin/orders/${encodeURIComponent(code.replace(/^#+/, ""))}`,
    {
      method: "PATCH",
      body: {
        note: patch.internalNote || undefined,
        shippingCost: Math.round(patch.shippingCost),
        discountTotal: Math.round(patch.discount),
      },
    },
  );
  await liveUpdateOrderStatus(code, patch.status);
}

export { mapBackendAdminOrder };

/* ------------------------------------------------------------------ */
/* Coupons / discounts                                                 */
/* ------------------------------------------------------------------ */

export function mapBackendCoupon(raw: Json): AdminDiscount {
  const typeRaw = str(raw.type);
  const statusRaw = str(raw.status, "ACTIVE");
  return {
    id: str(raw.id),
    title: str(raw.title),
    code: str(raw.code),
    type:
      typeRaw === "FREE_SHIPPING"
        ? "free_shipping"
        : typeRaw === "FIXED"
          ? "fixed"
          : "percentage",
    value: num(raw.value),
    minOrderAmount: num(raw.minOrderAmount),
    usageLimit: raw.maxUses == null ? null : num(raw.maxUses),
    usedCount: num(raw.usedCount),
    startDate: isoToJalali(raw.startsAt),
    endDate: isoToJalali(raw.endsAt),
    oncePerCustomer: bool(raw.oncePerCustomer),
    status:
      statusRaw === "ACTIVE"
        ? "active"
        : statusRaw === "EXPIRED"
          ? "expired"
          : "inactive",
  };
}

export async function fetchLiveCoupons(): Promise<AdminDiscount[]> {
  const res = await apiRequest<unknown>("/api/v1/admin/coupons", {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendCoupon);
}

function couponPayload(input: AdminDiscountInput): Json {
  return {
    title: input.title.trim(),
    code: input.code.trim().toUpperCase(),
    type:
      input.type === "percentage"
        ? "PERCENT"
        : input.type === "fixed"
          ? "FIXED"
          : "FREE_SHIPPING",
    value: input.type === "free_shipping" ? 0 : Math.round(input.value),
    minOrderAmount: Math.round(input.minOrderAmount),
    maxUses: input.usageLimit,
    startsAt: jalaliToIso(input.startDate) ?? null,
    endsAt: jalaliToIso(input.endDate) ?? null,
    oncePerCustomer: input.oncePerCustomer,
    status:
      input.status === "active"
        ? "ACTIVE"
        : input.status === "expired"
          ? "EXPIRED"
          : "DISABLED",
  };
}

export async function liveCreateCoupon(
  input: AdminDiscountInput,
): Promise<AdminDiscount> {
  const res = await apiRequest<Json>("/api/v1/admin/coupons", {
    method: "POST",
    body: couponPayload(input),
  });
  return mapBackendCoupon(res);
}
export async function liveUpdateCoupon(
  id: string,
  input: AdminDiscountInput,
): Promise<AdminDiscount> {
  const res = await apiRequest<Json>(
    `/api/v1/admin/coupons/${encodeURIComponent(id)}`,
    { method: "PATCH", body: couponPayload(input) },
  );
  return mapBackendCoupon(res);
}
export async function liveDeleteCoupon(id: string): Promise<void> {
  await apiRequest(`/api/v1/admin/coupons/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/* ------------------------------------------------------------------ */
/* Blog (admin + public)                                               */
/* ------------------------------------------------------------------ */

const BLOG_CATEGORY_LABELS: Record<AdminBlogCategory, string> = {
  buying_guide: "راهنمای خرید",
  tutorial: "آموزشی",
  knowledge: "دانستنی‌ها",
};

function blogCategoryFromSlug(slug: string): AdminBlogCategory {
  if (slug.includes("tutorial") || slug.includes("storage")) return "tutorial";
  if (slug.includes("knowledge") || slug.includes("health")) return "knowledge";
  return "buying_guide";
}

export function mapBackendBlogPost(raw: Json): AdminBlogPost {
  const category = (raw.category as Json) ?? {};
  return {
    id: str(raw.id),
    title: str(raw.title),
    slug: str(raw.slug),
    category: blogCategoryFromSlug(str(raw.categorySlug, str(category.slug))),
    author: str(raw.authorName, str(raw.author, "مدیر محتوا")),
    content: str(raw.bodyHtml, str(raw.content)),
    image: resolveMediaUrl(raw.featuredImage ?? raw.image) ?? "/وبلاگ.jpeg",
    views: num(raw.viewCount ?? raw.views),
    status: str(raw.status) === "PUBLISHED" ? "published" : "draft",
    publishedAt: str(
      raw.publishedAt,
      str(raw.createdAt, new Date().toISOString()),
    ),
  };
}

export async function fetchLiveAdminBlogPosts(): Promise<AdminBlogPost[]> {
  const res = await apiRequest<unknown>("/api/v1/admin/blog", {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendBlogPost);
}

let blogCategoryCache: Json[] | null = null;
async function resolveBlogCategoryId(
  category: AdminBlogCategory,
): Promise<string | undefined> {
  try {
    if (!blogCategoryCache) {
      const res = await apiRequest<unknown>("/api/v1/admin/blog-categories", {
        query: { limit: 100 },
      });
      blogCategoryCache = asArray(res);
    }
    const match = blogCategoryCache.find(
      (c) =>
        str(c.slug).includes(category) ||
        str(c.name) === BLOG_CATEGORY_LABELS[category],
    );
    if (match) return str(match.id);
    const created = await apiRequest<Json>("/api/v1/admin/blog-categories", {
      method: "POST",
      body: { name: BLOG_CATEGORY_LABELS[category], slug: category },
    });
    blogCategoryCache = [...blogCategoryCache, created];
    return str(created.id) || undefined;
  } catch {
    return undefined;
  }
}

async function blogPayload(
  input: AdminBlogPostInput,
  authorName?: string,
): Promise<Json> {
  const bodyHtml = /<[a-z][\s\S]*>/i.test(input.content)
    ? input.content
    : input.content
        .split(/\n{2,}/)
        .map((p) => `<p>${p.trim()}</p>`)
        .join("");
  return {
    title: input.title.trim(),
    slug: input.slug.trim().toLowerCase() || undefined,
    bodyHtml,
    excerpt: input.content.replace(/<[^>]+>/g, "").slice(0, 200),
    featuredImage:
      input.image && /^https?:\/\//i.test(input.image) ? input.image : undefined,
    authorName,
    categoryId: await resolveBlogCategoryId(input.category),
    status: input.status === "published" ? "PUBLISHED" : "DRAFT",
  };
}

export async function liveCreateBlogPost(
  input: AdminBlogPostInput,
  authorName: string,
): Promise<AdminBlogPost> {
  const res = await apiRequest<Json>("/api/v1/admin/blog", {
    method: "POST",
    body: await blogPayload(input, authorName),
  });
  return mapBackendBlogPost(res);
}
export async function liveUpdateBlogPost(
  id: string,
  input: AdminBlogPostInput,
): Promise<AdminBlogPost> {
  const res = await apiRequest<Json>(
    `/api/v1/admin/blog/${encodeURIComponent(id)}`,
    { method: "PATCH", body: await blogPayload(input) },
  );
  return mapBackendBlogPost(res);
}
export async function liveDeleteBlogPost(id: string): Promise<void> {
  await apiRequest(`/api/v1/admin/blog/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export { mapBackendPublicBlogPost };

export async function fetchLiveBlogPosts(): Promise<BlogPost[]> {
  const res = await apiRequest<unknown>("/api/v1/blog", {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendPublicBlogPost);
}

export async function fetchLiveBlogPost(
  slug: string,
): Promise<BlogPost | null> {
  try {
    const res = await apiRequest<Json>(
      `/api/v1/blog/${encodeURIComponent(slug)}`,
    );
    return res ? mapBackendPublicBlogPost(res) : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Customers (admin)                                                   */
/* ------------------------------------------------------------------ */

export function mapBackendCustomer(raw: Json): AdminCustomer {
  const address = (raw.defaultAddress as Json) ?? {};
  const statusRaw = str(raw.status, "ACTIVE");
  return {
    id: str(raw.id),
    fullName: str(raw.fullName),
    mobile: str(raw.mobile),
    email: str(raw.email),
    joinedAt: str(raw.createdAt, new Date().toISOString()),
    orderCount: num(raw.orderCount),
    totalSpent: num(raw.totalSpent ?? raw.balance),
    lastOrderAt: str(raw.lastOrderAt) || null,
    status: statusRaw === "ACTIVE" ? "active" : "blocked",
    address: {
      province: str(address.province),
      city: str(address.city),
      street: str(address.fullAddress),
      postalCode: str(address.postalCode),
    },
  };
}

export async function fetchLiveAdminCustomers(): Promise<AdminCustomer[]> {
  const res = await apiRequest<unknown>("/api/v1/admin/customers", {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendCustomer);
}

export async function liveUpdateCustomer(
  id: string,
  input: AdminCustomerInput,
): Promise<void> {
  await apiRequest(`/api/v1/admin/customers/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: {
      fullName: input.fullName.trim(),
      email: input.email.trim() || null,
      status: input.status === "active" ? "ACTIVE" : "BLOCKED",
    },
  });
}

/** Soft-delete (status DELETED + deletedAt, sessions revoked server-side). */
export async function liveDeleteCustomer(id: string): Promise<void> {
  await apiRequest(`/api/v1/admin/customers/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function liveRestoreCustomer(id: string): Promise<void> {
  await apiRequest(
    `/api/v1/admin/customers/${encodeURIComponent(id)}/restore`,
    { method: "POST" },
  );
}

/** No admin "create customer" endpoint: closest live record is a POS party. */
export async function liveCreateCustomerParty(
  input: AdminCustomerInput,
): Promise<void> {
  await apiRequest("/api/v1/in-store/parties", {
    method: "POST",
    body: {
      type: "CUSTOMER",
      name: input.fullName.trim(),
      mobile: input.mobile.trim(),
      address: [input.province, input.city, input.street]
        .filter(Boolean)
        .join("، "),
      isActive: input.status === "active",
    },
  });
}

/* ------------------------------------------------------------------ */
/* Tickets                                                             */
/* ------------------------------------------------------------------ */

const TICKET_STATUS_FROM_BACKEND: Record<string, AdminTicketStatus> = {
  IN_REVIEW: "pending_review",
  ANSWERED: "answered",
  COMPLETED: "completed",
  CLOSED: "completed",
};
const TICKET_STATUS_TO_BACKEND: Record<AdminTicketStatus, string> = {
  pending_review: "IN_REVIEW",
  answered: "ANSWERED",
  completed: "COMPLETED",
};
const TICKET_DEPARTMENT_FROM_BACKEND: Record<string, AdminTicket["department"]> =
  {
    ORDERS: "orders",
    PRODUCTS: "products",
    SHIPPING: "shipping",
    PAYMENT: "payments",
    OTHER: "orders",
  };
const TICKET_DEPARTMENT_TO_BACKEND: Record<string, string> = {
  orders: "ORDERS",
  products: "PRODUCTS",
  shipping: "SHIPPING",
  payments: "PAYMENT",
};

export function mapBackendTicket(raw: Json): AdminTicket {
  const customer = (raw.customer as Json) ?? {};
  const messages = asArray(raw.messages).map((m) => ({
    id: str(m.id),
    senderRole:
      str(m.authorType) === "ADMIN"
        ? ("support" as const)
        : ("customer" as const),
    senderName:
      str(m.authorType) === "ADMIN"
        ? "پشتیبانی"
        : str(raw.customerName, str(customer.fullName, "مشتری")),
    body: str(m.body),
    sentAtLabel: isoToJalali(m.createdAt),
  }));
  return {
    code: str(raw.code, str(raw.number, str(raw.id))).replace(/^#/, ""),
    subject: str(raw.subject),
    customerId: str(raw.customerId, str(customer.id)) || null,
    customerName: str(raw.customerName, str(customer.fullName, "مشتری")),
    customerMobile: str(raw.customerMobile, str(customer.mobile)) || undefined,
    department:
      TICKET_DEPARTMENT_FROM_BACKEND[str(raw.section)] ?? "orders",
    priority: (str(raw.priority, "NORMAL").toLowerCase() ||
      "normal") as AdminTicket["priority"],
    status: TICKET_STATUS_FROM_BACKEND[str(raw.status)] ?? "pending_review",
    lastMessageLabel: isoToJalali(raw.updatedAt ?? raw.createdAt),
    createdAt: str(raw.createdAt, new Date().toISOString()),
    messages,
  };
}

export async function fetchLiveTickets(): Promise<AdminTicket[]> {
  try {
    const res = await apiRequest<unknown>("/api/v1/admin/tickets", {
      query: { limit: 100 },
    });
    return asArray(res).map(mapBackendTicket);
  } catch {
    const res = await apiRequest<unknown>("/api/v1/me/tickets", {
      query: { limit: 100 },
    });
    let profile: { fullName?: string; mobile?: string } = {};
    try {
      profile = JSON.parse(
        window.localStorage.getItem("almasakhavan_live_profile_v1") ?? "{}",
      ) as typeof profile;
    } catch { /* ignore */ }
    return asArray(res).map((raw) =>
      mapBackendTicket({
        ...raw,
        customerName: profile.fullName,
        customerMobile: profile.mobile,
      }),
    );
  }
}

export async function liveAdminTicketReply(
  code: string,
  body: string,
): Promise<void> {
  await apiRequest(
    `/api/v1/admin/tickets/${encodeURIComponent(code)}/messages`,
    { method: "POST", body: { body } },
  );
}
export async function liveCustomerTicketReply(
  code: string,
  body: string,
): Promise<void> {
  await apiRequest(`/api/v1/me/tickets/${encodeURIComponent(code)}/messages`, {
    method: "POST",
    body: { body },
  });
}
export async function liveUpdateTicketStatus(
  code: string,
  status: AdminTicketStatus,
): Promise<void> {
  await apiRequest(`/api/v1/admin/tickets/${encodeURIComponent(code)}`, {
    method: "PATCH",
    body: { status: TICKET_STATUS_TO_BACKEND[status] },
  });
}

/** Customer-session ticket creation (admin panel has no create endpoint). */
export async function liveCreateTicket(
  input: AdminTicketCreateInput,
): Promise<AdminTicket> {
  const res = await apiRequest<Json>("/api/v1/me/tickets", {
    method: "POST",
    body: {
      subject: input.subject.trim(),
      message: input.message.trim(),
      section: TICKET_DEPARTMENT_TO_BACKEND[input.department] ?? "OTHER",
      priority: input.priority.toUpperCase(),
    },
  });
  return mapBackendTicket({
    ...res,
    customerName: input.customerName,
    customerMobile: input.customerMobile,
  });
}

/* ------------------------------------------------------------------ */
/* Reviews                                                             */
/* ------------------------------------------------------------------ */

export function mapBackendReview(raw: Json): ProductReviewRecord {
  const statusRaw = str(raw.status, "PENDING");
  return {
    id: str(raw.id),
    productId: str(raw.productId),
    productName: str(raw.productName, str((raw.product as Json)?.name)),
    customerMobile: str(raw.customerMobile, str((raw.user as Json)?.mobile)),
    authorName: str(raw.authorName, str((raw.user as Json)?.fullName, "مشتری")),
    rating: Math.min(5, Math.max(1, num(raw.rating, 5))),
    comment: str(raw.body, str(raw.comment)),
    status:
      statusRaw === "APPROVED"
        ? "approved"
        : statusRaw === "REJECTED"
          ? "rejected"
          : "pending",
    createdAt: str(raw.createdAt, new Date().toISOString()),
  };
}

export async function fetchLiveAdminReviews(): Promise<ProductReviewRecord[]> {
  const res = await apiRequest<unknown>("/api/v1/admin/reviews", {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendReview);
}

export async function liveModerateReview(
  id: string,
  status: ProductReviewRecord["status"],
): Promise<void> {
  await apiRequest(`/api/v1/admin/reviews/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: {
      status:
        status === "approved"
          ? "APPROVED"
          : status === "rejected"
            ? "REJECTED"
            : "PENDING",
    },
  });
}

const productIdCache = new Map<string, string>();
export async function resolveLiveProductId(
  slugOrId: string,
): Promise<string | null> {
  if (isBackendId(slugOrId)) return slugOrId;
  const cached = productIdCache.get(slugOrId);
  if (cached) return cached;
  try {
    const res = await apiRequest<Json>(
      `/api/v1/products/${encodeURIComponent(slugOrId)}`,
    );
    const id = str(res.id);
    if (id) productIdCache.set(slugOrId, id);
    return id || null;
  } catch {
    return null;
  }
}

export async function liveSubmitReview(input: {
  productId: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const productId = await resolveLiveProductId(input.productId);
  if (!productId) throw new Error("product not found on backend");
  await apiRequest("/api/v1/reviews", {
    method: "POST",
    body: { productId, rating: input.rating, body: input.comment },
  });
}

/* ------------------------------------------------------------------ */
/* Settings / banners / social / home / pages / admins                 */
/* ------------------------------------------------------------------ */

export async function liveSaveSettingsGroup(
  group: string,
  value: Record<string, unknown>,
): Promise<void> {
  const body = { ...value };
  // Never overwrite the stored gateway merchant id with the UI placeholder.
  if (
    typeof body.merchantId === "string" &&
    /^0{8}-0{4}-0{4}-0{4}-0{12}$/.test(body.merchantId)
  ) {
    delete body.merchantId;
  }
  await apiRequest(`/api/v1/admin/settings/${encodeURIComponent(group)}`, {
    method: "PATCH",
    body,
  });
}

export async function fetchLiveSettingsGroup(
  group: string,
): Promise<Record<string, unknown> | null> {
  try {
    const res = await apiRequest<Json>(
      `/api/v1/admin/settings/${encodeURIComponent(group)}`,
    );
    return res && Object.keys(res).length > 0 ? res : null;
  } catch {
    return null;
  }
}

const BANNER_PLACEMENT_TO_BACKEND: Record<string, string> = {
  "صفحه اصلی · جایگاه اول": "home-hero",
  "صفحه محصولات · جایگاه اول": "products-page-first-slot",
  "صفحه اصلی · میانه صفحه": "home-middle",
  "صفحه تماس با ما · بالای صفحه": "contact-page-bottom",
};
const BANNER_PLACEMENT_FROM_BACKEND: Record<string, string> = Object.fromEntries(
  Object.entries(BANNER_PLACEMENT_TO_BACKEND).map(([k, v]) => [v, k]),
);

export function mapBackendBanner(raw: Json): AdminBannerItem {
  const placement = str(raw.placement);
  return {
    id: str(raw.id),
    title: str(raw.title),
    shortText: "",
    ctaText: str(raw.buttonText),
    ctaHref: str(raw.buttonLink),
    placement: BANNER_PLACEMENT_FROM_BACKEND[placement] ?? placement,
    displayOrder: num(raw.sortOrder),
    altText: str(raw.alt),
    status: str(raw.status) === "ACTIVE" ? "active" : "draft",
    image: resolveMediaUrl(raw.imageUrl) ?? "/11.jpeg",
    publishStartAt: isoToJalali(raw.startsAt),
    updatedAt: str(raw.updatedAt, new Date().toISOString()),
  };
}

export async function fetchLiveBanners(): Promise<AdminBannerItem[]> {
  const res = await apiRequest<unknown>("/api/v1/admin/banners", {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendBanner);
}

function bannerPayload(item: AdminBannerItem): Json {
  return {
    title: item.title,
    imageUrl: item.image,
    alt: item.altText || undefined,
    buttonText: item.ctaText || undefined,
    buttonLink: item.ctaHref || undefined,
    placement: BANNER_PLACEMENT_TO_BACKEND[item.placement] ?? item.placement,
    sortOrder: item.displayOrder,
    status: item.status === "active" ? "ACTIVE" : "DRAFT",
    startsAt: jalaliToIso(item.publishStartAt) ?? null,
  };
}

/** Diff-sync an array setting against a CRUD resource. */
async function diffSync<T extends { id: string }>(
  previous: T[],
  next: T[],
  handlers: {
    create: (item: T) => Promise<{ id: string }>;
    update: (item: T) => Promise<unknown>;
    remove: (item: T) => Promise<unknown>;
    reconcile?: (localId: string, backendId: string) => void;
  },
): Promise<void> {
  const prevById = new Map(previous.map((i) => [i.id, i]));
  const nextIds = new Set(next.map((i) => i.id));
  for (const item of next) {
    const prev = prevById.get(item.id);
    if (!prev) {
      const created = await handlers.create(item);
      if (created.id && created.id !== item.id) {
        handlers.reconcile?.(item.id, created.id);
      }
    } else if (JSON.stringify(prev) !== JSON.stringify(item)) {
      await handlers.update(item);
    }
  }
  for (const item of previous) {
    if (!nextIds.has(item.id) && isBackendId(item.id)) {
      await handlers.remove(item);
    }
  }
}

export async function liveSyncBanners(
  previous: AdminBannerItem[],
  next: AdminBannerItem[],
  reconcile?: (localId: string, backendId: string) => void,
): Promise<void> {
  await diffSync(previous, next, {
    create: async (item) =>
      apiRequest<Json>("/api/v1/admin/banners", {
        method: "POST",
        body: bannerPayload(item),
      }).then((r) => ({ id: str(r.id) })),
    update: async (item) => {
      if (!isBackendId(item.id)) return;
      await apiRequest(`/api/v1/admin/banners/${encodeURIComponent(item.id)}`, {
        method: "PATCH",
        body: bannerPayload(item),
      });
    },
    remove: async (item) => {
      await apiRequest(`/api/v1/admin/banners/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
    },
    reconcile,
  });
}

const SOCIAL_META: Record<string, { code: SocialLinkItem["code"]; label: string }> =
  {
    instagram: { code: "IG", label: "اینستاگرام" },
    telegram: { code: "TG", label: "تلگرام" },
    whatsapp: { code: "WA", label: "واتساپ" },
  };

export async function fetchLiveSocialLinks(): Promise<SocialLinkItem[] | null> {
  try {
    const res = await apiRequest<unknown>("/api/v1/admin/social-links", {
      query: { limit: 100 },
    });
    const items = asArray(res)
      .filter((r) => SOCIAL_META[str(r.platform)])
      .map((r) => {
        const platform = str(r.platform) as SocialLinkItem["id"];
        return {
          id: platform,
          code: SOCIAL_META[platform].code,
          label: SOCIAL_META[platform].label,
          url: str(r.url),
          status: bool(r.active, true)
            ? ("active" as const)
            : ("inactive" as const),
        };
      });
    return items.length ? items : null;
  } catch {
    return null;
  }
}

export async function liveSyncSocialLinks(
  links: SocialLinkItem[],
): Promise<void> {
  const res = await apiRequest<unknown>("/api/v1/admin/social-links", {
    query: { limit: 100 },
  });
  const existing = new Map(asArray(res).map((r) => [str(r.platform), r]));
  for (const [index, link] of links.entries()) {
    const body = {
      platform: link.id,
      url: link.url,
      active: link.status === "active",
      sortOrder: index,
    };
    const found = existing.get(link.id);
    if (found) {
      await apiRequest(
        `/api/v1/admin/social-links/${encodeURIComponent(str(found.id))}`,
        { method: "PATCH", body },
      );
    } else {
      await apiRequest("/api/v1/admin/social-links", {
        method: "POST",
        body,
      });
    }
  }
}

export async function liveSyncHomeSections(
  sections: { id: string; visible: boolean }[],
): Promise<void> {
  const res = await apiRequest<unknown>("/api/v1/admin/home-sections", {
    query: { limit: 100 },
  });
  const existing = new Map(asArray(res).map((r) => [str(r.key), r]));
  for (const [index, section] of sections.entries()) {
    const found = existing.get(section.id);
    const body = {
      key: section.id,
      enabled: section.visible,
      sortOrder: index,
    };
    if (found) {
      await apiRequest(
        `/api/v1/admin/home-sections/${encodeURIComponent(str(found.id))}`,
        { method: "PATCH", body },
      );
    } else {
      await apiRequest("/api/v1/admin/home-sections", {
        method: "POST",
        body,
      });
    }
  }
}

export async function liveSyncPageBlocks(
  pages: EditablePageGroup[],
): Promise<void> {
  const res = await apiRequest<unknown>("/api/v1/admin/page-blocks", {
    query: { limit: 100 },
  });
  const existing = new Map(
    asArray(res).map((r) => [`${str(r.page)}:${str(r.sectionKey)}`, r]),
  );
  for (const page of pages) {
    for (const [index, section] of page.sections.entries()) {
      const body = {
        page: page.id,
        sectionKey: section.id,
        title: section.title,
        subtitle: section.subtitle,
        body: section.body,
        buttonText: section.ctaText,
        buttonLink: section.ctaHref,
        sortOrder: index,
        active: true,
      };
      const found = existing.get(`${page.id}:${section.id}`);
      if (found) {
        await apiRequest(
          `/api/v1/admin/page-blocks/${encodeURIComponent(str(found.id))}`,
          { method: "PATCH", body },
        );
      } else {
        await apiRequest("/api/v1/admin/page-blocks", {
          method: "POST",
          body,
        });
      }
    }
  }
}

const ADMIN_ROLE_TO_BACKEND: Record<string, string> = {
  super_admin: "SUPER_ADMIN",
  writer: "AUTHOR",
  support: "SUPPORT",
  pos_manager: "POS_MANAGER",
};
const ADMIN_ROLE_FROM_BACKEND: Record<string, PanelAdminRecord["role"]> = {
  SUPER_ADMIN: "super_admin",
  AUTHOR: "writer",
  SUPPORT: "support",
  POS_MANAGER: "pos_manager",
};

export async function fetchLiveAdmins(): Promise<PanelAdminRecord[] | null> {
  try {
    const res = await apiRequest<unknown>("/api/v1/admin/admins");
    const items = asArray(res).map((r) => ({
      id: str(r.id),
      fullName: str(r.fullName),
      role: ADMIN_ROLE_FROM_BACKEND[str(r.role)] ?? "support",
      mobile: str(r.mobile),
      lastLogin: r.lastLoginAt ? isoToJalali(r.lastLoginAt) : "هنوز وارد نشده",
      status:
        str(r.status, "ACTIVE") === "ACTIVE"
          ? ("active" as const)
          : ("inactive" as const),
    }));
    return items.length ? items : null;
  } catch {
    return null;
  }
}

export async function liveCreateAdmin(input: {
  fullName: string;
  mobile: string;
  role: string;
  password: string;
}): Promise<PanelAdminRecord> {
  const res = await apiRequest<Json>("/api/v1/admin/admins", {
    method: "POST",
    body: {
      fullName: input.fullName,
      mobile: input.mobile,
      role: ADMIN_ROLE_TO_BACKEND[input.role] ?? "SUPPORT",
      password: input.password,
    },
  });
  return {
    id: str(res.id),
    fullName: str(res.fullName, input.fullName),
    role: (input.role as PanelAdminRecord["role"]) ?? "support",
    mobile: str(res.mobile, input.mobile),
    lastLogin: "هنوز وارد نشده",
    status: "active",
  };
}

export async function liveUpdateAdmin(
  id: string,
  input: { fullName: string; role: string; status: string; password?: string },
): Promise<void> {
  await apiRequest(`/api/v1/admin/admins/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: {
      fullName: input.fullName,
      role: ADMIN_ROLE_TO_BACKEND[input.role] ?? "SUPPORT",
      status: input.status === "active" ? "ACTIVE" : "BLOCKED",
      ...(input.password ? { password: input.password } : {}),
    },
  });
}

export async function liveDeleteAdmin(id: string): Promise<void> {
  await apiRequest(`/api/v1/admin/admins/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/* ------------------------------------------------------------------ */
/* Shipping methods (admin CRUD)                                       */
/* ------------------------------------------------------------------ */

export async function liveSyncShippingMethods(
  previous: ShippingMethodRecord[],
  next: ShippingMethodRecord[],
  reconcile?: (localId: string, backendId: string) => void,
): Promise<void> {
  const payload = (m: ShippingMethodRecord): Json => ({
    name: m.title,
    baseCost: Math.round(m.price),
    freeShippingThreshold: m.freeShippingThreshold ?? null,
    deliveryTimeText: m.eta || m.description,
    sortOrder: m.sortOrder,
    active: m.active,
  });
  await diffSync(previous, next, {
    create: async (m) =>
      apiRequest<Json>("/api/v1/admin/shipping-methods", {
        method: "POST",
        body: payload(m),
      }).then((r) => ({ id: str(r.id) })),
    update: async (m) => {
      if (!isBackendId(m.id)) return;
      await apiRequest(
        `/api/v1/admin/shipping-methods/${encodeURIComponent(m.id)}`,
        { method: "PATCH", body: payload(m) },
      );
    },
    remove: async (m) => {
      await apiRequest(
        `/api/v1/admin/shipping-methods/${encodeURIComponent(m.id)}`,
        { method: "DELETE" },
      );
    },
    reconcile,
  });
}

/* ------------------------------------------------------------------ */
/* POS / in-store                                                      */
/* ------------------------------------------------------------------ */

const POS = "/api/v1/in-store";

export function mapBackendPartyCustomer(raw: Json): InStoreCustomer {
  const balance = num(raw.balance);
  return {
    id: str(raw.id),
    fullName: str(raw.name),
    mobile: str(raw.mobile),
    landline: str(raw.landline),
    nationalCode: str(raw.nationalId),
    address: str(raw.address),
    group: str(raw.groupName, "عمومی"),
    balance: Math.abs(balance),
    balanceType: balance > 0 ? "debtor" : balance < 0 ? "creditor" : "settled",
    status: bool(raw.isActive, true) ? "active" : "inactive",
    note: str(raw.notes),
    createdAt: str(raw.createdAt, new Date().toISOString()),
  };
}

export function mapBackendPartySupplier(raw: Json): Supplier {
  return {
    id: str(raw.id),
    name: str(raw.name),
    contactName: str(raw.name),
    mobile: str(raw.mobile),
    city: str(raw.address),
    address: str(raw.address),
    status: bool(raw.isActive, true) ? "active" : "inactive",
  };
}

export async function fetchLiveParties(
  type: "CUSTOMER" | "SUPPLIER",
): Promise<Json[]> {
  // Backend filters party type exactly, so BOTH parties (customer and
  // supplier) were missing from both lists and their counts.
  const [typed, both] = await Promise.all([
    apiRequest<unknown>(`${POS}/parties`, { query: { limit: 100, type } }),
    apiRequest<unknown>(`${POS}/parties`, {
      query: { limit: 100, type: "BOTH" },
    }).catch(() => []),
  ]);
  const byId = new Map<string, Json>();
  for (const row of [...asArray(typed), ...asArray(both)]) {
    const id = str(row.id);
    if (id) byId.set(id, row);
  }
  return Array.from(byId.values());
}

function customerPartyPayload(c: InStoreCustomer): Json {
  return {
    type: "CUSTOMER",
    name: c.fullName,
    mobile: c.mobile || undefined,
    nationalId: c.nationalCode || undefined,
    landline: c.landline || undefined,
    groupName: c.group || undefined,
    address:
      [c.province, c.city, c.address].filter(Boolean).join("، ") || undefined,
    notes: c.note || undefined,
    isActive: c.status === "active",
  };
}

export async function liveSyncPosCustomers(
  previous: InStoreCustomer[],
  next: InStoreCustomer[],
  reconcile?: (localId: string, backendId: string) => void,
): Promise<void> {
  await diffSync(previous, next, {
    create: async (c) =>
      apiRequest<Json>(`${POS}/parties`, {
        method: "POST",
        body: {
          ...customerPartyPayload(c),
          openingBalance: Math.round(c.balance),
          openingBalanceType:
            c.balanceType === "debtor"
              ? "DEBTOR"
              : c.balanceType === "creditor"
                ? "CREDITOR"
                : "NONE",
        },
      }).then((r) => ({ id: str(r.id) })),
    update: async (c) => {
      if (!isBackendId(c.id)) return;
      await apiRequest(`${POS}/parties/${encodeURIComponent(c.id)}`, {
        method: "PATCH",
        body: customerPartyPayload(c),
      });
    },
    remove: async (c) => {
      await apiRequest(`${POS}/parties/${encodeURIComponent(c.id)}`, {
        method: "DELETE",
      });
    },
    reconcile,
  });
}

export async function liveSyncPosSuppliers(
  previous: Supplier[],
  next: Supplier[],
  reconcile?: (localId: string, backendId: string) => void,
): Promise<void> {
  const payload = (s: Supplier): Json => ({
    type: "SUPPLIER",
    name: s.name,
    mobile: s.mobile || undefined,
    address: [s.city, s.address].filter(Boolean).join("، ") || undefined,
    isActive: s.status === "active",
  });
  await diffSync(previous, next, {
    create: async (s) =>
      apiRequest<Json>(`${POS}/parties`, { method: "POST", body: payload(s) }).then(
        (r) => ({ id: str(r.id) }),
      ),
    update: async (s) => {
      if (!isBackendId(s.id)) return;
      await apiRequest(`${POS}/parties/${encodeURIComponent(s.id)}`, {
        method: "PATCH",
        body: payload(s),
      });
    },
    remove: async (s) => {
      await apiRequest(`${POS}/parties/${encodeURIComponent(s.id)}`, {
        method: "DELETE",
      });
    },
    reconcile,
  });
}

function lineItemsPayload(
  items: InStoreInvoice["items"],
): Json[] {
  return items.map((it) => ({
    ...(it.variantId && isBackendId(it.variantId)
      ? { variantId: it.variantId }
      : {}),
    description: it.productName,
    quantity: Math.max(1, Math.round(it.quantity)),
    unitPrice: Math.round(it.unitPrice),
  }));
}

const SALE_METHOD_TO_BACKEND: Record<string, string> = {
  pos: "POS_CARD",
  cash: "CASH",
  check: "CHEQUE",
  mixed: "MIXED",
};

export function mapBackendSalesInvoice(raw: Json): InStoreInvoice {
  const party = (raw.party as Json) ?? {};
  const statusRaw = str(raw.status);
  return {
    code: str(raw.code, str(raw.number)),
    customerId: str(raw.partyId, str(raw.customerId)),
    customerName: str(raw.customerName, str(party.name)),
    date: str(raw.date, str(raw.createdAt, new Date().toISOString())),
    items: asArray(raw.items).map((it) => ({
      id: str(it.id),
      productId: str(it.variantId),
      productName: str(it.description),
      variantId: str(it.variantId) || undefined,
      quantity: num(it.quantity, 1),
      unitPrice: num(it.unitPrice),
      unit: "کیسه",
    })),
    discount: num(raw.discount),
    total: num(raw.payable ?? raw.total),
    paymentMethod:
      str(raw.paymentMethod) === "POS_CARD"
        ? "pos"
        : str(raw.paymentMethod) === "CHEQUE"
          ? "check"
          : str(raw.paymentMethod) === "MIXED"
            ? "mixed"
            : "cash",
    status:
      statusRaw === "CANCELLED" || statusRaw === "CANCELED"
        ? "cancelled"
        : statusRaw === "SETTLED"
          ? "settled"
          : "pending",
    backendStatus: statusRaw || undefined,
    paidAmount: num(raw.paidAmount),
    note: str(raw.internalNote),
  };
}

export async function fetchLiveSalesInvoices(): Promise<InStoreInvoice[]> {
  const res = await apiRequest<unknown>(`${POS}/sales-invoices`, {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendSalesInvoice);
}

export async function liveSyncSalesInvoices(
  previous: InStoreInvoice[],
  next: InStoreInvoice[],
  reconcile?: (localCode: string, backendCode: string) => void,
): Promise<void> {
  const prevByCode = new Map(previous.map((i) => [i.code, i]));
  const nextCodes = new Set(next.map((i) => i.code));
  for (const invoice of next) {
    const prev = prevByCode.get(invoice.code);
    if (!prev) {
      const created = await apiRequest<Json>(`${POS}/sales-invoices`, {
        method: "POST",
        body: {
          ...(isBackendId(invoice.customerId)
            ? { partyId: invoice.customerId }
            : {
                newCustomer: {
                  name: invoice.customerName || "مشتری حضوری",
                },
              }),
          date: invoice.date,
          items: lineItemsPayload(invoice.items),
          discount: Math.round(invoice.discount),
          paymentMethod:
            invoice.status === "pending" && invoice.paymentMethod === "cash"
              ? "CREDIT"
              : (SALE_METHOD_TO_BACKEND[invoice.paymentMethod] ?? "CASH"),
          paidAmount: invoice.status === "settled" ? Math.round(invoice.total) : 0,
          note: invoice.note || undefined,
        },
      });
      const code = str(created.code, str(created.number));
      if (code && code !== invoice.code) reconcile?.(invoice.code, code);
    } else if (JSON.stringify(prev) !== JSON.stringify(invoice)) {
      // Backend invoice edit is note/method only; settling goes via settle.
      await apiRequest(
        `${POS}/sales-invoices/${encodeURIComponent(invoice.code)}`,
        {
          method: "PATCH",
          body: {
            internalNote: invoice.note,
            paymentMethod: SALE_METHOD_TO_BACKEND[invoice.paymentMethod],
          },
        },
      ).catch(() => undefined);
      if (prev.status !== "settled" && invoice.status === "settled") {
        await apiRequest(
          `${POS}/sales-invoices/${encodeURIComponent(invoice.code)}/settle`,
          {
            method: "POST",
            body: { amount: Math.round(invoice.total), method: "CASH" },
          },
        ).catch(() => undefined);
      }
    }
  }
  for (const invoice of previous) {
    if (!nextCodes.has(invoice.code)) {
      await apiRequest(
        `${POS}/sales-invoices/${encodeURIComponent(invoice.code)}`,
        { method: "DELETE" },
      ).catch(() => undefined);
    }
  }
}

export function mapBackendPurchase(raw: Json): WholesalePurchase {
  const supplier = (raw.supplier as Json) ?? {};
  const receipt = str(raw.receiptStatus, "PENDING");
  return {
    code: str(raw.code, str(raw.number)),
    supplierId: str(raw.supplierId),
    supplierName: str(raw.supplierName, str(supplier.name)),
    date: str(raw.date, str(raw.createdAt, new Date().toISOString())),
    bagCount: num(raw.bagCount),
    total: num(raw.total),
    supplierInvoiceNumber: str(raw.supplierInvoiceNo),
    deliveryStatus:
      receipt === "RECEIVED"
        ? "received"
        : receipt === "PARTIAL"
          ? "ready"
          : "pending",
    shippingCost: num(raw.shippingCost),
    settlementMethod:
      str(raw.settlementMethod) === "POS_CARD"
        ? "cash"
        : str(raw.settlementMethod) === "CHEQUE"
          ? "check"
          : str(raw.settlementMethod) === "MIXED"
            ? "mixed"
            : "transfer",
    status:
      str(raw.status) === "CANCELLED" || str(raw.status) === "CANCELED"
        ? "cancelled"
        : num(raw.paidAmount) >= num(raw.total) && num(raw.total) > 0
          ? "settled"
          : "pending",
    backendStatus: str(raw.status) || undefined,
    paidAmount: num(raw.paidAmount),
    note: str(raw.note),
    items: asArray(raw.items).map((it) => ({
      id: str(it.id),
      productId: str(it.variantId),
      productName: str(it.description),
      variantId: str(it.variantId) || undefined,
      quantity: num(it.quantity, 1),
      unitPrice: num(it.unitPrice),
      unit: "کیسه",
    })),
    stockUpdated: bool(raw.inventoryApplied),
  };
}

export async function fetchLivePurchases(): Promise<WholesalePurchase[]> {
  const res = await apiRequest<unknown>(`${POS}/purchases`, {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendPurchase);
}

const PURCHASE_METHOD_TO_BACKEND: Record<string, string> = {
  transfer: "TRANSFER",
  check: "CHEQUE",
  cash: "CASH",
  mixed: "MIXED",
};

export async function liveSyncPurchases(
  previous: WholesalePurchase[],
  next: WholesalePurchase[],
  reconcile?: (localCode: string, backendCode: string) => void,
): Promise<void> {
  const prevByCode = new Map(previous.map((p) => [p.code, p]));
  const nextCodes = new Set(next.map((p) => p.code));
  for (const purchase of next) {
    const prev = prevByCode.get(purchase.code);
    if (!prev) {
      const created = await apiRequest<Json>(`${POS}/purchases`, {
        method: "POST",
        body: {
          ...(isBackendId(purchase.supplierId)
            ? { partyId: purchase.supplierId }
            : { newCustomer: { name: purchase.supplierName || "تأمین‌کننده" } }),
          date: purchase.date,
          items: lineItemsPayload(purchase.items),
          shippingCost: Math.round(purchase.shippingCost),
          supplierInvoiceNo: purchase.supplierInvoiceNumber || undefined,
          receiptStatus:
            purchase.deliveryStatus === "received"
              ? "RECEIVED"
              : purchase.deliveryStatus === "ready"
                ? "PARTIAL"
                : "PENDING",
          settlementMethod:
            PURCHASE_METHOD_TO_BACKEND[purchase.settlementMethod] ?? "CREDIT",
          paidAmount:
            purchase.status === "settled" ? Math.round(purchase.total) : 0,
          bagCount: purchase.bagCount,
          note: purchase.note || undefined,
          updateInventory: true,
        },
      });
      const code = str(created.code, str(created.number));
      if (code && code !== purchase.code) reconcile?.(purchase.code, code);
    } else if (JSON.stringify(prev) !== JSON.stringify(purchase)) {
      await apiRequest(`${POS}/purchases/${encodeURIComponent(purchase.code)}`, {
        method: "PATCH",
        body: {
          receiptStatus:
            purchase.deliveryStatus === "received"
              ? "RECEIVED"
              : purchase.deliveryStatus === "ready"
                ? "PARTIAL"
                : "PENDING",
          note: purchase.note,
          supplierInvoiceNo: purchase.supplierInvoiceNumber,
        },
      }).catch(() => undefined);
    }
  }
  for (const purchase of previous) {
    if (!nextCodes.has(purchase.code)) {
      await apiRequest(`${POS}/purchases/${encodeURIComponent(purchase.code)}`, {
        method: "DELETE",
      }).catch(() => undefined);
    }
  }
}

export function mapBackendCheque(raw: Json): InStoreCheck {
  const owner = (raw.owner as Json) ?? {};
  const statusRaw = str(raw.status, "PENDING");
  return {
    id: str(raw.id),
    checkNumber: str(raw.number, str(raw.checkNumber)),
    ownerId: str(raw.ownerPartyId),
    ownerName: str(raw.ownerName, str(owner.name)),
    mobile: str(raw.mobile, str(owner.mobile)),
    bank: (["ملی", "ملت", "صادرات"].includes(str(raw.bank))
      ? str(raw.bank)
      : "ملی") as InStoreCheck["bank"],
    accountNumber: str(raw.accountNumber),
    amount: num(raw.amount),
    dueDate: str(raw.dueDate, new Date().toISOString()),
    type: str(raw.direction) === "ISSUED" ? "payable" : "receivable",
    description: str(raw.description),
    status:
      statusRaw === "CLEARED"
        ? "cashed"
        : statusRaw === "BOUNCED" || statusRaw === "UNPAID"
          ? "unpaid"
          : "pending",
    reminderEnabled: bool(raw.reminderEnabled, true),
    reminderDays: num(raw.reminderDaysBefore, 3),
    reminderSentAt: str(raw.reminderSentAt) || null,
    relatedInvoiceCode: null,
    imageUrl: str(raw.imageUrl),
  };
}

export async function fetchLiveCheques(): Promise<InStoreCheck[]> {
  const res = await apiRequest<unknown>(`${POS}/cheques`, {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendCheque);
}

function chequePayload(check: InStoreCheck): Json {
  return {
    number: check.checkNumber,
    direction: check.type === "payable" ? "ISSUED" : "RECEIVED",
    ownerPartyId: isBackendId(check.ownerId) ? check.ownerId : undefined,
    amount: Math.round(check.amount),
    bank: check.bank,
    accountNumber: check.accountNumber || undefined,
    dueDate: check.dueDate,
    reminderEnabled: check.reminderEnabled,
    reminderDaysBefore: check.reminderDays ?? 3,
    description: check.description || undefined,
    imageUrl: check.imageUrl || undefined,
  };
}

const CHEQUE_STATUS_TO_BACKEND: Record<string, string> = {
  pending: "PENDING",
  cashed: "CLEARED",
  unpaid: "UNPAID",
};

export async function liveSyncCheques(
  previous: InStoreCheck[],
  next: InStoreCheck[],
  reconcile?: (localId: string, backendId: string) => void,
): Promise<void> {
  await diffSync(previous, next, {
    create: async (check) => {
      if (!isBackendId(check.ownerId)) {
        // Owner party not on backend yet: create it first.
        const party = await apiRequest<Json>(`${POS}/parties`, {
          method: "POST",
          body: {
            type: check.type === "payable" ? "SUPPLIER" : "CUSTOMER",
            name: check.ownerName || "طرف حساب",
            mobile: check.mobile || undefined,
          },
        });
        check = { ...check, ownerId: str(party.id) };
      }
      const created = await apiRequest<Json>(`${POS}/cheques`, {
        method: "POST",
        body: chequePayload(check),
      });
      if (check.status !== "pending") {
        await apiRequest(
          `${POS}/cheques/${encodeURIComponent(str(created.id))}/transition`,
          {
            method: "POST",
            body: { status: CHEQUE_STATUS_TO_BACKEND[check.status] },
          },
        ).catch(() => undefined);
      }
      return { id: str(created.id) };
    },
    update: async (check) => {
      if (!isBackendId(check.id)) return;
      const prev = previous.find((c) => c.id === check.id);
      await apiRequest(`${POS}/cheques/${encodeURIComponent(check.id)}`, {
        method: "PATCH",
        body: chequePayload(check),
      }).catch(() => undefined);
      if (prev && prev.status !== check.status) {
        await apiRequest(
          `${POS}/cheques/${encodeURIComponent(check.id)}/transition`,
          {
            method: "POST",
            body: { status: CHEQUE_STATUS_TO_BACKEND[check.status] },
          },
        ).catch(() => undefined);
      }
      if (
        check.reminderSentAt &&
        prev?.reminderSentAt !== check.reminderSentAt
      ) {
        await apiRequest(
          `${POS}/cheques/${encodeURIComponent(check.id)}/remind`,
          { method: "POST", body: {} },
        ).catch(() => undefined);
      }
    },
    remove: async (check) => {
      await apiRequest(`${POS}/cheques/${encodeURIComponent(check.id)}`, {
        method: "DELETE",
      });
    },
    reconcile,
  });
}

export function mapBackendPaymentDoc(raw: Json): InStorePayment {
  const party = (raw.party as Json) ?? {};
  const methodRaw = str(raw.method, "CASH");
  return {
    code: str(raw.code, str(raw.number)),
    partyType:
      str(raw.direction) === "PAYMENT_TO_SUPPLIER" ? "supplier" : "customer",
    partyId: str(raw.partyId),
    partyName: str(raw.partyName, str(party.name)),
    date: str(raw.date, str(raw.createdAt, new Date().toISOString())),
    method:
      methodRaw === "POS_CARD"
        ? "pos"
        : methodRaw === "TRANSFER"
          ? "transfer"
          : methodRaw === "CHEQUE"
            ? "check"
            : "cash",
    amount: num(raw.amount),
    direction:
      str(raw.direction) === "PAYMENT_TO_SUPPLIER"
        ? "pay_to_supplier"
        : "receive_from_customer",
    status:
      str(raw.status) === "CANCELLED" || str(raw.status) === "CANCELED"
        ? "cancelled"
        : str(raw.status) === "PENDING"
          ? "pending"
          : "recorded",
    trackingNumber: str(raw.trackingNo),
    relatedInvoiceCode: null,
    checkNumber: null,
    receiptImageUrl: str(raw.receiptImage),
    description: str(raw.description),
    appliedToBalance: bool(raw.postToAccount, true),
  };
}

export async function fetchLivePayments(): Promise<InStorePayment[]> {
  const res = await apiRequest<unknown>(`${POS}/payment-docs`, {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendPaymentDoc);
}

const PAYMENT_METHOD_TO_BACKEND: Record<string, string> = {
  pos: "POS_CARD",
  transfer: "TRANSFER",
  cash: "CASH",
  check: "CHEQUE",
};

export async function liveSyncPayments(
  previous: InStorePayment[],
  next: InStorePayment[],
  reconcile?: (localCode: string, backendCode: string) => void,
): Promise<void> {
  const prevByCode = new Map(previous.map((p) => [p.code, p]));
  const nextCodes = new Set(next.map((p) => p.code));
  for (const payment of next) {
    const prev = prevByCode.get(payment.code);
    if (!prev) {
      // Auto-receipt generated by cheque cashing: backend cheque transition
      // already posts the ledger entry, so do not double-post a payment doc.
      if (
        payment.method === "check" &&
        payment.checkNumber &&
        payment.trackingNumber === `CHK-${payment.checkNumber}`
      ) {
        continue;
      }
      let partyId = payment.partyId;
      if (!isBackendId(partyId)) {
        const party = await apiRequest<Json>(`${POS}/parties`, {
          method: "POST",
          body: {
            type: payment.partyType === "supplier" ? "SUPPLIER" : "CUSTOMER",
            name: payment.partyName || "طرف حساب",
          },
        });
        partyId = str(party.id);
      }
      const created = await apiRequest<Json>(`${POS}/payment-docs`, {
        method: "POST",
        body: {
          direction:
            payment.direction === "pay_to_supplier"
              ? "PAYMENT_TO_SUPPLIER"
              : "RECEIPT_FROM_CUSTOMER",
          partyId,
          amount: Math.round(payment.amount),
          date: payment.date,
          method: PAYMENT_METHOD_TO_BACKEND[payment.method] ?? "CASH",
          status: payment.status === "pending" ? "PENDING" : "RECORDED",
          trackingNo: payment.trackingNumber || undefined,
          description: payment.description || undefined,
          receiptImage: payment.receiptImageUrl || undefined,
          postToAccount: payment.appliedToBalance !== false,
        },
      });
      const code = str(created.code, str(created.number));
      if (code && code !== payment.code) reconcile?.(payment.code, code);
    } else if (JSON.stringify(prev) !== JSON.stringify(payment)) {
      await apiRequest(
        `${POS}/payment-docs/${encodeURIComponent(payment.code)}`,
        {
          method: "PATCH",
          body: {
            description: payment.description,
            trackingNo: payment.trackingNumber,
          },
        },
      ).catch(() => undefined);
    }
  }
  for (const payment of previous) {
    if (!nextCodes.has(payment.code)) {
      await apiRequest(
        `${POS}/payment-docs/${encodeURIComponent(payment.code)}`,
        { method: "DELETE" },
      ).catch(() => undefined);
    }
  }
}

export async function liveSavePosSettings(
  value: Record<string, unknown>,
): Promise<void> {
  await apiRequest(`${POS}/settings`, { method: "PATCH", body: value });
}
export async function fetchLivePosSettings(): Promise<Record<
  string,
  unknown
> | null> {
  try {
    const res = await apiRequest<Json>(`${POS}/settings`);
    return res && Object.keys(res).length ? res : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Wholesale leads                                                     */
/* ------------------------------------------------------------------ */

const WHOLESALE_STATUS_FROM_BACKEND: Record<string, WholesaleRequestStatus> = {
  NEW: "new",
  CONTACTED: "contacted",
  CONVERTED: "converted",
  REJECTED: "archived",
};
const WHOLESALE_STATUS_TO_BACKEND: Record<string, string> = {
  new: "NEW",
  following_up: "CONTACTED",
  contacted: "CONTACTED",
  converted: "CONVERTED",
  archived: "REJECTED",
};

export function mapBackendWholesaleLead(raw: Json): WholesaleRequest {
  return {
    id: str(raw.id),
    fullName: str(raw.name),
    companyName: str(raw.shopOrCompany),
    mobile: str(raw.mobile),
    city: str(raw.city),
    productInterest: str(raw.productsOfInterest),
    approxQuantity: str(raw.estimatedQuantity),
    description: str(raw.message),
    status: WHOLESALE_STATUS_FROM_BACKEND[str(raw.status)] ?? "new",
    notes: str(raw.internalNotes)
      ? [
          {
            id: `note-${str(raw.id)}`,
            at: str(raw.updatedAt, new Date().toISOString()),
            actorName: "پشتیبانی",
            text: str(raw.internalNotes),
          },
        ]
      : [],
    convertedCustomerId: str(raw.convertedPartyId) || null,
    createdAt: str(raw.createdAt, new Date().toISOString()),
  };
}

export async function fetchLiveWholesaleLeads(): Promise<WholesaleRequest[]> {
  const res = await apiRequest<unknown>(`${POS}/wholesale-leads`, {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendWholesaleLead);
}

export async function liveSubmitWholesale(
  input: WholesaleRequestInput,
): Promise<WholesaleRequest> {
  const res = await apiRequest<Json>("/api/v1/wholesale-requests", {
    method: "POST",
    body: {
      fullName: input.fullName,
      companyName: input.companyName || undefined,
      mobile: input.mobile,
      city: input.city || undefined,
      productInterest: input.productInterest || undefined,
      approxQuantity: input.approxQuantity || undefined,
      description: input.description || undefined,
    },
  });
  return mapBackendWholesaleLead(res);
}

export async function liveUpdateWholesaleLead(
  id: string,
  patch: { status?: WholesaleRequestStatus; internalNotes?: string },
): Promise<void> {
  await apiRequest(`${POS}/wholesale-leads/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: {
      ...(patch.status
        ? { status: WHOLESALE_STATUS_TO_BACKEND[patch.status] }
        : {}),
      ...(patch.internalNotes !== undefined
        ? { internalNotes: patch.internalNotes }
        : {}),
    },
  });
}

export async function liveConvertWholesaleLead(id: string): Promise<void> {
  await apiRequest(
    `${POS}/wholesale-leads/${encodeURIComponent(id)}/convert`,
    { method: "POST", body: {} },
  );
}

/* ------------------------------------------------------------------ */
/* Public / account secondary                                          */
/* ------------------------------------------------------------------ */

export async function liveSubmitContact(input: {
  name: string;
  phone: string;
  subject: string;
  message: string;
}): Promise<void> {
  await apiRequest("/api/v1/contact", {
    method: "POST",
    body: {
      name: input.name,
      phone: input.phone,
      subject: input.subject || "پیام از فرم تماس",
      message: input.message,
    },
  });
}

export async function liveSubmitNewsletter(input: {
  email?: string;
  mobile?: string;
}): Promise<void> {
  await apiRequest("/api/v1/newsletter", { method: "POST", body: input });
}

export async function liveTrackOrder(
  code: string,
  mobile: string,
): Promise<DemoOrder | null> {
  try {
    const res = await apiRequest<Json>("/api/v1/orders/track", {
      method: "POST",
      body: { code: code.replace(/^#/, ""), mobile },
    });
    if (!res || !Object.keys(res).length) return null;
    const order = mapBackendAccountOrder(res);
    if (!order.mobile) order.mobile = mobile;
    return order;
  } catch {
    return null;
  }
}

export async function liveToggleWishlist(
  slugOrId: string,
  next: boolean,
): Promise<void> {
  const productId = await resolveLiveProductId(slugOrId);
  // Throw instead of silently succeeding: callers (merge pruning,
  // heart revert) must know the product does not exist.
  if (!productId) throw new Error("FAVORITE_PRODUCT_NOT_FOUND");
  if (next) {
    await apiRequest("/api/v1/me/wishlist", {
      method: "POST",
      body: { productId },
    });
  } else {
    await apiRequest(`/api/v1/me/wishlist/${encodeURIComponent(productId)}`, {
      method: "DELETE",
    });
  }
}

export async function fetchLiveWishlistSlugs(): Promise<string[]> {
  // No catch-to-empty: a failed fetch must abort the merge, not make
  // every local pick look local-only and resurrect stale slugs.
  const res = await apiRequest<unknown>("/api/v1/me/wishlist");
  return asArray(res)
    .map((item) => {
      const product = (item.product as Json) ?? {};
      return str(product.slug, str(item.productId));
    })
    .filter((slug) => slug.length > 0);
}

export interface LiveAddress {
  id: string;
  title: string;
  province: string;
  city: string;
  fullAddress: string;
  postalCode: string;
  receiverName: string;
  receiverMobile: string;
  isDefault: boolean;
}

export function mapBackendAddress(raw: Json): LiveAddress {
  return {
    id: str(raw.id),
    title: str(raw.title),
    province: str(raw.province),
    city: str(raw.city),
    fullAddress: str(raw.fullAddress),
    postalCode: str(raw.postalCode),
    receiverName: str(raw.receiverName),
    receiverMobile: str(raw.receiverMobile),
    isDefault: bool(raw.isDefault),
  };
}

export async function fetchLiveAddresses(): Promise<LiveAddress[]> {
  const res = await apiRequest<unknown>("/api/v1/me/addresses");
  return asArray(res).map(mapBackendAddress);
}
export async function liveCreateAddress(
  input: Omit<LiveAddress, "id">,
): Promise<LiveAddress> {
  const res = await apiRequest<Json>("/api/v1/me/addresses", {
    method: "POST",
    body: input,
  });
  return mapBackendAddress(res);
}
export async function liveUpdateAddress(
  id: string,
  input: Omit<LiveAddress, "id">,
): Promise<LiveAddress> {
  const res = await apiRequest<Json>(
    `/api/v1/me/addresses/${encodeURIComponent(id)}`,
    { method: "PATCH", body: input },
  );
  return mapBackendAddress(res);
}
export async function liveDeleteAddress(id: string): Promise<void> {
  await apiRequest(`/api/v1/me/addresses/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/* Dashboard chart / activities */
export interface LiveSalesPoint {
  label: string;
  revenue: number;
  orders: number;
}
export async function fetchLiveSalesChart(
  range: string,
): Promise<LiveSalesPoint[] | null> {
  try {
    const res = await apiRequest<Json>("/api/v1/admin/dashboard/sales-chart", {
      query: { range },
    });
    const points = asArray(res.points).map((p) => ({
      label: str(p.label, str(p.period)),
      revenue: num(p.sales ?? p.revenue),
      orders: num(p.orders),
    }));
    return points;
  } catch {
    return null;
  }
}

export interface LiveActivity {
  id: string;
  title: string;
  timeAgo: string;
}
export async function fetchLiveRecentActivities(): Promise<
  LiveActivity[] | null
> {
  try {
    const res = await apiRequest<unknown>(
      "/api/v1/admin/dashboard/recent-activities",
      { query: { limit: 10 } },
    );
    const items = asArray(res).map((a) => ({
      id: str(a.id),
      title: `${str((a.actor as Json)?.fullName, "مدیر")} — ${str(a.action)}`,
      timeAgo: isoToJalali(a.createdAt),
    }));
    return items.length ? items : null;
  } catch {
    return null;
  }
}

/* SMS templates */
const SMS_TEMPLATE_KEY_TO_BACKEND: Record<string, string> = {
  customer_otp: "otp",
  admin_otp: "admin-otp",
  check_reminder: "cheque-reminder",
  ticket_reply: "ticket-reply",
  order_created: "order-created",
  payment_success: "order-paid",
  order_status_changed: "order-status",
  wholesale_request_received: "wholesale-lead",
  account_created: "account-created",
};
export async function liveSaveSmsTemplate(
  key: string,
  body: string,
  enabled: boolean,
): Promise<void> {
  const backendKey = SMS_TEMPLATE_KEY_TO_BACKEND[key] ?? key;
  await apiRequest(
    `/api/v1/admin/sms-templates/${encodeURIComponent(backendKey)}`,
    { method: "PATCH", body: { body, enabled } },
  );
}

/* ------------------------------------------------------------------ */
/* SMS server log (live)                                               */
/* Backend: GET /api/v1/admin/sms-logs -> { items, meta } where items  */
/* are SmsLog rows { id, mobile, templateKey, provider, status,       */
/* text, providerRef, error, createdAt }; text is stored with OTP     */
/* codes already masked server-side.                                   */
/* ------------------------------------------------------------------ */

export interface LiveSmsLogEntry {
  id: string;
  mobile: string;
  templateKey: string | null;
  provider: string;
  status: string;
  text: string;
  error: string | null;
  createdAt: string;
}

/** Defensive OTP masking for display (server text is already masked). */
export function maskSmsText(text: string): string {
  return text
    .replace(/(کد[^0-9۰-۹]{0,24})[0-9۰-۹]{4,8}/g, "$1••••••")
    .replace(/\b\d{6}\b/g, "••••••");
}

export async function fetchLiveSmsLogs(
  limit = 50,
): Promise<{ entries: LiveSmsLogEntry[]; total: number }> {
  const res = await apiRequest<unknown>("/api/v1/admin/sms-logs", {
    query: { limit },
  });
  // Envelope variants: { data: items, meta } or { data: { items, meta } }.
  const container =
    res && typeof res === "object" && !Array.isArray(res)
      ? ((res as Json).data as Json | undefined)
      : undefined;
  const rows =
    container && !Array.isArray(container) ? asArray(container) : asArray(res);
  const meta =
    res && typeof res === "object"
      ? (((res as Json).meta as Json | undefined) ??
        (container && !Array.isArray(container)
          ? (container.meta as Json | undefined)
          : undefined))
      : undefined;
  return {
    entries: rows.map((raw) => ({
      id: str(raw.id),
      mobile: str(raw.mobile),
      templateKey: str(raw.templateKey) || null,
      provider: str(raw.provider),
      status: str(raw.status),
      text: maskSmsText(str(raw.text)),
      error: str(raw.error) || null,
      createdAt: str(raw.createdAt, new Date().toISOString()),
    })),
    total: meta ? num(meta.total, rows.length) : rows.length,
  };
}

/** Live test send goes through the server so it lands in the SMS log. */
export interface LiveSmsSettings {
  provider: "console" | "http" | "faraz";
  activeProvider: "console" | "http" | "faraz";
  hasApiKey: boolean;
  lineNumber: string;
  otpPatternCode: string;
  baseUrl: string;
  numberFormat: "english" | "persian";
}
function mapLiveSmsSettings(raw: Json): LiveSmsSettings {
  const data = (raw.data && typeof raw.data === "object" ? raw.data : raw) as Json;
  const provider = str(data.provider);
  const active = str(data.activeProvider);
  return {
    provider: provider === "http" || provider === "console" ? provider : "faraz",
    activeProvider: active === "http" || active === "faraz" ? active : "console",
    hasApiKey: data.hasApiKey === true,
    lineNumber: str(data.lineNumber),
    otpPatternCode: str(data.otpPatternCode),
    baseUrl: str(data.baseUrl) || "https://api.iranpayamak.com",
    numberFormat: str(data.numberFormat) === "persian" ? "persian" : "english",
  };
}
export async function fetchLiveSmsSettings(): Promise<LiveSmsSettings> {
  return mapLiveSmsSettings(await apiRequest<Json>("/api/v1/admin/sms/settings"));
}
/** Awaited save; empty apiKey keeps the stored key server-side. */
export async function liveSaveSmsSettings(input: {
  provider: string; apiKey?: string; lineNumber: string;
  otpPatternCode: string; baseUrl: string; numberFormat: string;
}): Promise<LiveSmsSettings> {
  return mapLiveSmsSettings(await apiRequest<Json>("/api/v1/admin/sms/settings", {
    method: "PUT", body: input,
  }));
}

export async function liveSendSmsTest(
  to: string,
  body: string,
): Promise<boolean> {
  const res = await apiRequest<Json>("/api/v1/admin/sms/test", {
    method: "POST",
    body: { to, body },
  });
  return res.ok !== false;
}

/* Inventory kardex (live movements; sample movements stay mock-only) */
export interface LiveStockMovement {
  id: string;
  date: string;
  productId: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  sku: string;
  type: string;
  delta: number;
  stockAfter: number;
  refCode?: string;
  reason?: string;
  note?: string;
  actorName: string;
}

const MOVEMENT_TYPE_MAP: Record<string, string> = {
  ONLINE_ORDER: "online_sale",
  ONLINE_SALE: "online_sale",
  POS_SALE: "in_store_sale",
  IN_STORE_SALE: "in_store_sale",
  SALES_INVOICE: "in_store_sale",
  PURCHASE: "wholesale_purchase",
  WHOLESALE_PURCHASE: "wholesale_purchase",
  MANUAL_ADJUSTMENT: "manual_adjustment",
  ADJUSTMENT: "manual_adjustment",
  RETURN: "return_cancel",
  CANCEL: "return_cancel",
  ORDER_CANCEL: "return_cancel",
};

export async function fetchLiveInventoryMovements(): Promise<
  LiveStockMovement[]
> {
  const res = await apiRequest<unknown>("/api/v1/admin/inventory/movements", {
    query: { limit: 100 },
  });
  return asArray(res)
    // Kardex must never surface test-data movements (DEEPTEST note/ref/
    // product/SKU); backend filters too, this guards stale responses.
    .filter(
      (raw) =>
        !isTestRecord(
          str(raw.note),
          str(raw.referenceCode, str(raw.refCode)),
          str(raw.productName, str((raw.product as Json)?.name)),
          str(raw.sku, str((raw.variant as Json)?.sku)),
        ),
    )
    .map((raw) => {
    const variant = (raw.variant as Json) ?? {};
    const product = (raw.product as Json) ?? (variant.product as Json) ?? {};
    const typeRaw = str(raw.type, str(raw.movementType, str(raw.reasonType)));
    return {
      id: str(raw.id),
      date: str(raw.createdAt, str(raw.date, new Date().toISOString())),
      productId: str(raw.productId, str(product.id)),
      productName: str(
        raw.productName,
        str(product.name, str(product.title, "محصول")),
      ),
      variantId: str(raw.variantId, str(variant.id)),
      variantLabel: str(
        raw.variantLabel,
        str(variant.weightLabel, str(variant.sku)),
      ),
      sku: str(raw.sku, str(variant.sku)),
      type: MOVEMENT_TYPE_MAP[typeRaw.toUpperCase()] ?? "manual_adjustment",
      delta: num(raw.delta ?? raw.quantityDelta ?? raw.quantity),
      stockAfter: num(raw.balanceAfter ?? raw.stockAfter ?? raw.balance),
      refCode: str(raw.referenceCode, str(raw.refCode)) || undefined,
      reason: str(raw.reason) || undefined,
      note: str(raw.note) || undefined,
      actorName: str(
        raw.actorName,
        str((raw.actor as Json)?.fullName, "سیستم"),
      ),
    };
    });
}
