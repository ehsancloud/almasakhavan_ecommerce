import type { Metadata } from "next";
import { AdminUsersSettingsView } from "@/components/admin/settings/admins-settings-view";

export const metadata: Metadata = { title: "مدیران و دسترسی" };

export default function AdminSettingsAdminsPage() {
  return <AdminUsersSettingsView />;
}
