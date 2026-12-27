import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { AdminBlogForm } from "@/components/admin/blog/blog-form";

export const metadata: Metadata = { title: "ویرایش نوشته" };

async function EditBlogPostRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminBlogForm mode="edit" postId={id} />;
}

export default function AdminEditBlogPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <EditBlogPostRoute params={params} />
    </Suspense>
  );
}
