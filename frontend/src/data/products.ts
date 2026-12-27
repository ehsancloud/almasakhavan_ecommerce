import type { ProductBadgeConfig } from "@/components/product/product-card";

import {
  HARDCODED_CATEGORIES,
  normalizeCategorySlug,
  type ProductCategorySlug,
} from "@/config/categories";

/** Hardcoded categories only: برنج / زعفران / چای / هل (see config/categories). */
export type ProductCategory = ProductCategorySlug;
/** @deprecated Rice varieties are no longer categories; kept as alias. */
export type RiceCategory = "rice";
export type RiceQuality = "grade-1" | "grade-2";
/** Canonical weight unit stored in grams; legacy rice values were kilograms (1/5/10 → 1000/5000/10000). */
export type RiceWeight = number;
export type ProductSortOption =
  | "best-selling"
  | "newest"
  | "cheapest"
  | "expensive";

export interface ProductReview {
  id: string;
  author: string;
  date: string;
  rating: number;
  comment: string;
}

export interface ProductFaq {
  question: string;
  answer: string;
}

export interface CatalogProduct {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  /** Full customizable description-tab text (multi-paragraph). */
  longDescription?: string;
  /** Description-tab picture; falls back to primary gallery image. */
  descriptionImage?: string;
  /** ویژگی‌ها rows from admin; empty = no custom attributes. */
  attributes?: { key: string; value: string }[];
  /**
   * سوالات متداول rows from admin, in admin order. Undefined = mock
   * catalog product (legacy category FAQs); empty array = admin set
   * none, so the FAQ tab is hidden — never hardcoded copy.
   */
  faqs?: ProductFaq[];
  category: ProductCategory;
  quality: RiceQuality;
  weights: RiceWeight[];
  price: number;
  originalPrice?: number;
  isDiscounted?: boolean;
  salesRank: number;
  createdAt: string;
  image: string;
  gallery: string[];
  imageFit?: "cover" | "contain";
  href: string;
  badge?: ProductBadgeConfig;
  rating: number;
  reviewCount: number;
  origin: string;
  highlights: string[];
  /** Live backend variants (present in live mode); authoritative per-weight pricing/stock. */
  variants?: {
    id: string;
    /** Authoritative display title, e.g. «۵ کیلوگرم» / «۱ مثقال». */
    title?: string;
    weightLabel?: string;
    weight: number;
    price: number;
    originalPrice?: number;
    stock: number;
    sku?: string;
    /** False = variant disabled in admin; excluded from card pricing. */
    active?: boolean;
  }[];
  /** Packaging/processing note shown in the features tab; defaults to rice-specific copy. */
  processingNote?: string;
  /** Approved reviews from the API product-detail payload (live mode). */
  liveReviews?: {
    id: string;
    authorName: string;
    rating: number;
    comment: string;
    createdAt: string;
  }[];
}

export const PRICE_MIN = 50000;
export const PRICE_MAX = 3000000;
export const PRICE_STEP = 5000;

export const PRODUCT_CATEGORY_OPTIONS: { value: ProductCategory; label: string }[] =
  HARDCODED_CATEGORIES.map((c) => ({ value: c.slug, label: c.label }));

/** @deprecated Use PRODUCT_CATEGORY_OPTIONS — kept for existing imports. */
export const RICE_TYPE_OPTIONS = PRODUCT_CATEGORY_OPTIONS;

export const QUALITY_OPTIONS: { value: RiceQuality; label: string }[] = [
  { value: "grade-1", label: "درجه یک" },
  { value: "grade-2", label: "درجه دو" },
];

export const WEIGHT_OPTIONS: { value: RiceWeight; label: string }[] = [
  { value: 1, label: "۱ گرم" },
  { value: 5, label: "۵ گرم" },
  { value: 10, label: "۱۰ گرم" },
  { value: 250, label: "۲۵۰ گرم" },
  { value: 500, label: "۵۰۰ گرم" },
  { value: 1000, label: "۱ کیلوگرم" },
  { value: 5000, label: "۵ کیلوگرم" },
  { value: 10000, label: "۱۰ کیلوگرم" },
];

export const SORT_OPTIONS: { value: ProductSortOption; label: string }[] = [
  { value: "best-selling", label: "پرفروش‌ترین" },
  { value: "newest", label: "جدیدترین" },
  { value: "cheapest", label: "ارزان‌ترین" },
  { value: "expensive", label: "گران‌ترین" },
];

export function isProductCategory(value: string | null): value is ProductCategory {
  return PRODUCT_CATEGORY_OPTIONS.some((option) => option.value === value);
}

/** Legacy variety slug (tarom/…) → hardcoded category, for old links/data. */
export function normalizeProductCategory(
  value: string | null | undefined,
): ProductCategory {
  return normalizeCategorySlug(value);
}

/** True for the original rice varieties; saffron/tea are sold without the "برنج" prefix. */
export function isRiceCategory(category: ProductCategory): boolean {
  return category === "rice";
}

/** Short label (e.g. "زعفران") — suitable for chips and dropdowns. */
export function getCategoryLabel(category: ProductCategory): string {
  return (
    PRODUCT_CATEGORY_OPTIONS.find((option) => option.value === category)?.label ??
    category
  );
}

/** Full display title (e.g. "برنج طارم" for rice, "زعفران" for saffron). */
export function getCategoryDisplayName(category: ProductCategory): string {
  return getCategoryLabel(category);
}

/** The noun used after a quantity of this category ("کیلوگرم" vs "گرم"). */
export function getWeightUnit(unit: RiceWeight): string {
  return unit >= 1000 ? "کیلوگرم" : "گرم";
}

/** Formats a gram weight into Persian numerals and the right unit (e.g. "۵۰۰ گرم", "۵ کیلوگرم"). */
export function formatWeight(
  grams: number,
  usePersianDigits = true,
): string {
  const value =
    grams >= 1000 && grams % 1000 === 0
      ? `${grams / 1000} ${getWeightUnit(grams)}`
      : `${grams} ${getWeightUnit(grams)}`;
  return usePersianDigits ? value.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : value;
}

/** Persian weight label for cart items, e.g. "۵۰۰ گرم". */
export function weightLabel(grams: number): string {
  return formatWeight(grams);
}

/** Preferred pack size used as the reference price for weight-based scaling. */
const PREFERRED_BASE_WEIGHT = 5000;

/**
 * The pack size whose listed `price` is the reference price for a product.
 * Prefers the 5 kg pack (the default selection on the product page) and falls
 * back to the first available pack for single-weight products.
 */
export function getBaseWeight(product: Pick<CatalogProduct, "weights">): RiceWeight {
  return product.weights.includes(PREFERRED_BASE_WEIGHT)
    ? PREFERRED_BASE_WEIGHT
    : (product.weights[0] ?? 1000);
}

export interface WeightPricing {
  /** Price for the selected pack size in Toman. */
  price: number;
  /** Pre-discount price for the selected pack size, when the product is discounted. */
  originalPrice?: number;
}

/**
 * Derives the price of any pack size from the product's reference price.
 * Prices scale linearly with weight and are rounded to the nearest ۱٬۰۰۰ تومان
 * so both the payable and the struck-through price keep the same discount ratio.
 */
export function getPricingForWeight(
  product: Pick<CatalogProduct, "weights" | "price" | "originalPrice" | "variants">,
  weight: RiceWeight,
): WeightPricing {
  const variant = product.variants?.find((v) => v.weight === weight);
  if (variant) {
    return { price: variant.price, originalPrice: variant.originalPrice };
  }
  const baseWeight = getBaseWeight(product);

  if (weight === baseWeight || baseWeight <= 0) {
    return { price: product.price, originalPrice: product.originalPrice };
  }

  const roundToThousand = (value: number) => Math.round(value / 1000) * 1000;
  const ratio = weight / baseWeight;

  return {
    price: roundToThousand(product.price * ratio),
    originalPrice:
      product.originalPrice !== undefined
        ? roundToThousand(product.originalPrice * ratio)
        : undefined,
  };
}


export interface CheapestCardVariant {
  /** Live variant id, when the product has backend variants. */
  variantId?: string;
  sku?: string;
  price: number;
  originalPrice?: number;
  weightGrams: number;
  weightLabel: string;
  stock?: number;
  /** False only when every active variant is out of stock. */
  inStock: boolean;
}

/**
 * The variant a product CARD always shows (Rubik, round 6): the cheapest
 * active variant, preferring in-stock ones — if the cheapest is out of
 * stock but another variant is available, the cheapest available wins;
 * if all are out, the cheapest overall shows with ناموجود. Price,
 * compare-at price, label, stock and add-to-cart all come from this one
 * variant so they can never mix variants. Mock products (no backend
 * variants) use their smallest pack with weight-scaled pricing.
 */
export function getCheapestCardVariant(
  product: Pick<CatalogProduct, "weights" | "price" | "originalPrice" | "variants">,
): CheapestCardVariant {
  const active = (product.variants ?? []).filter((v) => v.active !== false);
  if (active.length > 0) {
    const inStockPool = active.filter((v) => v.stock > 0);
    const pool = inStockPool.length > 0 ? inStockPool : active;
    const chosen = pool.reduce((min, v) =>
      v.price < min.price || (v.price === min.price && v.weight < min.weight)
        ? v
        : min,
    );
    return {
      variantId: chosen.id,
      sku: chosen.sku,
      price: chosen.price,
      originalPrice:
        chosen.originalPrice && chosen.originalPrice > chosen.price
          ? chosen.originalPrice
          : undefined,
      weightGrams: chosen.weight,
      weightLabel: chosen.weightLabel ?? chosen.title ?? formatWeight(chosen.weight),
      stock: chosen.stock,
      inStock: chosen.stock > 0,
    };
  }
  const weight = (product.weights.length > 0
    ? Math.min(...product.weights)
    : getBaseWeight(product)) as RiceWeight;
  const pricing = getPricingForWeight(product, weight);
  return {
    price: pricing.price,
    originalPrice:
      pricing.originalPrice && pricing.originalPrice > pricing.price
        ? pricing.originalPrice
        : undefined,
    weightGrams: weight,
    weightLabel: formatWeight(weight),
    inStock: true,
  };
}

export const DEFAULT_PRODUCT_REVIEWS: ProductReview[] = [
  {
    id: "rev-1",
    author: "سارا محمدی",
    date: "۱۴۰۵/۰۸/۱۹",
    rating: 5,
    comment:
      "عطر و پخت این برنج فوق‌العاده است. دانه‌ها بعد از دم کشیدن کاملاً قد می‌کشند و خیلی یکدست درمی‌آیند.",
  },
  {
    id: "rev-2",
    author: "امیرحسین رضایی",
    date: "۱۴۰۵/۰۸/۰۴",
    rating: 5,
    comment:
      "بسته‌بندی بسیار تمیز بود و ارسال سریع انجام شد. کیفیت بوجاری بدون کوچک‌ترین خرده و شکستگی.",
  },
  {
    id: "rev-3",
    author: "مریم کریمی",
    date: "۱۴۰۵/۰۷/۲۳",
    rating: 4,
    comment:
      "برای مهمانی‌ها استفاده کردم و همه از طعم و عطر برنج تعریف کردند. حتماً دوباره سفارش می‌دهم.",
  },
];

export const DEFAULT_PRODUCT_FAQS: ProductFaq[] = [
  {
    question: "این برنج محصول کدام منطقه و برداشت چه فصلی است؟",
    answer:
      "تمامی برنج‌های الماس اخوان محصول شالیزارهای منتخب شمال کشور (مازندران و گیلان) از کشت تازه فصل و بوجاری‌شده با دستگاه‌های سورتینگ لیزری هستند.",
  },
  {
    question: "بهترین روش پخت برای قد کشیدن بیشتر دانه‌ها چیست؟",
    answer:
      "پیشنهاد می‌شود برنج را ۱ تا ۲ ساعت پیش از پخت با آب ولرم و مقدار کمی نمک خیس کنید و هنگام آبکش یا کته، حرارت ملایم برای دم کشیدن استفاده نمایید.",
  },
  {
    question: "در صورت عدم رضایت از کیفیت امکان بازگشت کالا وجود دارد؟",
    answer:
      "بله؛ تمامی محصولات دارای تضمین کیفیت الماس اخوان هستند و در صورت وجود هرگونه مغایرت تا ۷ روز امکان مرجوعی و پشتیبانی وجود دارد.",
  },
];

export const CATALOG_PRODUCTS: CatalogProduct[] = [
  {
    id: "sadri",
    title: "برنج صدری",
    subtitle: "دانه‌های کشیده و خوش‌عطر",
    description:
      "برنج صدری الماس اخوان با دانه‌های بلند، رنگ سفید مایل به کرم و عطر ماندگار، گزینه‌ای اصیل برای سفره‌های ایرانی و مجالس رسمی است.",
    category: "rice",
    quality: "grade-1",
    weights: [1000, 5000, 10000],
    price: 336000,
    originalPrice: 375000,
    isDiscounted: true,
    salesRank: 1,
    createdAt: "2026-11-28",
    image: "/دسته بندی (3).png",
    gallery: [
      "/دسته بندی (3).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (1).png",
      "/دسته بندی (2).png",
    ],
    imageFit: "contain",
    href: "/products/sadri",
    badge: { label: "تخفیف ویژه", variant: "green" },
    rating: 4.7,
    reviewCount: 94,
    origin: "شالیزارهای آستانه‌اشرفیه، گیلان",
    highlights: [
      "عطر اصیل و ماندگار بعد از پخت",
      "دانه‌های کشیده، سالم و سورت‌شده",
      "مناسب مهمانی‌ها و پخت مجلسی",
    ],
  },
  {
    id: "irani-grade-1",
    title: "برنج ایرانی درجه یک",
    subtitle: "پخت یکدست و عطر دلپذیر",
    description:
      "ترکیبی منتخب از برنج‌های ممتاز شمال کشور با پخت یکدست، بافت نرم و عطر دلنشین برای مصرف روزانه و پذیرایی.",
    category: "rice",
    quality: "grade-1",
    weights: [5000, 10000],
    price: 320000,
    salesRank: 2,
    createdAt: "2026-12-01",
    image: "/دسته بندی (2).png",
    gallery: [
      "/دسته بندی (2).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (1).png",
      "/دسته بندی (4).png",
    ],
    imageFit: "contain",
    href: "/products/irani-grade-1",
    badge: { label: "انتخاب محبوب", variant: "green" },
    rating: 4.6,
    reviewCount: 78,
    origin: "شالیزارهای سرسبز شمال ایران",
    highlights: [
      "پخت یکنواخت و بدون شفته شدن",
      "بوجاری‌شده و بدون خرده دانه",
      "مناسب مصرف روزانه خانواده‌ها",
    ],
  },
  {
    id: "hashemi-momtaz",
    title: "برنج هاشمی ممتاز",
    subtitle: "کیفیت برتر، انتخاب بهتر",
    description:
      "برنج هاشمی ممتاز دست‌چین گیلان با عطر مطبوع، قد کشیدن عالی و نرمی ماندگار حتی ساعت‌ها پس از سرو.",
    category: "rice",
    quality: "grade-1",
    weights: [1000, 5000, 10000],
    price: 324000,
    originalPrice: 360000,
    isDiscounted: true,
    salesRank: 3,
    createdAt: "2026-11-20",
    image: "/دسته بندی (4).png",
    gallery: [
      "/دسته بندی (4).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (2).png",
      "/دسته بندی (1).png",
    ],
    imageFit: "contain",
    href: "/products/hashemi-momtaz",
    badge: { label: "تخفیف ویژه", variant: "green" },
    rating: 4.8,
    reviewCount: 109,
    origin: "شالیزارهای رشت و لاهیجان، گیلان",
    highlights: [
      "نرمی و خوش‌طعمی پس از سرد شدن",
      "سورتینگ لیزری تک‌دانه",
      "تضمین خلوص ۱۰۰٪ بدون اختلاط",
    ],
  },
  {
    id: "tarom-hashemi",
    title: "برنج طارم هاشمی",
    subtitle: "عطر دلنشین و کیفیت بی‌نظیر",
    description:
      "برنج طارم هاشمی یکی از محبوب‌ترین و باکیفیت‌ترین برنج‌های ایرانی است که با عطر دل‌انگیز، دانه‌های بلند و طعم بی‌نظیرش شناخته می‌شود.",
    category: "rice",
    quality: "grade-1",
    weights: [1000, 5000, 10000],
    price: 331500,
    originalPrice: 376000,
    isDiscounted: true,
    salesRank: 0,
    createdAt: "2026-12-08",
    image: "/دسته بندی (1).png",
    gallery: [
      "/دسته بندی (1).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (3).png",
      "/دسته بندی (2).png",
    ],
    imageFit: "contain",
    href: "/products/tarom-hashemi",
    badge: { label: "پرفروش‌ترین", variant: "green", icon: "flame" },
    rating: 4.8,
    reviewCount: 122,
    origin: "شالیزارهای فریدونکنار، مازندران",
    highlights: [
      "عطر و طعم بی‌نظیر",
      "دانه‌های بلند و یکدست",
      "مناسب برای مهمانی‌ها و مجالس",
    ],
  },
  {
    id: "smoked-momtaz",
    title: "برنج دودی ممتاز",
    subtitle: "دودی‌شده سنتی با چوب جنگلی",
    description:
      "برنج دودی ممتاز با روش سنتی و دود طبیعی چوب‌های جنگلی فرآوری شده تا طعمی اصیل و متفاوت در کنار غذاهای محلی بیافریند.",
    category: "rice",
    quality: "grade-1",
    weights: [1000, 5000],
    price: 365000,
    salesRank: 4,
    createdAt: "2026-12-10",
    image: "/دسته بندی (5).png",
    gallery: [
      "/دسته بندی (5).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (1).png",
      "/دسته بندی (3).png",
    ],
    imageFit: "contain",
    href: "/products/smoked-momtaz",
    badge: { label: "تازه محصول", variant: "green" },
    rating: 4.7,
    reviewCount: 54,
    origin: "شالیزارهای غرب گیلان",
    highlights: [
      "دودی‌شده به روش سنتی و طبیعی",
      "عطر دودی متعادل و دلپذیر",
      "ایده‌آل در کنار ماهی و خورشت‌های شمالی",
    ],
  },
  {
    id: "fajr-classic",
    title: "برنج فجر خوش‌پخت",
    subtitle: "مناسب مصرف روزانه و اقتصادی",
    description:
      "برنج فجر با قد کشیدن مناسب و قیمت اقتصادی، انتخابی هوشمندانه برای پخت روزانه، رستوران‌ها و مصرف خانواده است.",
    category: "rice",
    quality: "grade-2",
    weights: [5000, 10000],
    price: 215000,
    originalPrice: 240000,
    isDiscounted: true,
    salesRank: 5,
    createdAt: "2026-11-12",
    image: "/دسته بندی (4).png",
    gallery: [
      "/دسته بندی (4).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (2).png",
      "/دسته بندی (3).png",
    ],
    imageFit: "contain",
    href: "/products/fajr-classic",
    badge: { label: "تخفیف ویژه", variant: "rose" },
    rating: 4.4,
    reviewCount: 41,
    origin: "شالیزارهای دشت مازندران",
    highlights: [
      "ری خوب و ظاهر مرتب پس از پخت",
      "قیمت اقتصادی و مقرون‌به‌صرفه",
      "مناسب مصرف روزمره و کترینگ",
    ],
  },
  {
    id: "hashemi-eco",
    title: "برنج هاشمی اقتصادی",
    subtitle: "کیفیت مناسب برای مصرف خانواده",
    description:
      "برنج هاشمی اقتصادی با طعم اصیل هاشمی و قیمت متعادل، گزینه‌ای عالی برای خانواده‌هایی است که کیفیت و صرفه اقتصادی را هم‌زمان می‌خواهند.",
    category: "rice",
    quality: "grade-2",
    weights: [1000, 5000],
    price: 248000,
    salesRank: 6,
    createdAt: "2026-10-30",
    image: "/دسته بندی (2).png",
    gallery: [
      "/دسته بندی (2).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (4).png",
      "/دسته بندی (1).png",
    ],
    imageFit: "contain",
    href: "/products/hashemi-eco",
    badge: { label: "اقتصادی", variant: "surface" },
    rating: 4.5,
    reviewCount: 63,
    origin: "شالیزارهای صومعه‌سرا، گیلان",
    highlights: [
      "عطر مطبوع هاشمی با قیمت مناسب",
      "پخت آسان به صورت کته و آبکش",
      "بسته‌بندی مقاوم و بهداشتی",
    ],
  },
  {
    id: "sadri-domsiah-reserve",
    title: "برنج صدری دم‌سیاه ویژه",
    subtitle: "دست‌چین گیلان با عطر ماندگار",
    description:
      "از اصیل‌ترین ارقام برنج ایرانی در استان گیلان با دانه‌های بسیار کشیده، عطر سرمست‌کننده و پخت فوق‌العاده مجلسی.",
    category: "rice",
    quality: "grade-1",
    weights: [5000, 10000],
    price: 445000,
    salesRank: 7,
    createdAt: "2026-12-12",
    image: "/دسته بندی (3).png",
    gallery: [
      "/دسته بندی (3).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (1).png",
      "/دسته بندی (5).png",
    ],
    imageFit: "contain",
    href: "/products/sadri-domsiah-reserve",
    badge: { label: "ممتاز", variant: "green" },
    rating: 4.9,
    reviewCount: 87,
    origin: "شالیزارهای منتخب لاهیجان، گیلان",
    highlights: [
      "بیشترین قدکشیدن در میان ارقام ایرانی",
      "کشت محدود و دست‌چین",
      "عطر استثنایی در تمام مراحل پخت",
    ],
  },
  {
    id: "tarom-mini",
    title: "برنج طارم بسته‌بندی ۱ کیلویی",
    subtitle: "مناسب تست کیفیت و هدیه",
    description:
      "بسته‌بندی جمع‌وجور ۱ کیلویی از برنج طارم معطر شمال، ایده‌آل برای تست کیفیت پیش از خرید عمده یا مصرف کم‌جمعیت.",
    category: "rice",
    quality: "grade-2",
    weights: [1000],
    price: 175000,
    originalPrice: 195000,
    isDiscounted: true,
    salesRank: 8,
    createdAt: "2026-11-05",
    image: "/دسته بندی (1).png",
    gallery: [
      "/دسته بندی (1).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (2).png",
      "/دسته بندی (4).png",
    ],
    imageFit: "contain",
    href: "/products/tarom-mini",
    badge: { label: "تخفیف ویژه", variant: "green" },
    rating: 4.6,
    reviewCount: 39,
    origin: "شالیزارهای آمل، مازندران",
    highlights: [
      "بسته آزمایشی ۱ کیلویی پلمپ‌شده",
      "عطر دلنشین طارم تازه",
      "ارسال سریع و بسته‌بندی ایمن",
    ],
  },
  {
    id: "smoked-eco",
    title: "برنج دودی درجه دو",
    subtitle: "طعم دودی ملایم و قیمت به‌صرفه",
    description:
      "برنج دودی با شدت دود ملایم و قیمت اقتصادی برای علاقه‌مندان به طعم اصیل برنج دودی گیلان.",
    category: "rice",
    quality: "grade-2",
    weights: [1000, 5000, 10000],
    price: 279000,
    salesRank: 9,
    createdAt: "2026-10-20",
    image: "/دسته بندی (5).png",
    gallery: [
      "/دسته بندی (5).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (3).png",
      "/دسته بندی (2).png",
    ],
    imageFit: "contain",
    href: "/products/smoked-eco",
    rating: 4.3,
    reviewCount: 28,
    origin: "شالیزارهای فومن، گیلان",
    highlights: [
      "رایحه دودی ملایم و دلپذیر",
      "قیمت اقتصادی در اوزان متنوع",
      "مناسب پخت کته سنتی",
    ],
  },
  {
    id: "fajr-grade-1",
    title: "برنج فجر درجه یک",
    subtitle: "قدکشیدن عالی و رنگ سفید شفاف",
    description:
      "برنج فجر درجه یک سورتینگ‌شده با دانه‌های بلند، سفید و یکنواخت که پس از پخت بسیار خوش‌فرم و سبک باقی می‌ماند.",
    category: "rice",
    quality: "grade-1",
    weights: [5000, 10000],
    price: 295000,
    salesRank: 10,
    createdAt: "2026-12-05",
    image: "/دسته بندی (4).png",
    gallery: [
      "/دسته بندی (4).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (2).png",
      "/دسته بندی (1).png",
    ],
    imageFit: "contain",
    href: "/products/fajr-grade-1",
    badge: { label: "انتخاب محبوب", variant: "green" },
    rating: 4.6,
    reviewCount: 61,
    origin: "شالیزارهای ساری، مازندران",
    highlights: [
      "رنگ سفید شفاف و دانه کشیده",
      "ساختار مقاوم در پخت حجم بالا",
      "بوجاری و الک چندمرحله‌ای",
    ],
  },
  {
    id: "hashemi-royal",
    title: "برنج هاشمی رویال ۱۰ کیلویی",
    subtitle: "بوجاری سورتینگ‌شده، کم‌ضایعات",
    description:
      "کیسه ۱۰ کیلویی برنج هاشمی رویال با بالاترین استاندارد بوجاری و رطوبت کنترل‌شده، مناسب خانواده‌های پرمصرف و ذخیره‌سازی.",
    category: "rice",
    quality: "grade-1",
    weights: [10000],
    price: 485000,
    salesRank: 11,
    createdAt: "2026-12-13",
    image: "/دسته بندی (2).png",
    gallery: [
      "/دسته بندی (2).png",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (1).png",
      "/دسته بندی (4).png",
    ],
    imageFit: "contain",
    href: "/products/hashemi-royal",
    badge: { label: "ممتاز", variant: "green" },
    rating: 4.9,
    reviewCount: 73,
    origin: "شالیزارهای رشت، گیلان",
    highlights: [
      "کیسه ۱۰ کیلویی با صرفه اقتصادی",
      "رطوبت استاندارد برای نگهداری طولانی",
      "پخت نرم، سبک و معطر",
    ],
  },
  {
    id: "saffron-negin",
    title: "زعفران نگین ممتاز",
    subtitle: "رشته‌های بلند، پررنگ و خوش‌عطر",
    description:
      "زعفران نگین ممتاز از مرغوب‌ترین نوک‌های کلاله زعفران قائنات است؛ رشته‌های بلند و یکدست با پررنگ‌ترین رنگ‌دهی و عطر ماندگار که برای پخت غذاهای مجلسی و دسرهای خاص انتخاب می‌شود.",
    category: "saffron",
    quality: "grade-1",
    weights: [1, 5, 10],
    price: 465000,
    originalPrice: 498000,
    isDiscounted: true,
    salesRank: 12,
    createdAt: "2026-12-14",
    image: "/saffron-negin.svg",
    gallery: [
      "/saffron-negin.svg",
      "/saffron.svg",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (1).png",
    ],
    imageFit: "contain",
    href: "/products/saffron-negin",
    badge: { label: "ممتاز", variant: "green" },
    rating: 4.9,
    reviewCount: 74,
    origin: "زعفران‌زارهای قائنات، خراسان جنوبی",
    processingNote: "دست‌چین و خشک‌شده در سایه با بسته‌بندی محافظ نور",
    highlights: [
      "رشته‌های بلند و یکدست کلاله",
      "رنگ‌دهی قوی و عطر ماندگار",
      "بسته‌بندی محافظ نور و رطوبت",
    ],
  },
  {
    id: "saffron-sargol",
    title: "زعفران سرگل ویژه",
    subtitle: "رنگ‌دهی فوق‌العاده برای مصارف روزانه",
    description:
      "زعفران سرگل ویژه با کلاله‌های پررنگ و عطر دلپذیر، گزینه‌ای اقتصادی برای طعم و رنگ‌دهی غذاهای روزانه، برنج و دسرها است.",
    category: "saffron",
    quality: "grade-1",
    weights: [1, 5, 10],
    price: 395000,
    salesRank: 13,
    createdAt: "2026-12-11",
    image: "/saffron-sargol.svg",
    gallery: [
      "/saffron-sargol.svg",
      "/saffron.svg",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (2).png",
    ],
    imageFit: "contain",
    href: "/products/saffron-sargol",
    badge: { label: "انتخاب محبوب", variant: "green" },
    rating: 4.7,
    reviewCount: 52,
    origin: "زعفران‌زارهای تربت حیدریه",
    processingNote: "بوجاری دستی و خشک‌شده در سایه با بسته‌بندی محافظ نور",
    highlights: [
      "رنگ‌دهی قوی با مصرف کم",
      "عطر دلپذیر و ماندگار",
      "مناسب مصارف روزانه و رستوران‌ها",
    ],
  },
  {
    id: "saffron-dokhtar",
    title: "زعفران دخترپیچ",
    subtitle: "ظاهر زیبا و عطر اصیل برای هدیه",
    description:
      "زعفران دخترپیچ با ظاهری زیبا و پیچیده‌شده، انتخابی نفیس برای هدیه دادن و پذیرایی در مجالس رسمی است؛ کیفیت اصیل قائنات در بسته‌بندی‌ای چشم‌نواز.",
    category: "saffron",
    quality: "grade-2",
    weights: [1, 5],
    price: 298000,
    originalPrice: 330000,
    isDiscounted: true,
    salesRank: 14,
    createdAt: "2026-12-07",
    image: "/saffron-dokhtar.svg",
    gallery: [
      "/saffron-dokhtar.svg",
      "/saffron.svg",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (3).png",
    ],
    imageFit: "contain",
    href: "/products/saffron-dokhtar",
    badge: { label: "تخفیف ویژه", variant: "green" },
    rating: 4.6,
    reviewCount: 38,
    origin: "زعفران‌زارهای قائنات، خراسان جنوبی",
    processingNote: "پیچیده‌شده به روش سنتی و بسته‌بندی هدیه",
    highlights: [
      "ظاهر زیبا و مناسب هدیه",
      "عطر اصیل و رنگ‌دهی خوب",
      "بسته‌بندی نفیس و مقاوم",
    ],
  },
  {
    id: "tea-black",
    title: "چای سیاه لاهیجان",
    subtitle: "عطر و طعم اصیل چای ایرانی",
    description:
      "چای سیاه لاهیجان از برگ‌های منتخب باغ‌های چای شمال کشور تهیه شده و با عطر و طعمی اصیل، رنگی خوش‌رنگ و طعمی ماندگار را برای لحظه‌های دلچسب شما به ارمغان می‌آورد.",
    category: "tea",
    quality: "grade-1",
    weights: [250, 500, 1000],
    price: 320000,
    originalPrice: 355000,
    isDiscounted: true,
    salesRank: 15,
    createdAt: "2026-12-13",
    image: "/tea-black.svg",
    gallery: [
      "/tea-black.svg",
      "/tea.svg",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (4).png",
    ],
    imageFit: "contain",
    href: "/products/tea-black",
    badge: { label: "پرفروش‌ترین", variant: "green", icon: "flame" },
    rating: 4.8,
    reviewCount: 66,
    origin: "باغ‌های چای لاهیجان، گیلان",
    processingNote: "فرآوری سنتی و بسته‌بندی در ظرف محافظ عطر",
    highlights: [
      "عطر و طعم اصیل چای ایرانی",
      "رنگی خوش‌رنگ با دم‌کردن",
      "بسته‌بندی محافظ عطر و رطوبت",
    ],
  },
  {
    id: "tea-green",
    title: "چای سبز بهاره",
    subtitle: "سبک، تازه و سرشار از آنتی‌اکسیدان",
    description:
      "چای سبز بهاره از برگ‌های تازه چیده‌شده بهار گیلان تهیه می‌شود؛ نوشیدنی‌ای سبک، خوش‌عطر و آرام‌بخش برای زمان‌های استراحت و سلامتی روزانه.",
    category: "tea",
    quality: "grade-1",
    weights: [250, 500],
    price: 275000,
    salesRank: 16,
    createdAt: "2026-12-09",
    image: "/tea-green.svg",
    gallery: [
      "/tea-green.svg",
      "/tea.svg",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (5).png",
    ],
    imageFit: "contain",
    href: "/products/tea-green",
    badge: { label: "تازه محصول", variant: "green" },
    rating: 4.6,
    reviewCount: 45,
    origin: "باغ‌های چای رضوانشهر، گیلان",
    processingNote: "چین بهاره و فرآوری ملایم برای حفظ مواد مؤثر",
    highlights: [
      "برگ‌های تازه چین بهاره",
      "عطر ملایم و رنگ روشن",
      "مناسب نوشیدن روزانه و رژیم سالم",
    ],
  },
  {
    id: "tea-earl-grey",
    title: "چای ارل‌گری عطری",
    subtitle: "چای سیاه با عطر برگاموت",
    description:
      "چای ارل‌گری الماس اخوان ترکیبی از چای سیاه مرغوب لاهیجان با عطر دلپذیر برگاموت است؛ نوشیدنی‌ای خوش‌عطر برای صبح‌ها و دورهمی‌های دوستانه.",
    category: "tea",
    quality: "grade-2",
    weights: [250, 500, 1000],
    price: 185000,
    salesRank: 17,
    createdAt: "2026-11-30",
    image: "/tea-earl-grey.svg",
    gallery: [
      "/tea-earl-grey.svg",
      "/tea.svg",
      "/صفحه محصول تکیپ (1).jpeg",
      "/دسته بندی (1).png",
    ],
    imageFit: "contain",
    href: "/products/tea-earl-grey",
    badge: { label: "اقتصادی", variant: "surface" },
    rating: 4.4,
    reviewCount: 31,
    origin: "باغ‌های چای لاهیجان، گیلان",
    processingNote: "آروماتیزه با عطر طبیعی برگاموت و بسته‌بندی محافظ عطر",
    highlights: [
      "عطر دلپذیر برگاموت",
      "قیمت مناسب و اقتصادی",
      "بسته‌بندی محافظ عطر",
    ],
  },
];

export const SAFFRON_TEA_FAQS: ProductFaq[] = [
  {
    question: "اصالت و کیفیت محصول چگونه تضمین می‌شود؟",
    answer:
      "تمامی محصولات زعفران و چای الماس اخوان با برچسب اصالت و آزمایش کیفیت عرضه می‌شوند و در صورت عدم رضایت تا ۷ روز امکان بازگشت کالا وجود دارد.",
  },
  {
    question: "روش صحیح نگهداری زعفران و چای چیست؟",
    answer:
      "زعفران را در ظرف دربسته و دور از نور و رطوبت نگهداری کنید. چای نیز بهتر است در ظرف درب‌دار، دور از نور، رطوبت و بوهای تند نگهداری شود.",
  },
  {
    question: "بسته‌بندی و ارسال چگونه انجام می‌شود؟",
    answer:
      "سفارش‌ها در بسته‌بندی بهداشتی و ایمن آماده و طی ۲۴ تا ۴۸ ساعت کاری به سراسر کشور ارسال می‌شوند.",
  },
];

export function getProductFaqs(category: ProductCategory): ProductFaq[] {
  return isRiceCategory(category) ? DEFAULT_PRODUCT_FAQS : SAFFRON_TEA_FAQS;
}

export function getProductBySlug(slug: string): CatalogProduct | undefined {
  return CATALOG_PRODUCTS.find((product) => product.id === slug);
}
