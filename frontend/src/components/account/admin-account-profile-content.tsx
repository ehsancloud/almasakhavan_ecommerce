"use client";

import { useState, type FormEvent } from "react";
import {
  AdminAccountCard,
  AdminAccountError,
  AdminAccountField,
  AdminAccountLoading,
  AdminAccountMockNotice,
  useAdminAccountData,
} from "@/components/account/admin-account-shared";
import { useToast } from "@/components/admin/ui/toast";
import { AuthField } from "@/components/auth/auth-field";
import {
  CalendarIcon,
  ClockIcon,
  MailIcon,
  PhoneIcon,
  SaveIcon,
  ShieldCheckIcon,
  UserIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  adminAccountStatusLabelFa,
  adminRoleLabelFa,
  formatAdminAccountDateTime,
  updateAdminAccount,
  type AdminAccount,
  type AdminAccountIdentityHint,
} from "@/lib/admin-account";
import { validateEmail, validateFullName } from "@/lib/auth";
import { toPersianDigits } from "@/lib/format";

/**
 * اطلاعات حساب کاربری (admin variant of /account/profile): identity
 * summary plus editable name/email. Mobile is the login identifier and
 * the role is assigned by the system — both read-only. Saves await the
 * server before any success message.
 */
export function AdminAccountProfileContent() {
  const { identity, account, loading, error, reload, setAccount } =
    useAdminAccountData();

  if (loading && !account) return <AdminAccountLoading />;
  if (error && !account) {
    return <AdminAccountError message={error} onRetry={reload} />;
  }
  if (!account || !identity.hint) return <AdminAccountLoading />;

  const roleLabel = adminRoleLabelFa(account.role?.key, account.role?.nameFa);

  return (
    <div className="flex flex-col gap-5">
      {account.isMock && (
        <AdminAccountMockNotice>
          حالت نمایشی: اطلاعات این بخش از نشست محلی مدیریت خوانده می‌شود و
          تغییرات فقط در همین مرورگر ذخیره خواهد شد.
        </AdminAccountMockNotice>
      )}

      <AdminAccountCard
        title="مشخصات حساب کاربری"
        description="مشخصات هویتی و سازمانی حساب کاربری مدیریت شما در سامانه الماس اخوان."
        action={
          <span className="rounded-full bg-surface-light px-2.5 py-1 text-[10px] font-bold text-brand-dark">
            وضعیت حساب: {adminAccountStatusLabelFa(account.status)}
          </span>
        }
      >
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <AdminAccountField label="نام و نام خانوادگی">
            {account.fullName || "ثبت نشده است"}
          </AdminAccountField>
          <AdminAccountField label="نقش سازمانی">{roleLabel}</AdminAccountField>
          <AdminAccountField label="وضعیت حساب">
            {adminAccountStatusLabelFa(account.status)}
          </AdminAccountField>
          <AdminAccountField label="شماره موبایل (شناسه ورود)" dir="ltr">
            {toPersianDigits(account.mobile)}
          </AdminAccountField>
          <AdminAccountField label="تاریخ ایجاد حساب">
            <span className="inline-flex items-center gap-1.5">
              <CalendarIcon className="h-3.5 w-3.5 text-text-muted" />
              {formatAdminAccountDateTime(account.createdAt)}
            </span>
          </AdminAccountField>
          <AdminAccountField label="آخرین ورود">
            <span className="inline-flex items-center gap-1.5">
              <ClockIcon className="h-3.5 w-3.5 text-text-muted" />
              {formatAdminAccountDateTime(account.lastLoginAt)}
            </span>
          </AdminAccountField>
        </dl>
      </AdminAccountCard>

      <AdminProfileForm
        key={account.id}
        account={account}
        hint={identity.hint}
        roleLabel={roleLabel}
        onSaved={setAccount}
      />
    </div>
  );
}

function AdminProfileForm({
  account,
  hint,
  roleLabel,
  onSaved,
}: {
  account: AdminAccount;
  hint: AdminAccountIdentityHint;
  roleLabel: string;
  onSaved: (account: AdminAccount) => void;
}) {
  const toast = useToast();
  const [fullName, setFullName] = useState(account.fullName);
  const [email, setEmail] = useState(account.email ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const nextNameError = validateFullName(fullName);
    const nextEmailError = validateEmail(email);
    setNameError(nextNameError);
    setEmailError(nextEmailError);
    setFormError(null);
    if (nextNameError || nextEmailError) return;

    setSaving(true);
    try {
      const updated = await updateAdminAccount(hint, {
        fullName: fullName.trim().replace(/\s+/g, " "),
        email: email.trim(),
      });
      onSaved(updated);
      setFullName(updated.fullName);
      setEmail(updated.email ?? "");
      toast.success(
        "اطلاعات حساب کاربری به‌روزرسانی شد",
        updated.isMock
          ? "تغییرات در حالت نمایشی فقط در همین مرورگر ذخیره شد."
          : "تغییرات با موفقیت در سامانه ثبت شد.",
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "ذخیره اطلاعات حساب کاربری انجام نشد.";
      setFormError(message);
      toast.error("ذخیره اطلاعات انجام نشد", message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <AdminAccountCard
        title="ویرایش اطلاعات حساب کاربری"
        description="نام و نشانی ایمیل قابل ویرایش است. شماره موبایل شناسه ورود و نقش سازمانی توسط سامانه تعیین می‌شود و از این بخش قابل تغییر نیست."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AuthField
            id="admin-profile-fullname"
            label="نام و نام خانوادگی"
            icon={<UserIcon className="h-4 w-4" />}
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value);
              if (nameError) setNameError(null);
            }}
            error={nameError ?? undefined}
            autoComplete="name"
            disabled={saving}
          />

          <AuthField
            id="admin-profile-email"
            label="نشانی ایمیل"
            dir="ltr"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="name@example.com"
            icon={<MailIcon className="h-4 w-4" />}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (emailError) setEmailError(null);
            }}
            error={emailError ?? undefined}
            disabled={saving}
          />

          <AuthField
            id="admin-profile-mobile"
            label="شماره موبایل (شناسه ورود)"
            dir="ltr"
            value={toPersianDigits(account.mobile)}
            readOnly
            disabled
            icon={<PhoneIcon className="h-4 w-4" />}
            hint="شماره موبایل شناسه ورود به حساب کاربری مدیریت است و قابل تغییر نیست."
          />

          <AuthField
            id="admin-profile-role"
            label="نقش سازمانی"
            value={roleLabel}
            readOnly
            disabled
            icon={<ShieldCheckIcon className="h-4 w-4" />}
            hint="نقش سازمانی توسط مدیر کل سامانه تعیین می‌شود."
          />
        </div>

        {formError && (
          <p role="alert" className="text-[11px] font-bold text-rose-text">
            {formError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-subtle pt-3.5">
          <Button
            type="submit"
            size="sm"
            isLoading={saving}
            startIcon={<SaveIcon className="h-4 w-4" />}
          >
            ذخیره تغییرات
          </Button>
        </div>
      </AdminAccountCard>
    </form>
  );
}
