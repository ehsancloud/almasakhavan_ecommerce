import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminTableSkeleton } from "@/components/admin";
import { InStoreInventoryView } from "@/components/in-store";

export const metadata: Metadata = { title: "انبار و موجودی" };

export default function InStoreInventoryPage() {
  return (
    <Suspense fallback={<AdminTableSkeleton rows={6} columns={6} />}>
      <InStoreInventoryView />
    </Suspense>
  );
}
