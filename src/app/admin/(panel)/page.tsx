import type { Metadata } from "next";
import { AdminDashboardView } from "@/components/admin/dashboard/dashboard-view";

export const metadata: Metadata = { title: "داشبورد" };

export default function AdminDashboardPage() {
  return <AdminDashboardView />;
}
