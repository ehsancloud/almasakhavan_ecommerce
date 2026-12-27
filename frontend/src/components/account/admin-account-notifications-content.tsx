"use client";

import { useState } from "react";
import {
  AdminAccountCard,
  AdminAccountError,
  AdminAccountLoading,
  AdminAccountMockNotice,
  useAdminAccountData,
} from "@/components/account/admin-account-shared";
import { ToggleField } from "@/components/admin/ui/fields";
import { useToast } from "@/components/admin/ui/toast";
import { BellIcon, MailIcon, PhoneIcon } from "@/components/icons";
import {
  updateAdminAccount,
  type AdminAccount,
  type AdminAccountIdentityHint,
  type AdminAccountPatch,
} from "@/lib/admin-account";

/**
 * اعلان‌ها: تنظیمات اطلاع‌رسانی‌های مدیریتی حساب کاربری مدیریت.
 * هر تغییر ابتدا در سامانه ثبت می‌شود؛ در صورت خطا، وضعیت کلید به
 * حالت پیشین بازمی‌گردد و پیام خطا نمایش داده می‌شود.
 */
export function AdminAccountNotificationsContent() {
  const { identity, account, loading, error, reload, setAccount } =
    useAdminAccountData();

  if (loading && !account) {
    return <AdminAccountLoading label="در حال دریافت تنظیمات اعلان‌ها…" />;
  }
  if (error && !account) {
    return <AdminAccountError message={error} onRetry={reload} />;
  }
  if (!account || !identity.hint) return <AdminAccountLoading />;

  return (
    <div className="flex flex-col gap-5">
      {account.isMock && (
        <AdminAccountMockNotice>
          حالت نمایشی: تنظیمات اعلان‌ها در این حالت فقط در همین مرورگر ذخیره
          می‌شود و اطلاع‌رسانی واقعی ارسال نخواهد شد.
        </AdminAccountMockNotice>
      )}

      <NotificationsCard
        key={account.id}
        account={account}
        hint={identity.hint}
        onSaved={setAccount}
      />
    </div>
  );
}

function NotificationsCard({
  account,
  hint,
  onSaved,
}: {
  account: AdminAccount;
  hint: AdminAccountIdentityHint;
  onSaved: (account: AdminAccount) => void;
}) {
  const toast = useToast();
  const [notifySms, setNotifySms] = useState(account.notifySms);
  const [notifyEmail, setNotifyEmail] = useState(account.notifyEmail);
  const [savingKey, setSavingKey] = useState<"notifySms" | "notifyEmail" | null>(
    null,
  );

  const handleToggle = async (
    key: "notifySms" | "notifyEmail",
    next: boolean,
  ) => {
    if (savingKey) return;
    const previous = key === "notifySms" ? notifySms : notifyEmail;
    const setValue = key === "notifySms" ? setNotifySms : setNotifyEmail;
    const label = key === "notifySms" ? "اعلان پیامکی" : "اعلان ایمیلی";

    // Optimistic flip, reverted below if the server does not confirm.
    setValue(next);
    setSavingKey(key);
    try {
      const patch: AdminAccountPatch = { [key]: next };
      const updated = await updateAdminAccount(hint, patch);
      onSaved(updated);
      setNotifySms(updated.notifySms);
      setNotifyEmail(updated.notifyEmail);
      toast.success(
        "تنظیمات اعلان‌ها به‌روزرسانی شد",
        `${label} ${next ? "فعال" : "غیرفعال"} شد.${
          updated.isMock ? " این تغییر در حالت نمایشی فقط در همین مرورگر ذخیره شد." : ""
        }`,
      );
    } catch (err) {
      setValue(previous);
      const message =
        err instanceof Error ? err.message : "ذخیره تنظیمات اعلان‌ها انجام نشد.";
      toast.error("ذخیره تنظیمات انجام نشد", message);
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <AdminAccountCard
      title="اعلان‌های مدیریتی"
      description="اطلاع‌رسانی‌های مدیریتی مربوط به حساب و فعالیت‌های سامانه از طریق کانال‌های زیر ارسال می‌شود. کد تأیید ورود پیامکی مشمول این تنظیمات نیست و همواره ارسال می‌شود."
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
            <PhoneIcon className="h-4 w-4" />
          </span>
          <ToggleField
            id="admin-notify-sms"
            label="اعلان پیامکی"
            description="ارسال اطلاع‌رسانی‌های مدیریتی به شماره موبایل ثبت‌شده این حساب، از جمله رویدادهای مهم امنیتی و عملیاتی سامانه."
            checked={notifySms}
            disabled={savingKey !== null}
            onChange={(next) => void handleToggle("notifySms", next)}
            className="min-w-0 flex-1"
          />
        </div>

        <div className="flex items-start gap-3">
          <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
            <MailIcon className="h-4 w-4" />
          </span>
          <ToggleField
            id="admin-notify-email"
            label="اعلان ایمیلی"
            description="ارسال اطلاع‌رسانی‌های مدیریتی به نشانی ایمیل ثبت‌شده این حساب، از جمله گزارش‌ها و رویدادهای مهم سامانه."
            checked={notifyEmail}
            disabled={savingKey !== null}
            onChange={(next) => void handleToggle("notifyEmail", next)}
            className="min-w-0 flex-1"
          />
        </div>
      </div>

      <p className="flex items-start gap-2 text-[11px] leading-6 text-text-muted sm:text-xs">
        <BellIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          غیرفعال‌کردن اعلان‌ها بر ورود دومرحله‌ای با پیامک اثری ندارد؛ کد
          تأیید در هر بار ورود به حساب کاربری مدیریت الزامی است.
        </span>
      </p>
    </AdminAccountCard>
  );
}
