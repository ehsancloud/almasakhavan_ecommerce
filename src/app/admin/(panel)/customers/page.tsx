import type { Metadata } from "next";
import { AdminCustomersListView } from "@/components/admin/customers/customers-list-view";

export const metadata: Metadata = { title: "مشتریان" };

export default function AdminCustomersPage() {
  return <AdminCustomersListView />;
}
