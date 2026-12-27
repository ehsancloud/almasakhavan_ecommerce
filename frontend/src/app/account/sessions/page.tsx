import type { Metadata } from "next";
import { AccountShell } from "@/components/account/account-shell";
import { AdminAccountSessionsContent } from "@/components/account/admin-account-sessions-content";

export const metadata: Metadata = {
  title: "نشست‌های فعال حساب کاربری مدیریت",
  description:
    "مشاهده و مدیریت نشست‌های فعال حساب کاربری مدیریت الماس اخوان در دستگاه‌های مختلف",
  robots: { index: false, follow: false },
};

export default function AccountSessionsPage() {
  return (
    <AccountShell subtitle="نشست‌های فعال حساب کاربری مدیریت شما در دستگاه‌های مختلف در این بخش نمایش داده می‌شود و امکان لغو هر نشست فراهم است.">
      <AdminAccountSessionsContent />
    </AccountShell>
  );
}
