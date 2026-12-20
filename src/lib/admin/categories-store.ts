"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveAdminCategories,
  fireLive,
  isBackendId,
  liveCreateCategory,
  liveDeleteCategory,
  liveEnabled,
  liveUpdateCategory,
} from "@/lib/live-mutations";
import type {
  AdminCategory,
  AdminCategoryInput,
} from "@/lib/admin/catalog-types";
import { isTestRecord } from "@/lib/customers/customer-counts";

/**
 * CATEGORIES MOCK ADAPTER — single seam to replace with `/api/admin/categories`.
 */

const STORAGE_KEY = "almasakhavan_admin_categories_v1";
const CHANGE_EVENT = "almasakhavan:admin-categories";

/**
 * Baseline KPI totals matching Stage 2 spec:
 * کل دسته‌ها: ۱۲ | دسته‌های فعال: ۱۰ | محصولات دسته‌بندی‌شده: ۲۱۸ | بدون دسته: ۱۴
 */
export const CATEGORIES_BASELINE = {
  total: 12,
  active: 10,
  categorizedProducts: 218,
  uncategorizedProducts: 14,
} as const;

export const INITIAL_ADMIN_CATEGORIES: AdminCategory[] = [
  {
    id: "cat-tarom",
    name: "برنج طارم",
    slug: "tarom",
    parentId: null,
    productCount: 42,
    status: "active",
    description: "انواع برنج طارم معطر و خوش‌پخت مازندران",
    createdAt: "2025-12-16T09:00:00+03:30",
  },
  {
    id: "cat-hashemi",
    name: "برنج هاشمی",
    slug: "hashemi",
    parentId: null,
    productCount: 38,
    status: "active",
    description: "برنج اصیل هاشمی گیلان با عطر ماندگار",
    createdAt: "2025-12-14T10:15:00+03:30",
  },
  {
    id: "cat-sadri",
    name: "برنج صدری",
    slug: "sadri",
    parentId: null,
    productCount: 29,
    status: "active",
    description: "دانه‌های کشیده، مجلسی و ممتاز صدری",
    createdAt: "2025-12-12T11:30:00+03:30",
  },
  {
    id: "cat-fajr",
    name: "برنج فجر",
    slug: "fajr",
    parentId: null,
    productCount: 24,
    status: "active",
    description: "برنج پرمحصول، خوش‌پخت و اقتصادی فجر",
    createdAt: "2025-12-10T14:00:00+03:30",
  },
  {
    id: "cat-smoked",
    name: "برنج دودی",
    slug: "smoked",
    parentId: null,
    productCount: 18,
    status: "active",
    description: "برنج دودی سنتی با عطر هیزمی اصیل شمال",
    createdAt: "2025-12-08T09:40:00+03:30",
  },
  {
    id: "cat-saffron",
    name: "زعفران",
    slug: "saffron",
    parentId: null,
    productCount: 15,
    status: "active",
    description: "زعفران نگین، سرگل و دخترپیچ قائنات",
    createdAt: "2025-12-04T12:20:00+03:30",
  },
  {
    id: "cat-tea",
    name: "چای",
    slug: "tea",
    parentId: null,
    productCount: 14,
    status: "active",
    description: "چای بهاره، سیاه، سبز و ارل‌گری لاهیجان",
    createdAt: "2025-12-01T15:10:00+03:30",
  },
  {
    id: "cat-tarom-hashemi",
    name: "طارم هاشمی",
    slug: "tarom-hashemi",
    parentId: "cat-tarom",
    productCount: 16,
    status: "active",
    description: "زیرمجموعه‌ی برنج طارم با کیفیت مجلسی",
    createdAt: "2025-11-28T10:00:00+03:30",
  },
  {
    id: "cat-sadri-domsiah",
    name: "صدری دم‌سیاه",
    slug: "sadri-domsiah",
    parentId: "cat-sadri",
    productCount: 11,
    status: "active",
    description: "گونه ویژه و کم‌یاب صدری دم‌سیاه",
    createdAt: "2025-11-22T13:30:00+03:30",
  },
  {
    id: "cat-wholesale",
    name: "بسته‌های عمده و رستورانی",
    slug: "wholesale-packs",
    parentId: null,
    productCount: 11,
    status: "active",
    description: "کیسه‌های ۲۰ و ۵۰ کیلوگرمی ویژه‌ی همکاران",
    createdAt: "2025-11-18T09:20:00+03:30",
  },
  {
    id: "cat-gift-box",
    name: "پک‌های هدیه",
    slug: "gift-boxes",
    parentId: null,
    productCount: 0,
    status: "inactive",
    description: "بسته‌بندی‌های مناسبتی نوروز و هدیه سازمانی",
    createdAt: "2025-11-10T16:45:00+03:30",
  },
  {
    id: "cat-organic",
    name: "برنج ارگانیک",
    slug: "organic-rice",
    parentId: null,
    productCount: 0,
    status: "inactive",
    description: "محصولات برداشت‌شده بدون سموم شیمیایی",
    createdAt: "2025-11-02T11:00:00+03:30",
  },
];

function readCategories(): AdminCategory[] {
  if (typeof window === "undefined") return INITIAL_ADMIN_CATEGORIES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ADMIN_CATEGORIES;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? (parsed as AdminCategory[])
      : INITIAL_ADMIN_CATEGORIES;
  } catch {
    return INITIAL_ADMIN_CATEGORIES;
  }
}

function writeCategories(items: AdminCategory[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function getAdminCategoryById(id: string): AdminCategory | null {
  return readCategories().find((item) => item.id === id) ?? null;
}

export function createAdminCategory(input: AdminCategoryInput): AdminCategory {
  const current = readCategories();
  const next: AdminCategory = {
    id: `cat-${Date.now()}`,
    name: input.name.trim(),
    slug: input.slug.trim().toLowerCase(),
    parentId: input.parentId || null,
    productCount: 0,
    status: input.status,
    description: input.description.trim(),
    createdAt: new Date().toISOString(),
  };
  writeCategories([next, ...current]);
  if (liveEnabled()) {
    fireLive(
      "category create",
      liveCreateCategory(input).then((created) => {
        writeCategories(
          readCategories().map((item) =>
            item.id === next.id
              ? { ...created, description: next.description, parentId: next.parentId }
              : item,
          ),
        );
      }),
    );
  }
  return next;
}

export function updateAdminCategory(
  id: string,
  input: AdminCategoryInput,
): AdminCategory | null {
  const current = readCategories();
  const index = current.findIndex((item) => item.id === id);
  if (index === -1) return null;

  const updated: AdminCategory = {
    ...current[index],
    name: input.name.trim(),
    slug: input.slug.trim().toLowerCase(),
    parentId: input.parentId === id ? null : input.parentId || null,
    status: input.status,
    description: input.description.trim(),
  };
  const next = [...current];
  next[index] = updated;
  writeCategories(next);
  if (liveEnabled()) {
    const work = isBackendId(id)
      ? liveUpdateCategory(id, input)
      : liveCreateCategory(input);
    fireLive(
      "category update",
      work.then((saved) => {
        writeCategories(
          readCategories().map((item) =>
            item.id === id
              ? { ...saved, description: updated.description, parentId: updated.parentId }
              : item,
          ),
        );
      }),
    );
  }
  return updated;
}

export function deleteAdminCategory(id: string): boolean {
  const current = readCategories();
  const next = current
    .filter((item) => item.id !== id)
    .map((item) => (item.parentId === id ? { ...item, parentId: null } : item));
  if (next.length === current.length) return false;
  writeCategories(next);
  if (liveEnabled() && isBackendId(id)) {
    fireLive("category delete", liveDeleteCategory(id));
  }
  return true;
}

export function getCategoryStats(items: readonly AdminCategory[]) {
  const baseActive = INITIAL_ADMIN_CATEGORIES.filter((c) => c.status === "active").length;
  const activeCount = items.filter((c) => c.status === "active").length;
  if (IS_LIVE_API) {
    return {
      total: items.length,
      active: activeCount,
      categorizedProducts: items.reduce((sum, c) => sum + c.productCount, 0),
      uncategorizedProducts: 0,
    };
  }
  return {
    total: CATEGORIES_BASELINE.total + (items.length - INITIAL_ADMIN_CATEGORIES.length),
    active: CATEGORIES_BASELINE.active + (activeCount - baseActive),
    categorizedProducts: CATEGORIES_BASELINE.categorizedProducts,
    uncategorizedProducts: CATEGORIES_BASELINE.uncategorizedProducts,
  };
}

function subscribe(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

const SERVER_SNAPSHOT = JSON.stringify(INITIAL_ADMIN_CATEGORIES);

function getSnapshot(): string {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? SERVER_SNAPSHOT;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

let lastLiveCategoriesSync = 0;
let liveCategoriesSyncDone = false;
function syncLiveCategories(onDone?: () => void) {
  if (!IS_LIVE_API) return;
  if (Date.now() - lastLiveCategoriesSync < 30_000) {
    if (liveCategoriesSyncDone) onDone?.();
    return;
  }
  lastLiveCategoriesSync = Date.now();
  fetchLiveAdminCategories()
    .then((categories) =>
      // Soft-deleted test categories must not survive in localStorage.
      writeCategories(
        categories.filter((c) => !isTestRecord(c.name, c.slug)),
      ),
    )
    .catch(() => {
      lastLiveCategoriesSync = 0;
    })
    .finally(() => {
      liveCategoriesSyncDone = true;
      onDone?.();
    });
}

export function useAdminCategories(): { categories: AdminCategory[]; ready: boolean } {
  const [liveReady, setLiveReady] = useState(
    !IS_LIVE_API || liveCategoriesSyncDone,
  );
  useEffect(() => {
    syncLiveCategories(() => setLiveReady(true));
  }, []);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  // Live mode: no sample/stale categories (incl. DEEPTEST) before sync.
  if (IS_LIVE_API && !liveReady) return { categories: [], ready: false };
  try {
    const parsed = JSON.parse(raw) as AdminCategory[];
    const categories = Array.isArray(parsed)
      ? parsed
      : INITIAL_ADMIN_CATEGORIES;
    return {
      categories: IS_LIVE_API
        ? categories.filter((c) => !isTestRecord(c.name, c.slug))
        : categories,
      ready: true,
    };
  } catch {
    return {
      categories: IS_LIVE_API ? [] : INITIAL_ADMIN_CATEGORIES,
      ready: true,
    };
  }
}
