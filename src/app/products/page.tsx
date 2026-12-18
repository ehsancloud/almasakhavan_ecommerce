import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/layout/footer";
import { ProductsCatalog } from "@/components/products/products-catalog";

import { ProductsCatalogSkeleton } from "@/components/skeletons/page-skeletons";

export const metadata: Metadata = {
  title: "محصولات | الماس اخوان",
  description:
    "مشاهده، فیلتر و خرید انواع برنج اصیل ایرانی طارم، هاشمی، صدری، فجر و دودی، زعفران ممتاز و چای ایرانی الماس اخوان",
};

function ProductsCatalogFallback() {
  return <ProductsCatalogSkeleton />;
}

export default function ProductsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense fallback={<ProductsCatalogFallback />}>
        <ProductsCatalog />
      </Suspense>
      <Footer />
    </div>
  );
}
