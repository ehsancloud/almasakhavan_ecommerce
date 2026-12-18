import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { AdminProductForm } from "@/components/admin/products/product-form";

export const metadata: Metadata = { title: "ویرایش محصول" };

async function EditProductRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminProductForm mode="edit" productId={id} />;
}

export default function AdminEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <EditProductRoute params={params} />
    </Suspense>
  );
}
