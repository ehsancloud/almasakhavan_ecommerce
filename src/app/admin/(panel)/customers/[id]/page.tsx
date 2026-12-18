import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { AdminCustomerProfileView } from "@/components/admin/customers/customer-profile-view";

export const metadata: Metadata = { title: "پروفایل مشتری" };

async function CustomerProfileRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminCustomerProfileView customerId={id} />;
}

export default function AdminCustomerProfilePage({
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
