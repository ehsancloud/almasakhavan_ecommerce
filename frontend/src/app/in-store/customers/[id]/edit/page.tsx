import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { InStoreCustomerForm } from "@/components/in-store";

export const metadata: Metadata = { title: "ویرایش مشتری حضوری" };

async function EditCustomerRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InStoreCustomerForm mode="edit" customerId={id} />;
}

export default function InStoreEditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <EditCustomerRoute params={params} />
    </Suspense>
  );
}
