import type { ProductBadgeConfig } from "@/components/product/product-card";
import {
  CATALOG_PRODUCTS,
  getCategoryDisplayName,
  getCheapestCardVariant,
  type ProductCategory,
} from "@/data/products";

export interface HomeProductItem {
  id: string;
  title: string;
  subtitle: string;
  price: number;
  originalPrice?: number;
  image: string;
  imageFit?: "cover" | "contain";
  href: string;
  badge?: ProductBadgeConfig;
  /** Default cart weight in grams (falls back to 5000g for legacy rice items). */
  weightGrams?: number;
  /** Variant display title for cart lines (authoritative over grams). */
  weightLabel?: string;
  category?: ProductCategory;
  /** Live backend variant for cart/checkout (live mode). */
  variantId?: string;
  sku?: string;
  maxStock?: number;
  /** False only when stock data says every variant is out of stock. */
  inStock?: boolean;
}

/** Single source for the home best-sellers row size: the section slices to
 * this and the admin home-settings description derives its label from it.
 * (Desktop grid is 4 columns; live mode previously leaked a 5th card.) */
export const HOME_BEST_SELLERS_COUNT = 4;

const BEST_SELLER_BADGES: Record<string, ProductBadgeConfig> = {
  sadri: { label: "تخفیف ویژه", variant: "green" },
  "irani-grade-1": { label: "انتخاب محبوب", variant: "green" },
  "hashemi-momtaz": { label: "تخفیف ویژه", variant: "green" },
  "tarom-hashemi": { label: "پرفروش‌ترین", variant: "green", icon: "flame" },
};

/** Mock-mode best sellers, derived from the catalog so card pricing
 * follows the same cheapest-variant rule as live cards. */
export const BEST_SELLER_PRODUCTS: HomeProductItem[] = [
  "sadri",
  "irani-grade-1",
  "hashemi-momtaz",
  "tarom-hashemi",
]
  .map((id) => CATALOG_PRODUCTS.find((product) => product.id === id))
  .filter((product) => product !== undefined)
  .map((product) => ({
    ...toHomeProduct(product),
    badge: BEST_SELLER_BADGES[product.id],
  }));

export interface PromoBannerItem {
  id: string;
  alt: string;
  image: string;
  href: string;
  orderClass: string;
}

/**
 * Homepage promo cards (تخفیف ویژه / فروش عمده). They live below
 * Bestsellers, their original spot; the 2x2 grid below the hero is the
 * four hardcoded categories instead (category-grid-section.tsx).
 */
export const PROMO_BANNERS: PromoBannerItem[] = [
  {
    id: "special-discount",
    alt: "تخفیف ویژه - فرصت را از دست ندهید! مشاهده تخفیف‌ها",
    image: "/11.jpeg",
    href: "/products?discount=true",
    orderClass: "order-2 lg:order-1",
  },
  {
    id: "wholesale",
    alt: "ثبت درخواست خرید عمده برنج و تماس کارشناسان فروش",
    image: "/12.png",
    href: "/wholesale",
    orderClass: "order-1 lg:order-2",
  },
];

export interface CategoryItem {
  id: string;
  title: string;
  /** Slogan baked into the banner artwork (kept for alt/aria text). */
  slogan: string;
  /** Full designed banner card (title/slogan/button baked in) — home 2×2. */
  image: string;
  /** Photo-side crop of the same banner (no baked text) — header/mobile mini-cards. */
  thumbImage: string;
  alt: string;
  href: string;
}

/**
 * The four hardcoded categories (برنج، زعفران، چای، هل — see
 * config/categories.ts) with Rubik's final designed banner cards
 * (public/categories/, supplied 2026-12-27). `image` is the full banner
 * used as-is on the home 2×2 grid; `thumbImage` is the photo-side crop
 * used by the header dropdown / mobile menu mini-cards, where the baked
 * banner text would be unreadably small. Single source: swapping these
 * paths updates home, header and mobile together.
 */
export const PRODUCT_CATEGORIES: CategoryItem[] = [
  {
    id: "rice",
    title: "برنج",
    slogan: "تضمین کیفیت و تازگی!",
    image: "/categories/rice.webp",
    thumbImage: "/categories/rice-thumb.webp",
    alt: "برنج — تضمین کیفیت و تازگی! مشاهده محصولات",
    href: "/products?category=rice",
  },
  {
    id: "saffron",
    title: "زعفران",
    slogan: "با کیفیت، اصیل و مرغوب!",
    image: "/categories/saffron.webp",
    thumbImage: "/categories/saffron-thumb.webp",
    alt: "زعفران — با کیفیت، اصیل و مرغوب! مشاهده محصولات",
    href: "/products?category=saffron",
  },
  {
    id: "tea",
    title: "چای",
    slogan: "طعم اصیل ایرانی!",
    image: "/categories/tea.webp",
    thumbImage: "/categories/tea-thumb.webp",
    alt: "چای — طعم اصیل ایرانی! مشاهده محصولات",
    href: "/products?category=tea",
  },
  {
    id: "cardamom",
    title: "هل",
    slogan: "عطر و طعم بی‌نظیر!",
    image: "/categories/cardamom.webp",
    thumbImage: "/categories/cardamom-thumb.webp",
    alt: "هل — عطر و طعم بی‌نظیر! مشاهده محصولات",
    href: "/products?category=cardamom",
  },
];


export const CATEGORY_SHOWCASE_PRODUCTS: HomeProductItem[] = [
  "sadri",
  "irani-grade-1",
  "hashemi-momtaz",
  "tarom-hashemi",
  "smoked-momtaz",
]
  .map((id) => CATALOG_PRODUCTS.find((product) => product.id === id))
  .filter((product) => product !== undefined)
  .map((product) => ({ ...toHomeProduct(product), id: `cat-${product.id}` }));

export type HomeCategoryFilter = ProductCategory | "all";

/** Converts a catalog product into the lightweight shape used by homepage carousels. */
function toHomeProduct(product: (typeof CATALOG_PRODUCTS)[number]): HomeProductItem {
  // Cards always show (and add) the cheapest variant/pack.
  const card = getCheapestCardVariant(product);
  return {
    id: product.id,
    title: product.title,
    subtitle: product.subtitle,
    price: card.price,
    originalPrice: card.originalPrice,
    image: product.image,
    imageFit: product.imageFit ?? "contain",
    href: product.href,
    badge: product.badge ?? { label: "محصول ویژه", variant: "green" },
    weightGrams: card.weightGrams,
    weightLabel: card.weightLabel,
    category: product.category,
    inStock: card.inStock,
  };
}

/**
 * Returns the homepage "products by category" list for the selected category.
 * "all" mixes a few best sellers from every category so the initial view shows the full range.
 */
export function getHomeProductsByCategory(
  category: HomeCategoryFilter,
): HomeProductItem[] {
  if (category !== "all") {
    return CATALOG_PRODUCTS.filter((product) => product.category === category)
      .sort((a, b) => a.salesRank - b.salesRank)
      .map(toHomeProduct);
  }

  const picks: HomeProductItem[] = [];
  const seen = new Set<string>();
  for (const product of [...CATALOG_PRODUCTS].sort(
    (a, b) => a.salesRank - b.salesRank,
  )) {
    if (seen.has(product.id)) continue;
    picks.push(toHomeProduct(product));
    seen.add(product.id);
    if (picks.length >= 8) break;
  }
  return picks;
}

export function getHomeCategoryAction(
  category: HomeCategoryFilter,
): { label: string; href: string } {
  if (category === "all") {
    return { label: "مشاهده همه محصولات", href: "/products" };
  }
  return {
    label: `مشاهده همه ${getCategoryDisplayName(category)}`,
    href: `/products?category=${category}`,
  };
}

export interface FooterLinkGroup {
  title: string;
  links: { label: string; href: string }[];
}

export const FOOTER_LINK_GROUPS: FooterLinkGroup[] = [
  {
    title: "خدمات مشتریان",
    links: [
      { label: "ورود به حساب", href: "/login" },
      { label: "پیگیری سفارش", href: "/track" },
      { label: "راهنمای خرید", href: "/blog" },
      { label: "قوانین و مقررات", href: "/terms" },
      { label: "حریم خصوصی", href: "/privacy" },
      { label: "سوالات متداول", href: "/contact" },
      { label: "پشتیبانی", href: "/contact" },
    ],
  },
  {
    title: "دسترسی سریع",
    links: [
      { label: "صفحه اصلی", href: "/" },
      { label: "محصولات", href: "/products" },
      { label: "برنج", href: "/products?category=rice" },
      { label: "زعفران", href: "/products?category=saffron" },
      { label: "چای", href: "/products?category=tea" },
      { label: "هل", href: "/products?category=cardamom" },
      { label: "درباره ما", href: "/about" },
      { label: "تماس با ما", href: "/contact" },
    ],
  },
];
