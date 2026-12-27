import type { Metadata } from "next";
import { AccountShell } from "@/components/account/account-shell";
import { AdminAccountAccessContent } from "@/components/account/admin-account-access-content";

export const metadata: Metadata = {
  title: "دسترسی‌ها و فعالیت حساب کاربری مدیریت",
  description:
    "نقش سازمانی، مجوزها و فعالیت‌های اخیر حساب کاربری مدیریت الماس اخوان",
  robots: { index: false, follow: false },
};

export default function AccountAccessPage() {
  return (
    <AccountShell subtitle="نقش سازمانی، مجوزها و فعالیت‌های اخیر حساب کاربری مدیریت شما در این بخش نمایش داده می‌شود.">
      <AdminAccountAccessContent />
    </AccountShell>
  );
}
