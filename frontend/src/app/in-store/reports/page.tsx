import type { Metadata } from "next";
import { InStoreReportsListView } from "@/components/in-store";

export const metadata: Metadata = { title: "گزارش‌ها" };

export default function InStoreReportsPage() {
  return <InStoreReportsListView />;
}
