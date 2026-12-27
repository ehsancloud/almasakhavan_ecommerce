"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AdminAccountCard,
  AdminAccountConfirmModal,
  AdminAccountEmptyState,
  AdminAccountError,
  AdminAccountLoading,
  AdminAccountMockNotice,
  useAdminAccountData,
} from "@/components/account/admin-account-shared";
import { useToast } from "@/components/admin/ui/toast";
import {
  AlertTriangleIcon,
  CheckIcon,
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  RefreshIcon,
  ShieldCheckIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  changeAdminPassword,
  fetchAdminLoginHistory,
  formatAdminAccountDateTime,
  loginHistoryStatusLabelFa,
  parseUserAgentFa,
  revokeAllAdminSessions,
  type AdminAccountListResult,
  type AdminLoginHistoryEntry,
} from "@/lib/admin-account";
import { logout } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { toPersianDigits } from "@/lib/format";

const MIN_PASSWORD_LENGTH = 10;

/**
 * امنیت حساب: تغییر گذرواژه، وضعیت ورود دومرحله‌ای با پیامک (الزامی و
 * غیرقابل غیرفعال‌سازی)، تاریخچه ورود و خروج از تمامی دستگاه‌ها.
 */
export function AdminAccountSecurityContent() {
  const { account, loading, error, reload } = useAdminAccountData();

  if (loading && !account) {
    return <AdminAccountLoading label="در حال دریافت وضعیت امنیت حساب…" />;
  }
  if (error && !account) {
    return <AdminAccountError message={error} onRetry={reload} />;
  }
  if (!account) return <AdminAccountLoading />;

  return (
    <div className="flex flex-col gap-5">
      {account.isMock && (
        <AdminAccountMockNotice>
          حالت نمایشی: تغییر گذرواژه و خروج از دستگاه‌ها در این حالت فقط
          بررسی ظاهری فرم است و هیچ تغییری در سامانه ثبت نمی‌شود.
        </AdminAccountMockNotice>
      )}

      <ChangePasswordCard hasPassword={account.hasPassword} />
      <OtpStatusCard otpRequired={account.otpRequired} />
      <LoginHistoryCard />
      <DangerZoneCard />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* تغییر گذرواژه                                                       */
/* ------------------------------------------------------------------ */

function passwordStrength(password: string): { score: number; label: string } {
  if (!password) return { score: 0, label: "ثبت نشده" };
  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (password.length >= 14) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const normalized = Math.min(4, Math.max(1, score - (score === 5 ? 1 : 0)));
  const labels = ["", "ضعیف", "متوسط", "خوب", "قوی"];
  return { score: normalized, label: labels[normalized] };
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  error,
  autoComplete,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoComplete: string;
  disabled?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-bold text-text-primary">
        {label}
      </label>
      <div
        className={cn(
          "flex h-12 items-center gap-2 rounded-2xl border bg-background/60 px-3.5 transition-colors",
          "focus-within:border-brand-primary focus-within:bg-white",
          error ? "border-rose-text/60" : "border-border-subtle",
        )}
      >
        <span className="shrink-0 text-text-muted">
          <LockIcon className="h-4 w-4" />
        </span>
        <input
          id={id}
          type={visible ? "text" : "password"}
          dir="ltr"
          autoComplete={autoComplete}
          value={value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          className="w-full bg-transparent text-start text-sm tabular-nums tracking-[0.08em] text-text-primary placeholder:text-text-muted focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "پنهان‌کردن گذرواژه" : "نمایش گذرواژه"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-light hover:text-brand-dark"
        >
          {visible ? (
            <EyeOffIcon className="h-4 w-4" />
          ) : (
            <EyeIcon className="h-4 w-4" />
          )}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-[11px] font-bold text-rose-text">
          {error}
        </p>
      )}
    </div>
  );
}

function ChangePasswordCard({ hasPassword }: { hasPassword: boolean }) {
  const toast = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const strength = passwordStrength(newPassword);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors: typeof errors = {};
    if (hasPassword && !currentPassword) {
      nextErrors.current = "گذرواژه فعلی را وارد کنید.";
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      nextErrors.next = `گذرواژه جدید باید حداقل ${toPersianDigits(MIN_PASSWORD_LENGTH)} نویسه باشد.`;
    } else if (hasPassword && newPassword === currentPassword) {
      nextErrors.next = "گذرواژه جدید نباید با گذرواژه فعلی یکسان باشد.";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirm = "تکرار گذرواژه با گذرواژه جدید یکسان نیست.";
    }
    setErrors(nextErrors);
    setFormError(null);
    setSuccessNote(null);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const result = await changeAdminPassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      if (result.isMock) {
        const note =
          "در حالت نمایشی گذرواژه‌ای تغییر نکرد. تغییر گذرواژه در حالت عملیاتی سامانه اعمال می‌شود.";
        setSuccessNote(note);
        toast.info("حالت نمایشی", note);
        setSaving(false);
        return;
      }
      const note =
        result.sessionsRevoked !== null
          ? `گذرواژه با موفقیت تغییر کرد و ${toPersianDigits(result.sessionsRevoked)} نشست فعال این حساب لغو شد؛ برای ادامه با گذرواژه جدید وارد شوید.`
          : "گذرواژه با موفقیت تغییر کرد. تمامی نشست‌های فعال این حساب لغو شد؛ برای ادامه با گذرواژه جدید وارد شوید.";
      setSuccessNote(note);
      toast.success("گذرواژه تغییر کرد", note);
      // Backend revoked every refresh-token family: end the local session
      // and return to the admin login (brief pause so the note is read).
      await logout();
      window.setTimeout(() => window.location.replace("/admin/login"), 1800);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "تغییر گذرواژه انجام نشد.";
      setFormError(message);
      toast.error("تغییر گذرواژه انجام نشد", message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <AdminAccountCard
        title="تغییر گذرواژه"
        description={`گذرواژه جدید باید حداقل ${toPersianDigits(MIN_PASSWORD_LENGTH)} نویسه باشد. پس از تغییر گذرواژه، تمامی نشست‌های فعال این حساب لغو می‌شود و ورود مجدد الزامی است.`}
      >
        {!hasPassword && (
          <p className="flex items-start gap-2 rounded-2xl bg-info-soft px-3.5 py-3 text-[11px] font-bold leading-6 text-info-text sm:text-xs">
            <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              برای این حساب تاکنون گذرواژه‌ای ثبت نشده است؛ گذرواژه جدید را
              در این بخش تعیین کنید.
            </span>
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PasswordField
            id="admin-current-password"
            label="گذرواژه فعلی"
            value={currentPassword}
            onChange={(value) => {
              setCurrentPassword(value);
              if (errors.current) setErrors((prev) => ({ ...prev, current: undefined }));
            }}
            error={errors.current}
            autoComplete="current-password"
            disabled={saving}
          />
          <div className="flex flex-col gap-2">
            <PasswordField
              id="admin-new-password"
              label="گذرواژه جدید"
              value={newPassword}
              onChange={(value) => {
                setNewPassword(value);
                if (errors.next) setErrors((prev) => ({ ...prev, next: undefined }));
              }}
              error={errors.next}
              autoComplete="new-password"
              disabled={saving}
            />
            <div className="flex items-center gap-2" aria-live="polite">
              <div
                className="flex flex-1 gap-1"
                role="meter"
                aria-label="قدرت گذرواژه جدید"
                aria-valuemin={0}
                aria-valuemax={4}
                aria-valuenow={strength.score}
                aria-valuetext={strength.label}
              >
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-colors",
                      step <= strength.score
                        ? strength.score <= 1
                          ? "bg-rose-text"
                          : strength.score === 2
                            ? "bg-warning-text"
                            : "bg-brand-primary"
                        : "bg-border-subtle",
                    )}
                  />
                ))}
              </div>
              <span className="text-[10px] font-bold text-text-muted">
                قدرت گذرواژه: {strength.label}
              </span>
            </div>
          </div>
          <PasswordField
            id="admin-confirm-password"
            label="تکرار گذرواژه جدید"
            value={confirmPassword}
            onChange={(value) => {
              setConfirmPassword(value);
              if (errors.confirm) setErrors((prev) => ({ ...prev, confirm: undefined }));
            }}
            error={errors.confirm}
            autoComplete="new-password"
            disabled={saving}
          />
        </div>

        {formError && (
          <p role="alert" className="text-[11px] font-bold text-rose-text">
            {formError}
          </p>
        )}
        {successNote && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-2xl bg-brand-light/60 px-3.5 py-3 text-[11px] font-bold leading-6 text-brand-dark sm:text-xs"
          >
            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successNote}</span>
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-subtle pt-3.5">
          <Button
            type="submit"
            size="sm"
            isLoading={saving}
            startIcon={<LockIcon className="h-4 w-4" />}
          >
            تغییر گذرواژه
          </Button>
        </div>
      </AdminAccountCard>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* ورود دومرحله‌ای با پیامک                                            */
/* ------------------------------------------------------------------ */

function OtpStatusCard({ otpRequired }: { otpRequired: boolean }) {
  return (
    <AdminAccountCard
      title="ورود دومرحله‌ای با پیامک"
      description="ورود به حساب کاربری مدیریت در دو مرحله انجام می‌شود: ابتدا گذرواژه و سپس کد تأیید پیامکی ارسال‌شده به شماره موبایل ثبت‌شده."
      action={
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-2.5 py-1 text-[10px] font-bold text-brand-dark">
          <ShieldCheckIcon className="h-3.5 w-3.5" />
          {otpRequired ? "فعال و الزامی" : "فعال"}
        </span>
      }
    >
      <p className="text-[11px] leading-6 text-text-muted sm:text-xs">
        کد تأیید پیامکی در هر بار ورود به حساب کاربری مدیریت الزامی است و
        امکان غیرفعال‌کردن آن وجود ندارد. این الزام برای حفاظت از دسترسی‌های
        مدیریتی سامانه تعیین شده است و در صورت تغییر شماره موبایل، موضوع باید
        از طریق مدیر کل سامانه پیگیری شود.
      </p>
    </AdminAccountCard>
  );
}

/* ------------------------------------------------------------------ */
/* تاریخچه ورود                                                        */
/* ------------------------------------------------------------------ */

function LoginHistoryCard() {
  const [result, setResult] = useState<AdminAccountListResult<AdminLoginHistoryEntry> | null>(null);
  const [errorState, setErrorState] = useState<{ token: number; message: string } | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const error = errorState?.token === reloadToken ? errorState.message : null;

  useEffect(() => {
    let cancelled = false;
    fetchAdminLoginHistory()
      .then((next) => {
        if (!cancelled) setResult(next);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorState({
            token: reloadToken,
            message: err instanceof Error ? err.message : "دریافت تاریخچه ورود انجام نشد.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  return (
    <AdminAccountCard
      title="تاریخچه ورود"
      description="نشست‌های اخیر این حساب کاربری، شامل دستگاه، نشانی IP و وضعیت هر نشست."
    >
      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-[11px] font-bold leading-6 text-rose-text sm:text-xs">
            {error}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setReloadToken((token) => token + 1)}
            startIcon={<RefreshIcon className="h-4 w-4" />}
          >
            تلاش مجدد
          </Button>
        </div>
      ) : result === null ? (
        <p className="flex items-center gap-2.5 text-xs font-bold text-text-muted" aria-live="polite">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-primary/25 border-t-brand-primary" />
          در حال دریافت تاریخچه ورود…
        </p>
      ) : result.isMock ? (
        <AdminAccountEmptyState
          title="تاریخچه ورود در حالت نمایشی در دسترس نیست"
          description="در حالت نمایشی نشست واقعی ثبت نمی‌شود؛ تاریخچه ورود پس از اتصال به سامانه عملیاتی در این بخش نمایش داده خواهد شد."
          icon={<ClockIcon className="h-5 w-5" />}
        />
      ) : result.items.length === 0 ? (
        <AdminAccountEmptyState
          title="سابقه ورودی ثبت نشده است"
          description="برای این حساب کاربری هنوز نشست ورودی در سامانه ثبت نشده است."
          icon={<ClockIcon className="h-5 w-5" />}
        />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {result.items.map((entry) => {
            const device = parseUserAgentFa(entry.userAgent);
            return (
              <li
                key={entry.familyId}
                className="flex flex-col gap-2 rounded-2xl border border-border-subtle px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-brand-dark">
                    {device.label}
                    <span className="rounded-full bg-surface-light px-2 py-0.5 text-[10px] font-bold text-text-muted">
                      {device.device}
                    </span>
                    {entry.current && (
                      <span className="rounded-full bg-brand-light px-2 py-0.5 text-[10px] font-bold text-brand-dark">
                        نشست فعلی
                      </span>
                    )}
                    <span className="rounded-full bg-surface-light px-2 py-0.5 text-[10px] font-bold text-brand-dark">
                      {loginHistoryStatusLabelFa(entry.status)}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] leading-5 text-text-muted">
                    آغاز نشست: {formatAdminAccountDateTime(entry.startedAt)}
                    {entry.lastSeenAt
                      ? ` · آخرین فعالیت: ${formatAdminAccountDateTime(entry.lastSeenAt)}`
                      : ""}
                  </p>
                </div>
                <p dir="ltr" className="shrink-0 text-end text-[11px] font-bold tabular-nums text-text-muted">
                  {entry.ip ? toPersianDigits(entry.ip) : "IP ثبت نشده است"}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </AdminAccountCard>
  );
}

/* ------------------------------------------------------------------ */
/* خروج از تمامی دستگاه‌ها                                             */
/* ------------------------------------------------------------------ */

function DangerZoneCard() {
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleRevokeAll = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await revokeAllAdminSessions();
      setConfirmOpen(false);
      if (result.isMock) {
        toast.info(
          "حالت نمایشی",
          "در حالت نمایشی نشستی لغو نشد. خروج از تمامی دستگاه‌ها در حالت عملیاتی سامانه اعمال می‌شود.",
        );
        setBusy(false);
        return;
      }
      toast.success(
        "خروج از تمامی دستگاه‌ها انجام شد",
        "تمامی نشست‌های فعال این حساب لغو شد؛ برای ادامه مجدداً وارد شوید.",
      );
      await logout();
      window.setTimeout(() => window.location.replace("/admin/login"), 1200);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "خروج از تمامی دستگاه‌ها انجام نشد.";
      toast.error("عملیات انجام نشد", message);
      setBusy(false);
    }
  };

  return (
    <AdminAccountCard
      title="خروج از تمامی دستگاه‌ها"
      description="با اجرای این عملیات، تمامی نشست‌های فعال این حساب کاربری در همه دستگاه‌ها لغو می‌شود و ورود مجدد در هر دستگاه الزامی خواهد بود. در صورت مشاهده فعالیت مشکوک، این عملیات توصیه می‌شود."
      tone="danger"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[11px] font-bold text-rose-text sm:text-xs">
          <AlertTriangleIcon className="h-4 w-4 shrink-0" />
          این عملیات نشست فعلی شما را نیز پایان می‌دهد.
        </p>
        <Button
          size="sm"
          onClick={() => setConfirmOpen(true)}
          className="bg-rose-text text-white hover:bg-[#a83a3a] focus-visible:ring-rose-text/35"
        >
          خروج از تمامی دستگاه‌ها
        </Button>
      </div>

      <AdminAccountConfirmModal
        open={confirmOpen}
        title="خروج از تمامی دستگاه‌ها"
        description="تمامی نشست‌های فعال این حساب کاربری، از جمله نشست فعلی، لغو خواهد شد و برای ادامه کار ورود مجدد الزامی است. آیا از اجرای این عملیات اطمینان دارید؟"
        confirmLabel="خروج از تمامی دستگاه‌ها"
        busy={busy}
        onConfirm={handleRevokeAll}
        onClose={() => setConfirmOpen(false)}
      />
    </AdminAccountCard>
  );
}
