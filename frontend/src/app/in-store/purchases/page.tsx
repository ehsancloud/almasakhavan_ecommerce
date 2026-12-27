import type { Metadata } from "next";
import { InStorePurchasesListView } from "@/components/in-store";

export const metadata: Metadata = { title: "خرید عمده" };

export default function InStorePurchasesPage() {
  return <InStorePurchasesListView />;
}
