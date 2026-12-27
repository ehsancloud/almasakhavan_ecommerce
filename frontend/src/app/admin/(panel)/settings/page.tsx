import type { Metadata } from "next";
import { AdminSettingsIndexRedirect } from "@/components/admin/settings/settings-index-redirect";

export const metadata: Metadata = { title: "تنظیمات سایت" };

export default function AdminSettingsPage() {
  return <AdminSettingsIndexRedirect />;
}
