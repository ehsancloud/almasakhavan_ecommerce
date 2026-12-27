import {
  CATALOG_PRODUCTS,
  getCategoryLabel,
  type CatalogProduct,
} from "@/data/products";

/**
 * Persian-aware normalization used for matching.
 * - unifies Arabic/Persian variants (ي→ی، ك→ک، ة→ه)
 * - strips diacritics, tatweel and zero-width characters
 * - collapses whitespace
 */
export function normalizeQuery(value: string): string {
  return value
    .replace(/[\u064A\u0649]/g, "ی")
    .replace(/\u0643/g, "ک")
    .replace(/\u0629/g, "ه")
    .replace(/[\u064B-\u0652\u0640\u200B-\u200F\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function tokenize(value: string): string[] {
  const normalized = normalizeQuery(value);
  return normalized ? normalized.split(" ") : [];
}

function scoreProduct(product: CatalogProduct, tokens: string[], phrase: string): number {
  const title = normalizeQuery(product.title);
  const subtitle = normalizeQuery(product.subtitle);
  const category = normalizeQuery(getCategoryLabel(product.category));
  const origin = normalizeQuery(product.origin);
  const description = normalizeQuery(product.description);
  const highlights = normalizeQuery(product.highlights.join(" "));

  let score = 0;

  if (phrase) {
    if (title === phrase) score += 200;
    else if (title.startsWith(phrase)) score += 150;
    else if (title.includes(phrase)) score += 100;
    if (subtitle.includes(phrase)) score += 45;
    if (category.includes(phrase)) score += 40;
    if (highlights.includes(phrase)) score += 25;
    if (origin.includes(phrase)) score += 20;
    if (description.includes(phrase)) score += 12;
  }

  for (const token of tokens) {
    let tokenScore = 0;
    if (title.includes(token)) tokenScore = Math.max(tokenScore, 40);
    if (subtitle.includes(token)) tokenScore = Math.max(tokenScore, 22);
    if (category.includes(token)) tokenScore = Math.max(tokenScore, 20);
    if (highlights.includes(token)) tokenScore = Math.max(tokenScore, 14);
    if (origin.includes(token)) tokenScore = Math.max(tokenScore, 12);
    if (description.includes(token)) tokenScore = Math.max(tokenScore, 8);
    // every token must match somewhere, otherwise the product is irrelevant
    if (tokenScore === 0) return 0;
    score += tokenScore;
  }

  return score;
}

export interface ProductSearchResult {
  product: CatalogProduct;
  score: number;
}

/** Ranked product search over the local catalog (highest score first, then best seller). */
export function searchProducts(
  query: string,
  limit = 5,
  products: readonly CatalogProduct[] = CATALOG_PRODUCTS,
): ProductSearchResult[] {
  const phrase = normalizeQuery(query);
  if (!phrase) return [];
  const tokens = tokenize(query);

  return products
    .map((product) => ({
      product,
      score: scoreProduct(product, tokens, phrase),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.product.salesRank - b.product.salesRank)
    .slice(0, limit);
}

export function buildSearchHref(query: string): string {
  const trimmed = query.trim();
  return trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : "/products";
}
