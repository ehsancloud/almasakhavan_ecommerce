import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { AdminOrderDetailView } from "@/components/admin/orders/order-detail-view";

export const metadata: Metadata = { title: "جزئیات سفارش" };

async function OrderDetailRoute({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <AdminOrderDetailView orderCode={code} />;
}

export default function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <OrderDetailRoute params={params} />
    </Suspense>
  );
}
