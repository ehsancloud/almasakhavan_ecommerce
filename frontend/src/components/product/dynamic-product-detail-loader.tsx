"use client";

import { useEffect, useMemo, useState } from "react";
import { NotFoundContent } from "@/components/not-found/not-found-content";
import { ProductDetailContent } from "@/components/product/product-detail-content";
import { ProductPageSkeleton } from "@/components/skeletons/page-skeletons";
import { useAdminProducts } from "@/lib/admin/products-store";
import { adminProductToCatalogProduct } from "@/lib/inventory/store";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveProduct } from "@/lib/live-api";
import type { CatalogProduct } from "@/data/products";

/**
 * Client-side fallback loader for newly created variable products (`D12`) whose slug
 * was created in `/admin/products/new` and is not part of build-time `generateStaticParams`.
 */
export function DynamicProductDetailLoader({ slug }: { slug: string }) {
  const { products, ready } = useAdminProducts();
  const [liveProduct, setLiveProduct] = useState<CatalogProduct | null>(null);
  const [liveChecked, setLiveChecked] = useState(!IS_LIVE_API);

  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveProduct(decodeURIComponent(slug)).then((fetched) => {
      if (cancelled) return;
      setLiveProduct(fetched);
      setLiveChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const matched = useMemo(() => {
    const clean = decodeURIComponent(slug);
    const admin = products.find((p) => p.slug === clean || p.id === clean);
    if (!admin || admin.status === "draft") return null;
    return adminProductToCatalogProduct(admin);
  }, [products, slug]);

  if (liveProduct) return <ProductDetailContent product={liveProduct} />;
  if (!ready || !liveChecked) return <ProductPageSkeleton />;
  if (!matched) return <NotFoundContent />;

  return <ProductDetailContent product={matched} />;
}
