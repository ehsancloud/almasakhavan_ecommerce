"use client";

import { useEffect, useSyncExternalStore } from "react";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveAdminReviews,
  fireLive,
  isBackendId,
  liveEnabled,
  liveModerateReview,
  liveSubmitReview,
} from "@/lib/live-mutations";
import { INITIAL_ADMIN_ORDERS } from "@/lib/admin/orders-store";
import { STORAGE_KEYS } from "@/lib/config/storage-keys";
import { toCanonicalMobile } from "@/lib/mobile";

/**
 * VERIFIED-BUYER PRODUCT REVIEWS STORE (D06 / A02).
 * Only users with a paid order containing the product may submit a review.
 * Reviews enter `pending` and appear on the storefront only after admin approval.
 */

export const REVIEWS_STORAGE_KEY = STORAGE_KEYS.productReviews;
const REVIEWS_EVENT = "almasakhavan:reviews";

export type ReviewStatus = "pending" | "approved" | "rejected";

export interface ProductReviewRecord {
  id: string;
  productId: string;
  productName: string;
  customerMobile: string;
  authorName: string;
  rating: number; // 1..5
  comment: string;
  status: ReviewStatus;
  adminReply?: string;
  createdAt: string; // ISO
}

export const INITIAL_PRODUCT_REVIEWS: ProductReviewRecord[] = [
  {
    id: "rev-1",
    productId: "tarom-hashemi",
    productName: "برنج طارم هاشمی",
    customerMobile: "09123456789",
    authorName: "سارا رضایی",
    rating: 5,
    comment: "عطر و قد کشیدن دانه فوق‌العاده بود؛ بسته‌بندی تمیز و ارسال سریع.",
    status: "approved",
    adminReply: "سپاس از اعتماد شما خانم رضایی عزیز، نوش جان!",
    createdAt: "2025-12-12T14:20:00+03:30",
  },
  {
    id: "rev-2",
    productId: "hashemi-momtaz",
    productName: "برنج هاشمی ممتاز",
    customerMobile: "09121112233",
    authorName: "مهدی کریمی",
    rating: 4,
    comment: "کیفیت پخت خیلی خوبه و دانه‌ها یکدست هستند.",
    status: "approved",
    createdAt: "2025-12-10T11:10:00+03:30",
  },
  {
    id: "rev-3",
    productId: "sadri",
    productName: "برنج صدری",
    customerMobile: "09124445566",
    authorName: "الهام محمدی",
    rating: 5,
    comment: "برای مهمانی استفاده کردم و همه از عطرش تعریف کردند.",
    status: "pending",
    createdAt: "2025-12-16T09:45:00+03:30",
  },
  {
    id: "rev-4",
    productId: "fajr-classic",
    productName: "برنج فجر",
    customerMobile: "09357778899",
    authorName: "رضا حسینی",
    rating: 4,
    comment: "نسبت به قیمت کیفیت بسیار خوبی دارد، مناسب مصرف روزانه.",
    status: "pending",
    createdAt: "2025-12-17T16:05:00+03:30",
  },
];

function readReviews(): ProductReviewRecord[] {
  if (typeof window === "undefined") return INITIAL_PRODUCT_REVIEWS;
  try {
    const raw = window.localStorage.getItem(REVIEWS_STORAGE_KEY);
    if (!raw) return INITIAL_PRODUCT_REVIEWS;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as ProductReviewRecord[])
      : INITIAL_PRODUCT_REVIEWS;
  } catch {
    return INITIAL_PRODUCT_REVIEWS;
  }
}

function writeReviews(items: ProductReviewRecord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors.
  }
  window.dispatchEvent(new Event(REVIEWS_EVENT));
}

/**
 * Checks whether a canonical mobile has at least one paid order (or settled in-store invoice)
 * containing the given product ID/slug (D06 / A02).
 */
export function hasVerifiedPurchase(
  mobile: string | null | undefined,
  productIdOrSlug: string,
): boolean {
  const canonical = toCanonicalMobile(mobile ?? "");
  if (!canonical) return false;
  if (typeof window === "undefined") return false;

  const paidStatuses = new Set(["paid", "processing", "delivered", "completed", "shipped"]);

  try {
    // 1. Check account/checkout orders on this device
    const rawAcc = window.localStorage.getItem(STORAGE_KEYS.accountOrders);
    if (rawAcc) {
      const accOrders = JSON.parse(rawAcc) as {
        order?: {
          mobile?: string;
          status?: string;
          items?: { href?: string; title?: string }[];
        };
      }[];
      if (
        accOrders.some(
          (entry) =>
            toCanonicalMobile(entry.order?.mobile ?? "") === canonical &&
            paidStatuses.has(entry.order?.status ?? "") &&
            entry.order?.items?.some((item) =>
              (item.href ?? "").includes(productIdOrSlug),
            ),
        )
      ) {
        return true;
      }
    }

    // 2. Check admin orders store
    const rawAdm = window.localStorage.getItem("almasakhavan_admin_orders_v1");
    const admOrders = rawAdm
      ? (JSON.parse(rawAdm) as typeof INITIAL_ADMIN_ORDERS)
      : INITIAL_ADMIN_ORDERS;
    if (
      admOrders.some(
        (ord) =>
          toCanonicalMobile(ord.customerMobile) === canonical &&
          paidStatuses.has(ord.status) &&
          ord.items.some((i) => i.productId === productIdOrSlug),
      )
    ) {
      return true;
    }

    // 3. Check settled in-store invoices (unified customer per D02)
    const rawInStore = window.localStorage.getItem("almasakhavan_instore_invoices_v1");
    const rawCust = window.localStorage.getItem("almasakhavan_unified_customers_v1");
    if (rawInStore && rawCust) {
      const custList = JSON.parse(rawCust) as { id: string; mobile: string }[];
      const matchedCustIds = new Set(
        custList
          .filter((c) => toCanonicalMobile(c.mobile) === canonical)
          .map((c) => c.id),
      );
      const invoices = JSON.parse(rawInStore) as {
        customerId: string;
        status: string;
        items: { productId: string }[];
      }[];
      if (
        invoices.some(
          (inv) =>
            matchedCustIds.has(inv.customerId) &&
            inv.status === "settled" &&
            inv.items.some((i) => i.productId === productIdOrSlug),
        )
      ) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export function submitPendingReview(input: {
  productId: string;
  productName: string;
  customerMobile: string;
  authorName: string;
  rating: number;
  comment: string;
}): ProductReviewRecord {
  const review: ProductReviewRecord = {
    id: `rev-${Date.now().toString(36)}`,
    productId: input.productId,
    productName: input.productName,
    customerMobile: toCanonicalMobile(input.customerMobile) ?? input.customerMobile,
    authorName: input.authorName.trim(),
    rating: Math.min(5, Math.max(1, Math.round(input.rating))),
    comment: input.comment.trim(),
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  writeReviews([review, ...readReviews()]);
  if (liveEnabled()) {
    fireLive(
      "review submit",
      liveSubmitReview({
        productId: input.productId,
        rating: review.rating,
        comment: review.comment,
      }),
    );
  }
  return review;
}

export function updateReviewStatus(id: string, status: ReviewStatus) {
  writeReviews(
    readReviews().map((r) => (r.id === id ? { ...r, status } : r)),
  );
  if (liveEnabled() && isBackendId(id)) {
    fireLive("review moderate", liveModerateReview(id, status));
  }
}

export function replyToReview(id: string, reply: string) {
  writeReviews(
    readReviews().map((r) =>
      r.id === id ? { ...r, adminReply: reply.trim() } : r,
    ),
  );
}

export function deleteReview(id: string) {
  writeReviews(readReviews().filter((r) => r.id !== id));
}

function subscribe(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === REVIEWS_STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener(REVIEWS_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(REVIEWS_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

const SERVER_SNAPSHOT = JSON.stringify(INITIAL_PRODUCT_REVIEWS);

function getSnapshot(): string {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    return window.localStorage.getItem(REVIEWS_STORAGE_KEY) ?? SERVER_SNAPSHOT;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

let lastLiveReviewsSync = 0;
function syncLiveReviews() {
  if (!IS_LIVE_API || Date.now() - lastLiveReviewsSync < 30_000) return;
  lastLiveReviewsSync = Date.now();
  fetchLiveAdminReviews()
    .then((reviews) => {
      // Preserve local-only admin replies across the refresh.
      const replies = new Map(
        readReviews()
          .filter((r) => r.adminReply)
          .map((r) => [r.id, r.adminReply]),
      );
      writeReviews(
        reviews.map((r) => ({ ...r, adminReply: replies.get(r.id) })),
      );
    })
    .catch(() => {
      lastLiveReviewsSync = 0;
    });
}

export function useProductReviews() {
  useEffect(syncLiveReviews, []);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  let reviews: ProductReviewRecord[] = INITIAL_PRODUCT_REVIEWS;
  try {
    const parsed = JSON.parse(raw) as ProductReviewRecord[];
    if (Array.isArray(parsed)) reviews = parsed;
  } catch {
    reviews = INITIAL_PRODUCT_REVIEWS;
  }
  return { reviews, ready: true };
}
