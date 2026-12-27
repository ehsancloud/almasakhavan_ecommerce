import type { Metadata } from "next";
import { AdminHomeSettingsView } from "@/components/admin/settings/home-settings-view";

export const metadata: Metadata = { title: "مدیریت صفحه اصلی" };

export default function AdminSettingsHomePage() {
  return <AdminHomeSettingsView />;
}
