"use client";

import { HARDCODED_CATEGORIES } from "@/config/categories";
import type { AdminCategory } from "@/lib/admin/catalog-types";

/**
 * Categories are hardcoded (برنج، زعفران، چای، هل — config/categories.ts).
 * There is no admin category CRUD anymore; this module only exposes the
 * fixed list in the AdminCategory shape the product form/list expect.
 * Legacy variety slugs on existing products map to «برنج» via
 * normalizeCategorySlug at display/filter time.
 */
export const INITIAL_ADMIN_CATEGORIES: AdminCategory[] =
  HARDCODED_CATEGORIES.map((category) => ({
    id: `cat-${category.slug}`,
    name: category.label,
    slug: category.slug,
    parentId: null,
    productCount: 0,
    status: "active" as const,
    description: "",
    createdAt: "2026-12-26T00:00:00+03:30",
  }));

export function getAdminCategoryById(
  idOrSlug: string,
): AdminCategory | undefined {
  return INITIAL_ADMIN_CATEGORIES.find(
    (category) => category.id === idOrSlug || category.slug === idOrSlug,
  );
}

export function useAdminCategories() {
  return { categories: INITIAL_ADMIN_CATEGORIES };
}
