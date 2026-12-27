import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { InStoreCheckForm } from "@/components/in-store";

export const metadata: Metadata = { title: "ویرایش چک" };

async function EditCheckRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InStoreCheckForm mode="edit" checkId={id} />;
}

export default function InStoreEditCheckPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <EditCheckRoute params={params} />
    </Suspense>
  );
}
