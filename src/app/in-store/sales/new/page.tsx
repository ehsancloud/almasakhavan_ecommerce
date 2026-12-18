import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminFormPageSkeleton } from "@/components/admin";
import { InStoreSaleForm } from "@/components/in-store";

export const metadata: Metadata = { title: "ثبت فروش حضوری" };

export default function InStoreNewSalePage() {
  return (
    <Suspense fallback={<AdminFormPageSkeleton />}>
      <InStoreSaleForm mode="create" />
    </Suspense>
  );
}
