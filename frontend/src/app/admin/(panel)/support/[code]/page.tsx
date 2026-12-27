import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { AdminTicketDetailView } from "@/components/admin/support/ticket-detail-view";

export const metadata: Metadata = { title: "جزئیات تیکت" };

async function TicketDetailRoute({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <AdminTicketDetailView ticketCode={code} />;
}

export default function AdminTicketDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <TicketDetailRoute params={params} />
    </Suspense>
  );
}
