"use client";

/**
 * LIVE API WIRING — mappers + fetchers for `NEXT_PUBLIC_API_MODE=live`.
 * Backend envelope is unwrapped in `@/api/client`; paginated calls return
 * `{ data, meta }`. Everything here maps backend shapes onto the existing
 * frontend domain types so components keep working unchanged.
 */
import { apiRequest } from "@/api/client";
import { normalizeMediaUrl } from "@/lib/media";
import type { CatalogProduct, ProductCategory } from "@/data/products";
import { getCategoryLabel, getCheapestCardVariant } from "@/data/products";
import { normalizeCategorySlug } from "@/config/categories";
import type { HomeProductItem } from "@/data/home";
import { PRODUCT_CATEGORIES, type CategoryItem } from "@/data/home";
import type {
  AdminProduct,
  AdminProductImage,
} from "@/lib/admin/catalog-types";
import type { AdminOrder, AdminOrderStatus } from "@/lib/admin/crm-types";
import type { DemoOrder, OrderStatus } from "@/lib/orders";
import type { ShippingMethodRecord } from "@/lib/shipping/store";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

type Json = Record<string, unknown>;

function asArray(value: unknown): Json[] {
  if (Array.isArray(value)) return value as Json[];
  if (value && typeof value === "object") {
    const data = (value as Json).data;
    if (Array.isArray(data)) return data as Json[];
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

/** Resolves backend media paths (relative or absolute) to a browser URL.
 * Delegates to the canonical normalizer: stored localhost:9000 storage
 * URLs become same-origin `/media/...` so images work over Tailscale. */
export function resolveMediaUrl(raw: unknown): string | null {
  return normalizeMediaUrl(raw);
}

const CATEGORY_FALLBACK_IMAGES: Record<string, string> = {
  rice: "/دسته بندی (1).png",
  saffron: "/saffron.svg",
  tea: "/tea.svg",
  cardamom: "/دسته بندی (5).png",
};

function fallbackImage(categorySlug: string): string {
  return CATEGORY_FALLBACK_IMAGES[categorySlug] ?? "/دسته بندی (1).png";
}

const BADGE_LABELS: Record<string, string> = {
  POPULAR: "پرفروش‌ترین",
  BEST_SELLER: "پرفروش",
  BESTSELLER: "پرفروش",
  NEW: "جدید",
  NEW_ARRIVAL: "جدید",
  DISCOUNT: "تخفیف ویژه",
  SALE: "تخفیف ویژه",
  SPECIAL: "پیشنهاد ویژه",
  SPECIAL_OFFER: "پیشنهاد ویژه",
  SPECIAL_DISCOUNT: "تخفیف ویژه",
  FEATURED: "محصول ویژه",
  PREMIUM: "ممتاز",
  LIMITED: "تعداد محدود",
  ORGANIC: "ارگانیک",
};

/**
 * Maps a backend badge value (enum string, or `{ label|type|name }` object)
 * to a Persian label. Unknown ALL_CAPS enums are hidden instead of leaking
 * raw backend values (e.g. BEST_SELLER) into the storefront.
 */
function mapBadgeLabel(raw: unknown): string | undefined {
  const value =
    typeof raw === "string"
      ? raw
      : raw && typeof raw === "object"
        ? str(
            (raw as Json).label,
            str((raw as Json).type, str((raw as Json).name)),
          )
        : "";
  if (!value) return undefined;
  const mapped = BADGE_LABELS[value.toUpperCase()];
  if (mapped) return mapped;
  return /^[A-Z][A-Z0-9_]*$/.test(value) ? undefined : value;
}

/* ------------------------------------------------------------------ */
/* Products / categories                                               */
/* ------------------------------------------------------------------ */

export interface LiveVariant {
  id: string;
  title?: string;
  weightLabel?: string;
  weight: number;
  price: number;
  originalPrice?: number;
  stock: number;
  sku?: string;
  active?: boolean;
}

function mapVariants(raw: unknown): LiveVariant[] {
  return asArray(raw)
    .map((v) => ({
      id: str(v.id),
      title: str(v.title) || undefined,
      weightLabel: str(v.weightLabel) || str(v.title) || undefined,
      weight: num(v.weightGrams ?? v.weight_grams, num(v.weightKg) * 1000),
      price: num(v.price),
      originalPrice:
        v.originalPrice != null
          ? num(v.originalPrice)
          : v.compareAtPrice != null
            ? num(v.compareAtPrice)
            : undefined,
      stock: num(v.availableStock ?? v.stock),
      sku: str(v.sku) || undefined,
      active: v.active !== false,
    }))
    .filter((v) => v.id && v.weight > 0)
    .sort((a, b) => a.weight - b.weight);
}

export function mapBackendProduct(raw: Json): CatalogProduct {
  const categoryRaw = str(raw.categorySlug, str((raw.category as Json)?.slug, "rice"));
  // Hardcoded categories: legacy variety slugs (tarom/…) map to برنج.
  const category: ProductCategory = normalizeCategorySlug(categoryRaw);
  const variants = mapVariants(raw.variants);
  const weights =
    variants.length > 0
      ? variants.map((v) => v.weight)
      : asArray(raw.weights).length > 0
        ? (raw.weights as number[])
        : [5000];
  const baseVariant =
    variants.find((v) => v.weight === 5000) ?? variants[0];
  const price = baseVariant?.price ?? num(raw.price);
  const originalPrice =
    baseVariant?.originalPrice ??
    (raw.originalPrice != null ? num(raw.originalPrice) : undefined);
  // Backend sends the same set three ways (images rows + gallery urls +
  // image=first). Prefer the rows (authoritative order = sortOrder, first
  // is primary), then gallery, then the single image; dedupe so the
  // gallery never shows each photo three times.
  const imageRows = asArray(raw.images)
    .map((i) => ({
      url: resolveMediaUrl(typeof (i as unknown) === "string" ? (i as unknown as string) : i.url),
      sortOrder: num((i as Json)?.sortOrder, Number.MAX_SAFE_INTEGER),
    }))
    .filter((i): i is { url: string; sortOrder: number } => Boolean(i.url))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((i) => i.url);
  const galleryRaw = [
    ...new Set(
      (imageRows.length > 0
        ? imageRows
        : [
            ...asArray(raw.gallery).map((g) =>
              resolveMediaUrl(typeof (g as unknown) === "string" ? (g as unknown as string) : (g as Json)?.url),
            ),
            resolveMediaUrl(raw.image),
          ]
      ).filter((u): u is string => Boolean(u)),
    ),
  ];
  const image = galleryRaw[0] ?? fallbackImage(category);
  const badgeLabel =
    mapBadgeLabel(raw.badge) ??
    (Array.isArray(raw.badges) ? mapBadgeLabel(raw.badges[0]) : undefined);
  const specs = asArray(raw.specs);
  const origin =
    str(specs.find((s) => str(s.key).includes("محل"))?.value) || "شمال ایران";
  const slug = str(raw.slug, str(raw.id));

  return {
    id: slug,
    title: str(raw.title, str(raw.name)),
    subtitle: str(raw.subtitle, getCategoryLabel(category)),
    description: str(raw.description),
    longDescription: str(raw.longDescription) || undefined,
    descriptionImage: resolveMediaUrl(raw.descriptionImage) ?? undefined,
    attributes: asArray(raw.attributes ?? raw.specs)
      .map((s) => ({ key: str(s.key), value: str(s.value) }))
      .filter((s) => s.key && s.value),
    // Admin-manual FAQs; always an array in live mode (empty hides tab).
    faqs: asArray(raw.faqs)
      .map((row) => ({
        question: str(row.question),
        answer: str(row.answer),
        sortOrder: num(row.sortOrder, Number.MAX_SAFE_INTEGER),
      }))
      .filter((row) => row.question && row.answer)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(({ question, answer }) => ({ question, answer })),
    category,
    quality: str(raw.qualityGrade) === "GRADE_2" ? "grade-2" : "grade-1",
    weights,
    price,
    originalPrice:
      originalPrice && originalPrice > price ? originalPrice : undefined,
    isDiscounted: Boolean(originalPrice && originalPrice > price),
    salesRank: 1000 - Math.min(999, num(raw.salesCount)),
    createdAt: str(raw.createdAt, new Date().toISOString()),
    image,
    gallery: galleryRaw.length > 0 ? galleryRaw : [image],
    imageFit: "contain",
    href: `/products/${slug}`,
    badge: badgeLabel
      ? { label: badgeLabel, variant: "green" }
      : undefined,
    rating: num(raw.rating ?? raw.ratingAvg),
    reviewCount: num(raw.reviewCount),
    liveReviews: Array.isArray(raw.reviews)
      ? asArray(raw.reviews).map((r) => ({
          id: str(r.id),
          authorName: str(
            r.authorName,
            str((r.customer as Json)?.fullName, str(r.customerName, "مشتری")),
          ),
          rating: num(r.rating, 5),
          comment: str(r.body, str(r.comment)),
          createdAt: str(r.createdAt),
        }))
      : undefined,
    origin,
    highlights: specs.slice(0, 4).map((s) => `${str(s.key)}: ${str(s.value)}`),
    variants: variants.length > 0 ? variants : undefined,
  };
}

export async function fetchLiveProducts(): Promise<CatalogProduct[]> {
  const res = await apiRequest<unknown>("/api/v1/products", {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendProduct);
}

export async function fetchLiveProduct(
  slug: string,
): Promise<CatalogProduct | null> {
  try {
    const res = await apiRequest<Json>(
      `/api/v1/products/${encodeURIComponent(slug)}`,
    );
    return res ? mapBackendProduct(res) : null;
  } catch {
    return null;
  }
}

export function catalogToHomeItem(product: CatalogProduct): HomeProductItem {
  // Cards always show (and add) the cheapest variant — price, compare-at,
  // label, stock and variant id all from that one variant.
  const card = getCheapestCardVariant(product);
  return {
    id: product.id,
    title: product.title,
    subtitle: product.subtitle,
    price: card.price,
    originalPrice: card.originalPrice,
    image: product.image,
    imageFit: product.imageFit,
    href: product.href,
    // Same badge assignment as catalog/detail: only the backend badge,
    // never an invented "پیشنهاد ویژه" on every home card.
    badge: product.badge,
    weightGrams: card.weightGrams,
    weightLabel: card.weightLabel,
    category: product.category,
    variantId: card.variantId,
    sku: card.sku,
    maxStock: card.stock,
    inStock: card.inStock,
  };
}

/**
 * Categories are hardcoded (برنج، زعفران، چای، هل); kept for call-site
 * compatibility, returns the fixed list without a network fetch.
 */
export async function fetchLiveCategories(): Promise<CategoryItem[]> {
  return PRODUCT_CATEGORIES;
}

/* ------------------------------------------------------------------ */
/* Admin products / orders (mapped onto existing store types)          */
/* ------------------------------------------------------------------ */

/** Ordered admin gallery rows (ids preserved for reorder/delete sync). */
export function mapBackendProductImages(raw: Json): AdminProductImage[] {
  const rows = asArray(raw.images)
    .map((i) => ({
      id: str((i as Json)?.id) || undefined,
      url: resolveMediaUrl(typeof (i as unknown) === "string" ? (i as unknown as string) : (i as Json)?.url) ?? "",
      thumbUrl:
        resolveMediaUrl((i as Json)?.thumbUrl) ?? undefined,
      alt: str((i as Json)?.alt) || undefined,
      sortOrder: num((i as Json)?.sortOrder, Number.MAX_SAFE_INTEGER),
    }))
    .filter((i) => i.url)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((i, index) => ({ ...i, sortOrder: index }));
  if (rows.length > 0) return rows;
  return asArray(raw.gallery)
    .map((g, index) => ({
      url: resolveMediaUrl(typeof (g as unknown) === "string" ? (g as unknown as string) : (g as Json)?.url) ?? "",
      sortOrder: index,
    }))
    .filter((i) => i.url);
}

export function mapBackendAdminProduct(raw: Json): AdminProduct {
  const catalog = mapBackendProduct(raw);
  const images = mapBackendProductImages(raw);
  const variants = (catalog.variants ?? []).map((v, idx) => ({
    id: v.id,
    sku: v.sku ?? "",
    // Variant title is authoritative; grams are only weight data. Deriving
    // the label from grams made a «۵ کیلوگرم» variant show as «۱ کیلوگرم».
    weightLabel:
      v.weightLabel ??
      (v.weight >= 1000 && v.weight % 1000 === 0
        ? `${v.weight / 1000} کیلوگرم`
        : `${v.weight} گرم`),
    weightValue: v.weight,
    price: v.price,
    originalPrice: v.originalPrice,
    active: true,
    stock: v.stock,
    lowStockThreshold: 10,
    sortOrder: idx,
  }));
  const lowestPool = variants.filter((v) => v.stock > 0);
  const lowest = variants.length
    ? (lowestPool.length > 0 ? lowestPool : variants).reduce((a, b) =>
        b.price < a.price ? b : a,
      )
    : null;
  return {
    id: str(raw.id, catalog.id),
    name: catalog.title,
    slug: catalog.id,
    categorySlug: catalog.category,
    categoryLabel: getCategoryLabel(catalog.category),
    description: catalog.description,
    longDescription: catalog.longDescription ?? "",
    descriptionImage: catalog.descriptionImage ?? "",
    specs: catalog.attributes ?? [],
    faqs: catalog.faqs ?? [],
    price: lowest?.price ?? catalog.price,
    originalPrice: lowest?.originalPrice ?? catalog.originalPrice,
    stock: variants.reduce((sum, v) => sum + v.stock, 0),
    unit: "کیسه",
    manageStock: true,
    status: str(raw.status, "ACTIVE") === "ACTIVE" ? "active" : "draft",
    image: images[0]?.url ?? catalog.image,
    images: images.length > 0 ? images : [{ url: catalog.image, sortOrder: 0 }],
    weight: lowest?.weightLabel ?? "۵ کیلوگرم",
    qualityGrade: catalog.quality === "grade-2" ? "درجه دو" : "درجه یک",
    salesCount: num(raw.salesCount),
    updatedAt: str(raw.updatedAt, new Date().toISOString()),
    variants,
  };
}

/** Public catalog mapped to admin shape (works without admin session). */
export async function fetchLiveAdminProducts(): Promise<AdminProduct[]> {
  const res = await apiRequest<unknown>("/api/v1/products", {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendAdminProduct);
}

const ADMIN_STATUS_MAP: Record<string, AdminOrderStatus> = {
  PENDING_REVIEW: "pending_review",
  PENDING: "pending_review",
  PAID: "paid",
  PROCESSING: "processing",
  PREPARING: "processing",
  SHIPPED: "processing",
  DELIVERED: "delivered",
  CANCELLED: "completed",
  CANCELED: "completed",
  REFUNDED: "completed",
};

export function mapBackendAdminOrder(raw: Json): AdminOrder {
  const customer = (raw.customer as Json) ?? {};
  const address = (raw.addressSnapshot as Json) ?? {};
  const createdAt = str(raw.createdAt, new Date().toISOString());
  const status = ADMIN_STATUS_MAP[str(raw.status)] ?? "pending_review";
  return {
    // Backend code is "#10004"; the canonical in-app code is "10004"
    // (display adds the #). Keeping the # broke detail-route lookups and
    // turned account "مشاهده" links into dead #anchors.
    code: str(raw.code, str(raw.number, str(raw.id))).replace(/^#+/, ""),
    backendStatus: str(raw.status) || undefined,
    paymentStatus: str(raw.paymentStatus) || undefined,
    customerId: str(raw.customerId, str(customer.id, "live-customer")),
    customerName: str(raw.customerName, str(customer.fullName, "مشتری")),
    customerMobile: str(raw.customerMobile, str(customer.mobile)),
    paymentMethod: "زرین‌پال (آنلاین)",
    shippingMethod: str(raw.shippingMethod, str(raw.shippingMethodName, "—")),
    shippingAddress:
      [address.province, address.city, address.fullAddress]
        .map((v) => str(v))
        .filter(Boolean)
        .join("، ") || "—",
    createdAt,
    status,
    items: asArray(raw.items).map((it) => ({
      productId: str(it.productId),
      variantId: str(it.variantId) || undefined,
      title: str(it.title, str(it.name)),
      weight: `${num(it.weightKg)} کیلوگرم`,
      quantity: num(it.quantity, 1),
      unitPrice: num(it.unitPrice),
      lineTotal:
        it.lineTotal != null
          ? num(it.lineTotal)
          : num(it.quantity, 1) * num(it.unitPrice),
      image: fallbackImage("rice"),
    })),
    subtotal: num(raw.subtotal),
    discount: num(raw.discount ?? raw.discountTotal),
    shippingCost: num(raw.shippingCost),
    total: num(raw.total),
    timelineDates: {
      submittedAt: createdAt,
      paidAt: str(raw.paymentStatus) === "PAID" ? createdAt : null,
      preparingAt:
        status === "processing" || status === "delivered" ? createdAt : null,
      deliveredAt: status === "delivered" ? createdAt : null,
    },
  };
}

export async function fetchLiveAdminOrders(): Promise<AdminOrder[]> {
  const res = await apiRequest<unknown>("/api/v1/admin/orders", {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendAdminOrder);
}

export interface AdminDashboardSummary {
  todaySales: number;
  todayOrders: number;
  sales30d: number;
  orders30d: number;
  pendingOrders: number;
  lowStockVariants: number;
  newCustomers30d: number;
  averageCart: number;
}

export async function fetchAdminDashboardSummary(): Promise<AdminDashboardSummary> {
  return apiRequest<AdminDashboardSummary>("/api/v1/admin/dashboard/summary");
}

export async function fetchPosDashboard(): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>("/api/v1/in-store/dashboard");
}

/* ------------------------------------------------------------------ */
/* Account orders                                                      */
/* ------------------------------------------------------------------ */

const ACCOUNT_STATUS_MAP: Record<string, OrderStatus> = {
  PENDING_REVIEW: "awaiting-payment",
  PENDING: "awaiting-payment",
  PAID: "processing",
  PROCESSING: "processing",
  PREPARING: "processing",
  SHIPPED: "shipped",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
  CANCELED: "cancelled",
  REFUNDED: "cancelled",
};

export function mapBackendAccountOrder(raw: Json): DemoOrder {
  const address = (raw.addressSnapshot as Json) ?? {};
  const createdAt = str(raw.createdAt, new Date().toISOString());
  const status =
    str(raw.paymentStatus) === "PAID" && str(raw.status) === "PENDING_REVIEW"
      ? "processing"
      : (ACCOUNT_STATUS_MAP[str(raw.status)] ?? "awaiting-payment");
  const nameParts = str(address.receiverName).split(" ");
  return {
    code: str(raw.code, str(raw.number, str(raw.id))).replace(/^#+/, ""),
    mobile: str(address.receiverMobile, str(raw.customerMobile)),
    createdAt,
    status,
    items: asArray(raw.items).map((it) => ({
      title: str(it.title, str(it.name)),
      weightLabel: `${num(it.weightKg)} کیلوگرم`,
      quantity: num(it.quantity, 1),
      unitPrice: num(it.unitPrice),
      image: fallbackImage("rice"),
      href: "/products",
    })),
    subtotal: num(raw.subtotal),
    shippingCost: num(raw.shippingCost),
    total: num(raw.total),
    shippingMethodId: "post",
    // Name snapshot from the backend; drives pickup wording
    // ("آماده تحویل حضوری" instead of "ارسال شده") in the timeline.
    shippingMethodTitle:
      str(raw.shippingMethod, str(raw.shippingMethodName)) || undefined,
    gatewayId: "zarinpal",
    recipient: {
      firstName: nameParts[0] ?? "",
      lastName: nameParts.slice(1).join(" "),
      province: str(address.province),
      city: str(address.city),
      address: str(address.fullAddress),
      postalCode: str(address.postalCode),
    },
    history: [{ status, at: createdAt }],
  };
}

export async function fetchLiveAccountOrders(): Promise<DemoOrder[]> {
  const res = await apiRequest<unknown>("/api/v1/account/orders", {
    query: { limit: 100 },
  });
  return asArray(res).map(mapBackendAccountOrder);
}

/* ------------------------------------------------------------------ */
/* Shipping / checkout / coupon                                        */
/* ------------------------------------------------------------------ */

export async function fetchLiveShippingMethods(): Promise<
  ShippingMethodRecord[]
> {
  const res = await apiRequest<unknown>("/api/v1/shipping-methods");
  return asArray(res).map((m, idx) => {
    const eta = str(m.eta, str(m.deliveryTimeText));
    const description = str(m.description);
    return {
      id: str(m.id),
      title: str(m.title, str(m.name)),
      price: num(m.price ?? m.baseCost),
      freeShippingThreshold:
        m.freeShippingThreshold != null
          ? num(m.freeShippingThreshold)
          : undefined,
      // Backend often sends only deliveryTimeText; keep it in `eta` alone so
      // checkout does not render the delivery time twice.
      description: description && description !== eta ? description : "",
      eta,
      active: m.active !== false,
      sortOrder: num(m.sortOrder, idx),
    };
  });
}

export interface CheckoutPreview {
  subtotal: number;
  discount: number;
  shippingCost: number;
  total: number;
}

export async function previewLiveCheckout(input: {
  items: { variantId: string; quantity: number }[];
  shippingMethodId: string;
  couponCode?: string;
}): Promise<CheckoutPreview> {
  const res = await apiRequest<Json>("/api/v1/checkout/preview", {
    method: "POST",
    body: input,
  });
  return {
    subtotal: num(res.subtotal),
    discount: num(res.discount ?? res.discountTotal),
    shippingCost: num(res.shippingCost),
    total: num(res.total),
  };
}

export async function validateLiveCoupon(
  code: string,
  subtotal: number,
): Promise<{ valid: boolean; discount: number; freeShipping: boolean; message?: string }> {
  const res = await apiRequest<Json>("/api/v1/discounts/validate", {
    method: "POST",
    body: { code, subtotal },
  });
  return {
    valid: res.valid !== false,
    discount: num(res.discount ?? res.discountAmount ?? res.amount),
    freeShipping: res.freeShipping === true,
    message: str(res.message) || undefined,
  };
}

export interface LiveOrderResult {
  orderCode: string;
  total: number;
  redirectUrl: string | null;
  authority?: string;
  walletBalance?: number;
}

export async function placeLiveOrder(input: {
  items: { variantId: string; quantity: number }[];
  shippingMethodId: string;
  /**
   * Preview total the customer saw; backend rejects (409) on mismatch
   * instead of silently charging a different amount.
   */
  expectedTotal?: number;
  /** ONLINE = gateway redirect; WALLET = debit customer wallet, no redirect. */
  paymentMethod?: "ONLINE" | "WALLET";
  address: {
    province: string;
    city: string;
    fullAddress: string;
    postalCode: string;
    receiverName: string;
    receiverMobile: string;
  };
  note?: string;
}): Promise<LiveOrderResult> {
  const res = await apiRequest<Json>("/api/v1/checkout/orders", {
    method: "POST",
    body: input,
    idempotencyKey: crypto.randomUUID(),
  });
  const payment = (res.payment as Json) ?? {};
  return {
    orderCode: str(res.orderCode, str((res.order as Json)?.code)),
    total: num(res.total, num((res.order as Json)?.total)),
    redirectUrl: str(payment.redirectUrl) || null,
    authority: str(payment.authority) || undefined,
    walletBalance: res.wallet ? num((res.wallet as Json).balance) : undefined,
  };
}

/**
 * Syncs local cart lines + coupon into the server cart before checkout.
 * Replace semantics: the server cart is cleared first, because
 * POST /cart/items increments quantities — without the DELETE, repeated
 * submits (or a retry after a failed payment) would accumulate lines and
 * double-count quantities in the created order.
 */
export async function syncLiveCart(
  items: { variantId: string; quantity: number }[],
  couponCode?: string | null,
): Promise<void> {
  await apiRequest("/api/v1/cart", { method: "DELETE" });
  for (const item of items) {
    await apiRequest("/api/v1/cart/items", { method: "POST", body: item });
  }
  if (couponCode) {
    await apiRequest("/api/v1/cart/coupon", {
      method: "POST",
      body: { code: couponCode },
    });
  }
}

/** Clears the server cart after an order is created / paid (best effort). */
export async function clearLiveCart(): Promise<void> {
  try {
    await apiRequest("/api/v1/cart", { method: "DELETE" });
  } catch {
    // Order creation already converted the cart server-side; a failed
    // clear must never block the payment return flow.
  }
}

/* ------------------------------------------------------------------ */
/* Wallet                                                              */
/* ------------------------------------------------------------------ */

export interface WalletTransaction {
  id: string;
  type: "DEPOSIT" | "PAYMENT" | "REFUND" | "ADJUSTMENT" | string;
  status: "PENDING" | "COMPLETED" | "FAILED" | string;
  /** Signed Toman: + credit, - debit. */
  amount: number;
  balanceAfter: number;
  description?: string | null;
  createdAt: string;
}

export interface LiveWallet {
  balance: number;
  transactions: WalletTransaction[];
}

export async function fetchLiveWallet(): Promise<LiveWallet> {
  const res = await apiRequest<Json>("/api/v1/account/wallet");
  return {
    balance: num(res.balance),
    transactions: asArray(res.transactions).map((t) => ({
      id: str(t.id),
      type: str(t.type),
      status: str(t.status),
      amount: num(t.amount),
      balanceAfter: num(t.balanceAfter),
      description: str(t.description) || null,
      createdAt: str(t.createdAt),
    })),
  };
}

export async function startLiveWalletDeposit(
  amount: number,
): Promise<{ redirectUrl: string | null; amount: number }> {
  const res = await apiRequest<Json>("/api/v1/account/wallet/deposit", {
    method: "POST",
    body: { amount },
    idempotencyKey: crypto.randomUUID(),
  });
  return { redirectUrl: str(res.redirectUrl) || null, amount: num(res.amount, amount) };
}

/* ------------------------------------------------------------------ */
/* Applied coupon handoff cart -> checkout (session-scoped)            */
/* ------------------------------------------------------------------ */

const COUPON_STORAGE_KEY = "almas_applied_coupon";

export function saveAppliedCoupon(code: string | null): void {
  try {
    if (code) window.sessionStorage.setItem(COUPON_STORAGE_KEY, code);
    else window.sessionStorage.removeItem(COUPON_STORAGE_KEY);
  } catch {
    // Storage unavailable; checkout simply starts without a coupon.
  }
}

export function loadAppliedCoupon(): string | null {
  try {
    return window.sessionStorage.getItem(COUPON_STORAGE_KEY);
  } catch {
    return null;
  }
}
