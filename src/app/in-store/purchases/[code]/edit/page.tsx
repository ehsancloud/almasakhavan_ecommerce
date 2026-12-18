import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { InStorePurchaseForm } from "@/components/in-store";

export const metadata: Metadata = { title: "ویرایش سند خرید عمده" };

async function EditPurchaseRoute({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <InStorePurchaseForm mode="edit" purchaseCode={code} />;
}

export default function InStoreEditPurchasePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <EditPurchaseRoute params={params} />
    </Suspense>
  );
}
