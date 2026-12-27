import type { Metadata } from "next";
import { AdminReportsView } from "@/components/admin/reports/reports-view";

export const metadata: Metadata = { title: "گزارش‌ها" };

export default function AdminReportsPage() {
  return <AdminReportsView />;
}
