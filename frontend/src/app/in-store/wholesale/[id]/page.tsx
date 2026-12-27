import type { Metadata } from "next";
import { Suspense } from "react";
import { InStoreWholesaleDetailView } from "@/components/in-store/wholesale/wholesale-detail-view";

export const metadata: Metadata = { title: "جزئیات درخواست عمده" };

export default async function InStoreWholesaleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense>
      <InStoreWholesaleDetailView requestId={id} />
    </Suspense>
  );
}
