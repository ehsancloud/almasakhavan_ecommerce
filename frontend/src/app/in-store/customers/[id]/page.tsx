import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { InStoreCustomerProfileView } from "@/components/in-store";

export const metadata: Metadata = { title: "سوابق مشتری" };

async function CustomerProfileRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <InStoreCustomerProfileView customerId={id} />;
}

export default function InStoreCustomerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <CustomerProfileRoute params={params} />
    </Suspense>
  );
}
