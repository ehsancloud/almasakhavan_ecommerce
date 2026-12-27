import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { InStorePaymentForm } from "@/components/in-store";

export const metadata: Metadata = { title: "ویرایش سند پرداخت" };

async function EditPaymentRoute({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <InStorePaymentForm mode="edit" paymentCode={code} />;
}

export default function InStoreEditPaymentPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <EditPaymentRoute params={params} />
    </Suspense>
  );
}
