import type { Metadata } from "next";
import { AdminBannersListView } from "@/components/admin/settings/banners-list-view";

export const metadata: Metadata = { title: "مدیریت بنرها" };

export default function AdminSettingsBannersPage() {
  return <AdminBannersListView />;
}
