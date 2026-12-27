import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { AdminCustomerForm } from "@/components/admin/customers/customer-form";

export const metadata: Metadata = { title: "ویرایش مشتری" };

async function EditCustomerRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminCustomerForm mode="edit" customerId={id} />;
}

export default function AdminEditCustomerPage({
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
