"use client";

import { AccountShell } from "@/components/account/account-shell";
import { AdminAccountProfileContent } from "@/components/account/admin-account-profile-content";
import { ProfileForm } from "@/components/account/profile-form";
import { useAccountIdentity } from "@/lib/admin-account";

/**
 * Account details page (/account/profile). Admin identities get the
 * formal اطلاعات حساب کاربری variant; customers keep the existing form.
 */
export function AccountProfileContent() {
  const identity = useAccountIdentity();

  if (!identity.user) {
    return <AccountShell breadcrumb="اطلاعات حساب">{null}</AccountShell>;
  }

  if (identity.isAdmin) {
    return (
      <AccountShell subtitle="اطلاعات هویتی و سازمانی حساب کاربری مدیریت شما در این بخش نمایش داده می‌شود و نام و نشانی ایمیل از همین بخش قابل ویرایش است.">
        <AdminAccountProfileContent />
      </AccountShell>
    );
  }

  return (
    <AccountShell
      subtitle="نام و اطلاعات تماس خود را به‌روزرسانی کنید. شماره موبایل شناسه ورود شماست."
      breadcrumb="اطلاعات حساب"
    >
      <ProfileForm />
    </AccountShell>
  );
}
