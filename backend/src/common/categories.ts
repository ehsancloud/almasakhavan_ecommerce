/**
 * Hardcoded product categories (Rubik, 2026-12-26): exactly four —
 * برنج، زعفران، چای، هل. No admin CRUD; this is the backend source of
 * truth (frontend mirror: frontend/src/config/categories.ts).
 *
 * Legacy rice-variety rows (tarom/hashemi/sadri/fajr/smoked) stay in the
 * DB untouched; they map to `rice` for display/filtering. New/edited
 * products connect to a row with one of the four hardcoded slugs
 * (created on demand / by migration).
 */
export const HARDCODED_CATEGORIES = [
  { slug: 'rice', name: 'برنج', sortOrder: 0 },
  { slug: 'saffron', name: 'زعفران', sortOrder: 1 },
  { slug: 'tea', name: 'چای', sortOrder: 2 },
  { slug: 'cardamom', name: 'هل', sortOrder: 3 },
] as const;

export type HardcodedCategorySlug =
  (typeof HARDCODED_CATEGORIES)[number]['slug'];

export const LEGACY_CATEGORY_MAP: Record<string, HardcodedCategorySlug> = {
  tarom: 'rice',
  hashemi: 'rice',
  sadri: 'rice',
  fajr: 'rice',
  smoked: 'rice',
  rice: 'rice',
  saffron: 'saffron',
  tea: 'tea',
  cardamom: 'cardamom',
};

/** Stored/legacy slug → hardcoded slug, or null when unknown. */
export function normalizeCategorySlug(
  slug: string | null | undefined,
): HardcodedCategorySlug | null {
  if (!slug) return null;
  return LEGACY_CATEGORY_MAP[slug.trim().toLowerCase()] ?? null;
}

export function isHardcodedCategorySlug(
  value: string | null | undefined,
): value is HardcodedCategorySlug {
  return HARDCODED_CATEGORIES.some((c) => c.slug === value);
}

export function categoryLabel(slug: string | null | undefined): string {
  const normalized = normalizeCategorySlug(slug) ?? 'rice';
  return HARDCODED_CATEGORIES.find((c) => c.slug === normalized)?.name ?? 'برنج';
}

/**
 * DB slugs that belong to a hardcoded category, for filtering:
 * `rice` matches the legacy variety rows too, so older products show up
 * under برنج without rewriting their categoryId.
 */
export function dbSlugsForCategory(
  slug: string | null | undefined,
): string[] {
  const normalized = normalizeCategorySlug(slug);
  if (!normalized) return [];
  return Object.entries(LEGACY_CATEGORY_MAP)
    .filter(([, target]) => target === normalized)
    .map(([legacy]) => legacy);
}
