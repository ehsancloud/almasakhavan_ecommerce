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

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  categorySlug: string;
  categoryLabel: string;
  description: string;
  /** Derived lowest active variant price (kept synchronized for legacy readers) */
  price: number;
  /** Derived originalPrice of the lowest active variant (if discounted) */
  originalPrice?: number;
  /** Derived total stock across active variants */
  stock: number;
  unit: string;
  manageStock: boolean;
  status: AdminProductStatus;
  image: string;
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
  unit: string;
  manageStock: boolean;
  status: "active" | "draft";
  image: string;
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
