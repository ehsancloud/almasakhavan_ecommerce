import type { Metadata } from "next";
import { AdminGeneralSettingsView } from "@/components/admin/settings/general-settings-view";

export const metadata: Metadata = { title: "اطلاعات عمومی" };

export default function AdminSettingsGeneralPage() {
  return <AdminGeneralSettingsView />;
}
