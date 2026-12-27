import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { AdminBannerForm } from "@/components/admin/settings/banner-form";

export const metadata: Metadata = { title: "ویرایش بنر" };

async function EditBannerRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminBannerForm mode="edit" bannerId={id} />;
}

export default function AdminEditBannerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <EditBannerRoute params={params} />
    </Suspense>
  );
}
