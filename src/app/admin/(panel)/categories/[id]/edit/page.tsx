import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { AdminCategoryForm } from "@/components/admin/categories/category-form";

export const metadata: Metadata = { title: "ویرایش دسته‌بندی" };

async function EditCategoryRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminCategoryForm mode="edit" categoryId={id} />;
}

export default function AdminEditCategoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <EditCategoryRoute params={params} />
    </Suspense>
  );
}
