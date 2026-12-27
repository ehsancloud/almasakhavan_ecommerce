import type { Metadata } from "next";
import { AdminSocialSettingsView } from "@/components/admin/settings/social-settings-view";

export const metadata: Metadata = { title: "شبکه‌های اجتماعی" };

export default function AdminSettingsSocialPage() {
  return <AdminSocialSettingsView />;
}
