import type { Metadata } from "next";
import { AdminTicketsListView } from "@/components/admin/support/tickets-list-view";

export const metadata: Metadata = { title: "پشتیبانی" };

export default function AdminSupportPage() {
  return <AdminTicketsListView />;
}
