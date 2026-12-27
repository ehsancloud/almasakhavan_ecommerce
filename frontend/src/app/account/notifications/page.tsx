import type { Metadata } from "next";
import { AccountShell } from "@/components/account/account-shell";
import { AdminAccountNotificationsContent } from "@/components/account/admin-account-notifications-content";

export const metadata: Metadata = {
  title: "اعلان‌های حساب کاربری مدیریت",
  description:
    "تنظیمات اعلان پیامکی و اعلان ایمیلی حساب کاربری مدیریت الماس اخوان",
  robots: { index: false, follow: false },
};

export default function AccountNotificationsPage() {
  return (
    <AccountShell subtitle="تنظیمات اطلاع‌رسانی‌های مدیریتی حساب کاربری شما در این بخش مدیریت می‌شود.">
      <AdminAccountNotificationsContent />
    </AccountShell>
  );
}
