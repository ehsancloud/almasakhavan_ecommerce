import type { AdminStatusKey } from "@/lib/admin/status";

export type AdminProductStatus = Extract<
  AdminStatusKey,
  "active" | "low_stock" | "out_of_stock" | "draft"
>;

export type AdminCategoryStatus = Extract<AdminStatusKey, "active" | "inactive">;

/**
 * Independent sellable SKU/variant under a variable product (D12).
 * Stock is read-only inside the edit form and mutated only via inventory movements (A05).
 */
export interface ProductVariant {
  id: string;
  sku: string;
  /** Display label e.g. "۵ کیلوگرم" or "۱ مثقال" */
  weightLabel: string;
  /** Numeric weight value (grams for rice/tea/saffron, strictly positive) */
  weightValue: number;
  /** Integer price in Toman (no decimals) */
  price: number;
  /** Optional strikethrough price in Toman */
  originalPrice?: number;
  active: boolean;
  /** Shared live stock across storefront + in-store */
  stock: number;
  /** Variant-level low stock threshold */
  lowStockThreshold: number;
  sortOrder?: number;
}

/** One product gallery image; array order is display order, index 0 is primary. */
export interface AdminProductImage {
  /** Backend ProductImage id (absent for not-yet-saved uploads). */
  id?: string;
  url: string;
  thumbUrl?: string;
  alt?: string;
  sortOrder?: number;
}

export interface ProductSpecRow {
  key: string;
  value: string;
}

export interface ProductFaqRow {
  question: string;
  answer: string;
}

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  categorySlug: string;
  categoryLabel: string;
  description: string;
  /** Full description-tab text (multi-paragraph), admin-customizable. */
  longDescription?: string;
  /** Description-tab picture url (empty = use primary gallery image). */
  descriptionImage?: string;
  /** ویژگی‌ها key-value rows shown in the features tab. */
  specs?: ProductSpecRow[];
  /** سوالات متداول Q/A rows shown in the FAQ tab, admin order. */
  faqs?: ProductFaqRow[];
  /** Derived lowest active variant price (kept synchronized for legacy readers) */
  price: number;
  /** Derived originalPrice of the lowest active variant (if discounted) */
  originalPrice?: number;
  /** Derived total stock across active variants */
  stock: number;
  unit: string;
  manageStock: boolean;
  status: AdminProductStatus;
  /** Primary image (images[0]); kept for legacy readers. */
  image: string;
  /** Ordered gallery images; first entry is the primary image. */
  images?: AdminProductImage[];
  /** Derived primary weight label */
  weight: string;
  qualityGrade: string;
  salesCount: number;
  updatedAt: string;
  /** Authoritative list of sellable variants (D12) */
  variants: ProductVariant[];
}

export interface AdminProductInput {
  name: string;
  slug: string;
  categorySlug: string;
  description: string;
  longDescription?: string;
  descriptionImage?: string;
  specs?: ProductSpecRow[];
  faqs?: ProductFaqRow[];
  unit: string;
  manageStock: boolean;
  status: "active" | "draft";
  /** Primary image url (images[0]); kept for legacy readers. */
  image: string;
  /**
   * Ordered gallery images (first = primary). Omit to leave the stored
   * images untouched on update; pass the full list to sync add/remove/order.
   */
  images?: AdminProductImage[];
  qualityGrade: string;
  variants: ProductVariant[];
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  productCount: number;
  status: AdminCategoryStatus;
  description: string;
  createdAt: string;
}

export interface AdminCategoryInput {
  name: string;
  slug: string;
  parentId: string | null;
  status: AdminCategoryStatus;
  description: string;
}
