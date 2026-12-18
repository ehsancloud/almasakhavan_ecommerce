import type { Metadata } from "next";
import { InStoreWholesaleListView } from "@/components/in-store/wholesale/wholesale-list-view";

export const metadata: Metadata = { title: "درخواست‌های عمده" };

export default function InStoreWholesalePage() {
  return <InStoreWholesaleListView />;
}
