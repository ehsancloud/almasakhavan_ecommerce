import type { Metadata } from "next";
import { InStorePaymentsListView } from "@/components/in-store";

export const metadata: Metadata = { title: "پرداخت‌ها" };

export default function InStorePaymentsPage() {
  return <InStorePaymentsListView />;
}
