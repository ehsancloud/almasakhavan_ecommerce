import type { Metadata } from "next";
import { InStoreSalesListView } from "@/components/in-store";

export const metadata: Metadata = { title: "فروش حضوری" };

export default function InStoreSalesPage() {
  return <InStoreSalesListView />;
}
