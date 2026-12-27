import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountOrderDetailContent } from "@/components/account/account-order-detail-content";
import { AccountPageSkeleton } from "@/components/skeletons/page-skeletons";

export const metadata: Metadata = {
  title: "جزئیات سفارش",
  robots: { index: false, follow: false },
};

async function OrderDetailRoute({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <AccountOrderDetailContent code={code} />;
}

function OrderDetailFallback() {
  return <AccountPageSkeleton rows={2} />;
}

export default function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<OrderDetailFallback />}>
      <OrderDetailRoute params={params} />
    </Suspense>
  );
}
