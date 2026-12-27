import type { Metadata } from "next";
import { AdminSeoSettingsView } from "@/components/admin/settings/seo-settings-view";

export const metadata: Metadata = { title: "بهینه‌سازی سایت" };

export default function AdminSettingsSeoPage() {
  return <AdminSeoSettingsView />;
}
