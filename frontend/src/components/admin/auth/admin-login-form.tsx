"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  LockIcon,
  ShieldCheckIcon,
  UserIcon,
} from "@/components/icons";
import {
  CheckboxField,
  PasswordField,
  TextField,
} from "@/components/admin/ui/fields";
import { OtpInput } from "@/components/auth/otp-input";
import { useCountdown } from "@/components/auth/use-countdown";
import { Button } from "@/components/ui/button";
import {
  ADMIN_OTP_LENGTH,
  ADMIN_OTP_TTL_SECONDS,
  beginAdminLogin,
  cancelAdminPendingOtp,
  DEMO_ADMIN_ACCOUNTS,
  getRememberedAdminUsername,
  resendAdminLoginOtp,
  sanitizeAdminNextPath,
  useAdminAuth,
  verifyAdminLoginOtp,
  type PendingAdminOtp,
} from "@/lib/admin/auth";
import { formatAdminNumber, toPersianDigits } from "@/lib/admin/format";
import {
  canAccessPath,
  getFirstAllowedRoute,
  ROLE_LABELS,
} from "@/lib/admin/permissions";
import { canAccessInStorePath } from "@/lib/in-store/permissions";
import { IS_SMS_MOCK_MODE, maskMobileNumber, MOCK_OTP_CODE } from "@/lib/sms/provider";
import { IS_LIVE_API } from "@/config/env";
import {
  ADMIN_SESSION_COOKIE,
  setSessionPresenceCookie,
} from "@/lib/session-cookies";
import type { AdminRole } from "@/lib/admin/types";
import { useUnifiedSessionCheck } from "@/lib/auth";
import { LOGO_SRC } from "@/config/brand";

function resolveAllowedDestination(role: AdminRole, nextPath: string | null) {
  if (!nextPath) return getFirstAllowedRoute(role);
  if (nextPath.startsWith("/in-store")) {
    return canAccessInStorePath(role, nextPath) ? nextPath : getFirstAllowedRoute(role);
  }
  return canAccessPath(role, nextPath) ? nextPath : getFirstAllowedRoute(role);
}

const NOOP_SUBSCRIBE = () => () => {};

/**
 * Standalone shared 2FA sign-in card for `/admin` and `/in-store` (D01 / A10).
 * Step 1: Username + Password. Step 2: Mandatory 6-digit SMS OTP on every login.
 */
export function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, ready } = useAdminAuth();
  // Already logged in on the storefront as an admin? The shared backend
  // session syncs in here and the effect below redirects — no second OTP.
  // Plain customers sync as non-admin and simply see the form.
  const sessionCheckPending = useUnifiedSessionCheck(ready && !user);

  const rememberedUsername = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    getRememberedAdminUsername,
    () => "",
  );
  const [usernameDraft, setUsernameDraft] = useState<string | null>(null);
  const username = usernameDraft ?? rememberedUsername;
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [pending, setPending] = useState<PendingAdminOtp | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpIssuedAt, setOtpIssuedAt] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const redirectedRef = useRef(false);

  const expiryRemaining = useCountdown(ADMIN_OTP_TTL_SECONDS, otpIssuedAt);
  const nextParam = sanitizeAdminNextPath(searchParams.get("next"));

  // Router cache can restore this form with a previous pending-OTP step
  // (incl. entered digits) after logout. Always start at credentials.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time stale-state reset on mount
    setPending(null);
    setOtpCode("");
    setPassword("");
    setError(null);
    cancelAdminPendingOtp();
  }, []);

  useEffect(() => {
    if (!ready || !user) return;
    // OTP verify in flight: handleVerifyOtp hard-navigates on success.
    // Redirecting here too would double-navigate (router.replace +
    // window.location.replace) and remount the destination.
    if (pending) return;
    if (redirectedRef.current) return;
    redirectedRef.current = true;
    // Session predates the middleware presence cookie: set it before
    // redirecting or middleware would bounce straight back here.
    setSessionPresenceCookie(ADMIN_SESSION_COOKIE);
    router.replace(resolveAllowedDestination(user.role, nextParam));
  }, [ready, user, pending, nextParam, router]);

  const handleCredentialsSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    // Browser autofill can fill the DOM inputs without firing React
    // onChange; read the submitted form values so autofilled
    // credentials are not submitted as empty state.
    const formData = new FormData(event.currentTarget);
    const submittedUsername =
      String(formData.get("username") ?? "").trim() || username;
    const submittedPassword =
      String(formData.get("password") ?? "") || password;
    if (submittedUsername !== username) setUsernameDraft(submittedUsername);
    if (submittedPassword !== password) setPassword(submittedPassword);

    setError(null);
    setIsSubmitting(true);
    try {
      const challenge = await beginAdminLogin({
        username: submittedUsername,
        password: submittedPassword,
        rememberMe,
      });
      setPending(challenge);
      setOtpCode("");
      setOtpIssuedAt(Date.now());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "خطا در بررسی اطلاعات ورود.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (codeOverride?: string) => {
    if (isSubmitting || !pending) return;
    const candidate = codeOverride ?? otpCode;
    if (candidate.length !== ADMIN_OTP_LENGTH) {
      setError("لطفاً کد تأیید ۶ رقمی را کامل وارد کنید.");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const signedIn = await verifyAdminLoginOtp(candidate);
      setOtpIssuedAt(0); // stop 250ms countdown re-renders before nav
      // Hard navigation: avoids stale router-cache/chunk state after
      // rebuilds and any login<->guard redirect ping-pong.
      window.location.replace(
        resolveAllowedDestination(signedIn.role, nextParam),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "کد تأیید نامعتبر است.");
      setOtpCode("");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (isSubmitting || !pending) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const updated = await resendAdminLoginOtp();
      setPending(updated);
      setOtpCode("");
      setOtpIssuedAt(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در ارسال مجدد کد.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBackToStep1 = () => {
    cancelAdminPendingOtp();
    setPending(null);
    setOtpCode("");
    setError(null);
  };

  if (ready && !user && sessionCheckPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-4" aria-live="polite">
        <span className="h-7 w-7 animate-spin rounded-full border-2 border-brand-primary/25 border-t-brand-primary" />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-gradient-to-br from-surface-light via-background to-brand-light/60 px-4 py-10">
      <div className="relative z-10 w-full max-w-md rounded-[28px] border border-border-subtle bg-surface-card p-6 shadow-card-hover sm:p-8">
        <div className="flex flex-col items-center text-center">
          <span className="flex items-center justify-center rounded-2xl border border-border-subtle bg-white px-4 py-3 shadow-card">
            <Image
              src={LOGO_SRC}
              alt="الماس اخوان"
              width={150}
              height={38}
              className="h-8 w-auto object-contain"
              preload
            />
          </span>
          <h1 className="mt-4 text-xl font-bold text-brand-dark">
            ورود به پنل مدیریت
          </h1>
          <p className="mt-1 text-xs leading-6 text-text-muted">
            {pending
              ? `کد تأیید به شماره‌ی ${toPersianDigits(maskMobileNumber(pending.mobile))} ارسال شد.`
              : "ورود دومرحله‌ای با نام‌کاربری، رمز عبور و کد تأیید پیامکی"}
          </p>
        </div>

        {!pending ? (
          <form
            onSubmit={handleCredentialsSubmit}
            noValidate
            autoComplete="on"
            className="mt-6 flex flex-col gap-4"
          >
            <TextField
              id="admin-username"
              name="username"
              label="نام کاربری"
              required
              dir="ltr"
              autoComplete="username"
              placeholder="admin"
              icon={<UserIcon className="h-4 w-4" />}
              value={username}
              onChange={(e) => {
                setUsernameDraft(e.target.value);
                if (error) setError(null);
              }}
              className="[&_input]:text-start"
            />

            <PasswordField
              id="admin-password"
              name="password"
              label="رمز عبور"
              required
              dir="ltr"
              autoComplete="current-password"
              placeholder="••••••••"
              icon={<LockIcon className="h-4 w-4" />}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              className="[&_input]:text-start"
            />

            <CheckboxField
              id="admin-remember"
              label="مرا به خاطر بسپار (نام‌کاربری ذخیره می‌شود؛ کد OTP در هر ورود الزامی است)"
              checked={rememberMe}
              onChange={setRememberMe}
            />

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-rose-text/20 bg-rose-soft px-3.5 py-2.5 text-xs font-bold text-rose-text"
              >
                <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
              endIcon={<ArrowLeftIcon className="h-4 w-4" />}
            >
              ادامه و ارسال کد تأیید
            </Button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleVerifyOtp();
            }}
            noValidate
            className="mt-6 flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <label htmlFor="admin-otp-code" className="text-xs font-bold text-text-primary">
                کد تأیید ۶ رقمی
              </label>
              <OtpInput
                id="admin-otp-code"
                length={ADMIN_OTP_LENGTH}
                value={otpCode}
                onChange={(val) => {
                  setOtpCode(val);
                  if (error) setError(null);
                }}
                invalid={Boolean(error)}
                autoFocus
                disabled={isSubmitting}
              />
            </div>

            {IS_SMS_MOCK_MODE && (
              <p className="rounded-xl bg-surface-light px-3 py-2 text-center text-[11px] font-bold text-brand-dark">
                حالت آزمایشی (Mock): پیامک واقعی ارسال نمی‌شود. کد تأیید:{" "}
                <span dir="ltr" className="font-mono text-brand-primary">
                  {toPersianDigits(MOCK_OTP_CODE)}
                </span>
              </p>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-rose-text/20 bg-rose-soft px-3.5 py-2.5 text-xs font-bold text-rose-text"
              >
                <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-xs text-text-muted">
              <span className="tabular-nums">
                {expiryRemaining > 0
                  ? `اعتبار کد: ${formatAdminNumber(expiryRemaining)} ثانیه`
                  : "کد منقضی شده است"}
              </span>

              <button
                type="button"
                disabled={expiryRemaining > 0 || isSubmitting}
                onClick={handleResendOtp}
                className="font-bold text-brand-primary disabled:cursor-not-allowed disabled:opacity-45 hover:text-brand-dark cursor-pointer"
              >
                ارسال مجدد کد
              </button>
            </div>

            <Button
              type="submit"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
              startIcon={<ShieldCheckIcon className="h-4 w-4" />}
            >
              تأیید کد و ورود
            </Button>

            <button
              type="button"
              onClick={handleBackToStep1}
              className="text-center text-xs font-bold text-text-muted hover:text-brand-dark cursor-pointer"
            >
              ویرایش اطلاعات / بازگشت
            </button>
          </form>
        )}

        {/* Quick demo guide (mock mode only; never shown against the live backend) */}
        {!IS_LIVE_API && (
        <div className="mt-6 rounded-2xl border border-border-subtle bg-background/70 p-3.5 text-[11px] text-text-muted">
          <p className="mb-2 font-bold text-brand-dark">حساب‌های نمونه‌ی تست (کد OTP: ۱۲۳۴۵۶):</p>
          <ul className="flex flex-col gap-1.5">
            {DEMO_ADMIN_ACCOUNTS.map((acc) => (
              <li key={acc.id} className="flex items-center justify-between gap-2">
                <span>
                  <strong className="text-text-primary">{ROLE_LABELS[acc.role]}</strong> ({acc.displayName})
                </span>
                <span dir="ltr" className="font-mono text-[10px] text-brand-dark">
                  {acc.username} / {acc.password}
                </span>
              </li>
            ))}
          </ul>
        </div>
        )}

        <div className="mt-4 text-center">
          <Link
            href="/"
            className="text-xs font-bold text-brand-primary hover:text-brand-dark"
          >
            بازگشت به فروشگاه الماس اخوان
          </Link>
        </div>
      </div>
    </div>
  );
}
