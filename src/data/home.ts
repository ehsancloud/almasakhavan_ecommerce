import type { ProductBadgeConfig } from "@/components/product/product-card";
import {
  CATALOG_PRODUCTS,
  getBaseWeight,
  getCategoryDisplayName,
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

export const BEST_SELLER_PRODUCTS: HomeProductItem[] = [
  {
    id: "sadri",
    title: "برنج صدری",
    subtitle: "دانه‌های کشیده و خوش‌عطر",
    price: 336000,
    image: "/دسته بندی (3).png",
    imageFit: "contain",
    href: "/products/sadri",
    badge: { label: "تخفیف ویژه", variant: "green" },
  },
  {
    id: "irani-grade-1",
    title: "برنج ایرانی درجه یک",
    subtitle: "پخت یکدست و عطر دلپذیر",
    price: 320000,
    image: "/دسته بندی (2).png",
    imageFit: "contain",
    href: "/products/irani-grade-1",
    badge: { label: "انتخاب محبوب", variant: "green" },
  },
  {
    id: "hashemi-momtaz",
    title: "برنج هاشمی ممتاز",
    subtitle: "کیفیت برتر، انتخاب بهتر",
    price: 324000,
    image: "/دسته بندی (4).png",
    imageFit: "contain",
    href: "/products/hashemi-momtaz",
    badge: { label: "تخفیف ویژه", variant: "green" },
  },
  {
    id: "tarom-hashemi",
    title: "برنج طارم هاشمی",
    subtitle: "عطر دلنشین و کیفیت بی‌نظیر",
    price: 331500,
    image: "/دسته بندی (1).png",
    imageFit: "contain",
    href: "/products/tarom-hashemi",
    badge: { label: "پرفروش‌ترین", variant: "green", icon: "flame" },
  },
];

export interface PromoBannerItem {
  id: string;
  alt: string;
  image: string;
  href: string;
  orderClass: string;
}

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
  image: string;
  href: string;
}

export const PRODUCT_CATEGORIES: CategoryItem[] = [
  {
    id: "tarom",
    title: "برنج طارم",
    image: "/دسته بندی (1).png",
    href: "/products?category=tarom",
  },
  {
    id: "hashemi",
    title: "برنج هاشمی",
    image: "/دسته بندی (2).png",
    href: "/products?category=hashemi",
  },
  {
    id: "sadri",
    title: "برنج صدری",
    image: "/دسته بندی (3).png",
    href: "/products?category=sadri",
  },
  {
    id: "fajr",
    title: "برنج فجر",
    image: "/دسته بندی (4).png",
    href: "/products?category=fajr",
  },
  {
    id: "smoked",
    title: "برنج دودی",
    image: "/دسته بندی (5).png",
    href: "/products?category=smoked",
  },
  {
    id: "saffron",
    title: "زعفران",
    image: "/saffron.svg",
    href: "/products?category=saffron",
  },
  {
    id: "tea",
    title: "چای",
    image: "/tea.svg",
    href: "/products?category=tea",
  },
];


export const CATEGORY_SHOWCASE_PRODUCTS: HomeProductItem[] = [
  {
    id: "cat-sadri",
    title: "برنج صدری",
    subtitle: "دانه‌های کشیده و خوش‌عطر",
    price: 336000,
    image: "/دسته بندی (3).png",
    imageFit: "contain",
    href: "/products/sadri",
    badge: { label: "پیشنهاد ویژه", variant: "green" },
  },
  {
    id: "cat-irani-grade-1",
    title: "برنج ایرانی درجه یک",
    subtitle: "پخت یکدست و عطر دلپذیر",
    price: 320000,
    image: "/دسته بندی (2).png",
    imageFit: "contain",
    href: "/products/irani-grade-1",
    badge: { label: "انتخاب محبوب", variant: "green" },
  },
  {
    id: "cat-hashemi-momtaz",
    title: "برنج هاشمی ممتاز",
    subtitle: "کیفیت برتر، انتخاب بهتر",
    price: 324000,
    image: "/دسته بندی (4).png",
    imageFit: "contain",
    href: "/products/hashemi-momtaz",
    badge: { label: "تخفیف ویژه", variant: "green" },
  },
  {
    id: "cat-tarom-hashemi",
    title: "برنج طارم هاشمی",
    subtitle: "عطر دلنشین و کیفیت بی‌نظیر",
    price: 331500,
    image: "/دسته بندی (1).png",
    imageFit: "contain",
    href: "/products/tarom-hashemi",
    badge: { label: "پرفروش‌ترین", variant: "green", icon: "flame" },
  },
  {
    id: "cat-smoked-momtaz",
    title: "برنج دودی ممتاز",
    subtitle: "طعم سنتی و اصیل شمال ایران",
    price: 348000,
    image: "/دسته بندی (5).png",
    imageFit: "contain",
    href: "/products/smoked-momtaz",
    badge: { label: "تازه محصول", variant: "green" },
  },
];

export type HomeCategoryFilter = ProductCategory | "all";

/** Converts a catalog product into the lightweight shape used by homepage carousels. */
function toHomeProduct(product: (typeof CATALOG_PRODUCTS)[number]): HomeProductItem {
  // Price is the base-pack (۵ کیلوگرم) price, so the labelled/cart weight
  // must be the base weight too — not the smallest pack.
  const defaultWeight = getBaseWeight(product);
  return {
    id: product.id,
    title: product.title,
    subtitle: product.subtitle,
    price: product.price,
    originalPrice: product.originalPrice,
    image: product.image,
    imageFit: product.imageFit ?? "contain",
    href: product.href,
    badge: product.badge ?? { label: "محصول ویژه", variant: "green" },
    weightGrams: defaultWeight,
    category: product.category,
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
      { label: "برنج طارم", href: "/products?category=tarom" },
      { label: "برنج هاشمی", href: "/products?category=hashemi" },
      { label: "فروش ویژه", href: "/products?discount=true" },
      { label: "فروش عمده", href: "/wholesale" },
      { label: "درباره ما", href: "/about" },
      { label: "تماس با ما", href: "/contact" },
    ],
  },
];
