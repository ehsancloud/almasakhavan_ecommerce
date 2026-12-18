import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSmsSettingsView } from "@/components/admin/settings/sms-settings-view";

export const metadata: Metadata = { title: "تنظیمات پیامک‌ها" };

export default function AdminSettingsSmsPage() {
  return (
    <Suspense>
      <AdminSmsSettingsView />
    </Suspense>
  );
}
