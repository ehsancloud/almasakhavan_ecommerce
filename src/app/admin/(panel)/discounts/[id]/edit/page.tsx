import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { AdminDiscountForm } from "@/components/admin/discounts/discount-form";

export const metadata: Metadata = { title: "ویرایش کد تخفیف" };

async function EditDiscountRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminDiscountForm mode="edit" discountId={id} />;
}

export default function AdminEditDiscountPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <EditDiscountRoute params={params} />
    </Suspense>
  );
}
