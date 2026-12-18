"use client";

import { useMemo } from "react";
import { NotFoundContent } from "@/components/not-found/not-found-content";
import { ProductDetailContent } from "@/components/product/product-detail-content";
import { ProductPageSkeleton } from "@/components/skeletons/page-skeletons";
import { useAdminProducts } from "@/lib/admin/products-store";
import { adminProductToCatalogProduct } from "@/lib/inventory/store";

/**
 * Client-side fallback loader for newly created variable products (`D12`) whose slug
 * was created in `/admin/products/new` and is not part of build-time `generateStaticParams`.
 */
export function DynamicProductDetailLoader({ slug }: { slug: string }) {
  const { products, ready } = useAdminProducts();

  const matched = useMemo(() => {
    const clean = decodeURIComponent(slug);
    const admin = products.find((p) => p.slug === clean || p.id === clean);
    if (!admin || admin.status === "draft") return null;
    return adminProductToCatalogProduct(admin);
  }, [products, slug]);

  if (!ready) return <ProductPageSkeleton />;
  if (!matched) return <NotFoundContent />;

  return <ProductDetailContent product={matched} />;
}
