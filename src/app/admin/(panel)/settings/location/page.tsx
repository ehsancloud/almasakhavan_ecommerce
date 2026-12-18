import type { Metadata } from "next";
import { AdminLocationSettingsView } from "@/components/admin/settings/location-settings-view";

export const metadata: Metadata = { title: "نشانی و نقشه" };

export default function AdminSettingsLocationPage() {
  return <AdminLocationSettingsView />;
}
