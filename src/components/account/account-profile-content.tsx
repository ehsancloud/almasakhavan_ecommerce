"use client";

import { AccountShell } from "@/components/account/account-shell";
import { ProfileForm } from "@/components/account/profile-form";
import { useAuth } from "@/lib/auth";

/** Account details page (/account/profile). */
export function AccountProfileContent() {
  const { user } = useAuth();

  if (!user) return <AccountShell breadcrumb="اطلاعات حساب">{null}</AccountShell>;

  return (
    <AccountShell
      subtitle="نام و اطلاعات تماس خود را به‌روزرسانی کنید. شماره موبایل شناسه ورود شماست."
      breadcrumb="اطلاعات حساب"
    >
      <ProfileForm />
    </AccountShell>
  );
}
