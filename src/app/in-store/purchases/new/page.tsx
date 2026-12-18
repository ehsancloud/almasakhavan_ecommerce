import type { Metadata } from "next";
import { InStorePurchaseForm } from "@/components/in-store";

export const metadata: Metadata = { title: "ثبت خرید عمده" };

export default function InStoreNewPurchasePage() {
  return <InStorePurchaseForm mode="create" />;
}
