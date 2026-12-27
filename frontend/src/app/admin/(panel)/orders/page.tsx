import type { Metadata } from "next";
import { AdminOrdersListView } from "@/components/admin/orders/orders-list-view";

export const metadata: Metadata = { title: "سفارشات" };

export default function AdminOrdersPage() {
  return <AdminOrdersListView />;
}
