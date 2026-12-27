import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { InStoreSaleForm } from "@/components/in-store";

export const metadata: Metadata = { title: "ویرایش فاکتور فروش" };

async function EditSaleRoute({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <InStoreSaleForm mode="edit" invoiceCode={code} />;
}

export default function InStoreEditSalePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <EditSaleRoute params={params} />
    </Suspense>
  );
}
