import type { Metadata } from "next";
import { AdminBannerForm } from "@/components/admin/settings/banner-form";

export const metadata: Metadata = { title: "بنر جدید" };

export default function AdminNewBannerPage() {
  return <AdminBannerForm mode="create" />;
}
