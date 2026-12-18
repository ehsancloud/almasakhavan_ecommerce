import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminTableSkeleton } from "@/components/admin";
import { InStoreReportDetailView } from "@/components/in-store";

export const metadata: Metadata = { title: "جزئیات گزارش" };

async function ReportDetailRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <InStoreReportDetailView slug={slug} />;
}

export default function InStoreReportDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<AdminTableSkeleton rows={6} columns={6} />}>
      <ReportDetailRoute params={params} />
    </Suspense>
  );
}
