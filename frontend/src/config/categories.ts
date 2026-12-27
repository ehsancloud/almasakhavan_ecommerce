/**
 * Hardcoded product categories (Rubik, 2026-12-26): the store has exactly
 * four categories — برنج، زعفران، چای، هل. There is no admin CRUD for them;
 * this list is the single frontend source of truth (backend mirror:
 * backend/src/common/categories.ts — keep the two in sync).
 *
 * Legacy rice-variety slugs (tarom/hashemi/sadri/fajr/smoked) still exist
 * in the database on older products; they all map to «برنج» (rice) for
 * display and filtering, without a destructive data migration.
 */
export const HARDCODED_CATEGORIES = [
  { slug: "rice", label: "برنج" },
  { slug: "saffron", label: "زعفران" },
  { slug: "tea", label: "چای" },
  { slug: "cardamom", label: "هل" },
] as const;

export type ProductCategorySlug =
  (typeof HARDCODED_CATEGORIES)[number]["slug"];

/** Legacy DB category slug → hardcoded category slug. */
export const LEGACY_CATEGORY_MAP: Record<string, ProductCategorySlug> = {
  tarom: "rice",
  hashemi: "rice",
  sadri: "rice",
  fajr: "rice",
  smoked: "rice",
  rice: "rice",
  saffron: "saffron",
  tea: "tea",
  cardamom: "cardamom",
};

/** Any stored/legacy slug → one of the four hardcoded slugs (default rice). */
export function normalizeCategorySlug(
  slug: string | null | undefined,
): ProductCategorySlug {
  if (!slug) return "rice";
  return LEGACY_CATEGORY_MAP[slug.trim().toLowerCase()] ?? "rice";
}

export function isHardcodedCategorySlug(
  value: string | null | undefined,
): value is ProductCategorySlug {
  return HARDCODED_CATEGORIES.some((c) => c.slug === value);
}

export function categoryLabel(slug: string | null | undefined): string {
  const normalized = normalizeCategorySlug(slug);
  return (
    HARDCODED_CATEGORIES.find((c) => c.slug === normalized)?.label ?? "برنج"
  );
}
