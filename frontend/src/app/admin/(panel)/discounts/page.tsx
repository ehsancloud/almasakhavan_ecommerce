import type { Metadata } from "next";
import { AdminDiscountsListView } from "@/components/admin/discounts/discounts-list-view";

export const metadata: Metadata = { title: "تخفیف‌ها" };

export default function AdminDiscountsPage() {
  return <AdminDiscountsListView />;
}
