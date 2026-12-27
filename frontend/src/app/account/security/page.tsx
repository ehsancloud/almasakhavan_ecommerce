import type { Metadata } from "next";
import { AccountShell } from "@/components/account/account-shell";
import { AdminAccountSecurityContent } from "@/components/account/admin-account-security-content";

export const metadata: Metadata = {
  title: "امنیت حساب کاربری مدیریت",
  description:
    "تغییر گذرواژه، وضعیت ورود دومرحله‌ای با پیامک و تاریخچه ورود حساب کاربری مدیریت الماس اخوان",
  robots: { index: false, follow: false },
};

export default function AccountSecurityPage() {
  return (
    <AccountShell subtitle="گذرواژه، ورود دومرحله‌ای با پیامک و تاریخچه ورود حساب کاربری مدیریت شما در این بخش مدیریت می‌شود.">
      <AdminAccountSecurityContent />
    </AccountShell>
  );
}
