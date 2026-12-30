"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AuthCardHeader } from "@/components/auth/auth-shell";
import { AuthField } from "@/components/auth/auth-field";
import { OtpInput } from "@/components/auth/otp-input";
import { formatCountdown, useCountdown } from "@/components/auth/use-countdown";
import {
  ClockIcon,
  LockIcon,
  PhoneIcon,
  SendIcon,
  UserIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { AuthFormSkeleton } from "@/components/ui/skeleton";
import {
  AuthError,
  OTP_LENGTH,
  OTP_RESEND_SECONDS,
  OTP_TTL_SECONDS,
  isPlaceholderProfileName,
  registerAccount,
  revalidateLiveSession,
  requestOtp,
  useAuth,
  useUnifiedSessionCheck,
  validateFullName,
  verifyOtp,
} from "@/lib/auth";
import { isValidMobile, normalizeMobile } from "@/lib/mobile";
import { toPersianDigits } from "@/lib/format";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";
import {
  CUSTOMER_SESSION_COOKIE,
  setSessionPresenceCookie,
} from "@/lib/session-cookies";

export type AuthMode = "login" | "register";
type Step = "mobile" | "otp" | "profile";

/** Only allow same-origin relative redirects (no open-redirect via ?next=). */
function safeNextPath(value: string | null): string {
  if (!value) return "/account";
  if (!value.startsWith("/") || value.startsWith("//")) return "/account";
  return value;
}

interface AuthFlowProps {
  mode: AuthMode;
}

/**
 * Combined login / registration wizard shared by /login and /register.
 * Mobile → OTP → (new numbers only) full name → account dashboard.
 */
export function AuthFlow({ mode }: AuthFlowProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const { user, ready } = useAuth();
  // A cached local profile alone must never auto-redirect to the
  // account: after logout a stale profile/cookie could resurrect the
  // session with no OTP. Verify against the backend first (live mode);
  // a dead session clears the cache and the form below stays.
  const [serverVerifiedUserId, setServerVerifiedUserId] = useState<
    string | null
  >(null);
  useEffect(() => {
    let cancelled = false;
    void revalidateLiveSession({ force: true }).then((verified) => {
      if (!cancelled) setServerVerifiedUserId(verified?.id ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  // Already logged in via /admin? Sync the shared backend session; the
  // effect below then redirects to `next` with no second OTP.
  const sessionCheckPending = useUnifiedSessionCheck(ready && !user);

  const [step, setStep] = useState<Step>("mobile");
  const [mobile, setMobile] = useState("");
  const [fullName, setFullName] = useState("");
  const [code, setCode] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [adminMobile, setAdminMobile] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [otpIssuedAt, setOtpIssuedAt] = useState(0);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [resendRemaining, setResendRemaining] = useState(0);
  const expiryRemaining = useCountdown(OTP_TTL_SECONDS, otpIssuedAt);

  // Already signed in → straight to the account area. Never while the
  // wizard is mid-flow (otp/profile steps own navigation), and never for
  // a placeholder-name profile (abandoned name step / unified-session
  // sync): that user still owes us a real name, so show the profile step.
  // Placeholder-name session (abandoned name step / unified sync): open
  // straight on the profile step (adjust state during render, same
  // pattern as the shells, to avoid setState-in-effect).
  const placeholderUserId =
    ready && user && step === "mobile" && isPlaceholderProfileName(user.fullName)
      ? user.id
      : null;
  const [profileStepFor, setProfileStepFor] = useState<string | null>(null);
  if (placeholderUserId && profileStepFor !== placeholderUserId && user) {
    setProfileStepFor(placeholderUserId);
    setMobile(user.mobile);
    setStep("profile");
  }

  useEffect(() => {
    if (!ready || !user || step !== "mobile") return;
    if (IS_LIVE_API && serverVerifiedUserId !== user.id) return;
    if (isPlaceholderProfileName(user.fullName)) return;
    // Session predates the middleware presence cookie: set it first or
    // middleware would bounce straight back to /login.
    setSessionPresenceCookie(CUSTOMER_SESSION_COOKIE);
    router.replace(nextPath);
  }, [ready, user, step, router, nextPath, serverVerifiedUserId]);

  // Resend cooldown ticks alongside the code expiry.
  useEffect(() => {
    if (step !== "otp" || resendRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setResendRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, resendRemaining]);

  const sendCode = async (targetMobile: string) => {
    setFormError(null);
    setFieldError(null);
    setAdminMobile(false);
    setIsSubmitting(true);
    try {
      const result = await requestOtp(targetMobile);
      setDevCode(result.devCode);
      setOtpIssuedAt(Date.now());
      setResendRemaining(OTP_RESEND_SECONDS);
      setCode("");
      setStep("otp");
    } catch (error) {
      if (error instanceof AuthError) {
        if (error.code === "invalid-mobile") setFieldError(error.message);
        else setFormError(error.message);
        if (error.code === "admin-mobile") setAdminMobile(true);
        if (error.code === "rate-limited" || error.code === "resend-cooldown") {
          setResendRemaining(error.retryAfter ?? OTP_RESEND_SECONDS);
        }
      } else {
        setFormError("ارسال کد با خطا مواجه شد. لطفاً دوباره تلاش کنید.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMobileSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const normalized = normalizeMobile(mobile);
    if (!normalized) {
      setFieldError("شماره موبایل را وارد کنید.");
      return;
    }
    if (!isValidMobile(normalized)) {
      setFieldError("شماره موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).");
      return;
    }

    setMobile(normalized);
    void sendCode(normalized);
  };

  const handleVerify = async (value: string) => {
    if (isSubmitting) return;
    if (value.length !== OTP_LENGTH) {
      setFormError("کد تأیید ۶ رقمی را کامل وارد کنید.");
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    try {
      const result = await verifyOtp(mobile, value);
      if (result.status === "login") {
        // Hard navigation: a soft replace can be swallowed by the router
        // cache when an earlier replace to the same path was cancelled.
        window.location.replace(nextPath);
        return;
      }
      setStep("profile");
      setCode("");
    } catch (error) {
      if (error instanceof AuthError) {
        setFormError(error.message);
        setCode("");
        if (error.code === "too-many-attempts" || error.code === "expired") setDevCode(null);
      } else {
        setFormError("تأیید کد با خطا مواجه شد. لطفاً دوباره تلاش کنید.");
        setCode("");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleProfileSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nameError = validateFullName(fullName);
    if (nameError) {
      setFieldError(nameError);
      return;
    }

    setFieldError(null);
    setFormError(null);
    setIsSubmitting(true);
    try {
      await registerAccount(mobile, fullName);
      // Hard navigation (see handleVerify): guarantees the redirect even
      // if a previous soft replace to `next` was cancelled/deduped.
      // Keep the loading state until the browser actually leaves.
      window.location.replace(nextPath);
    } catch (error) {
      const message =
        error instanceof AuthError
          ? error.message
          : "ساخت حساب با خطا مواجه شد. لطفاً دوباره تلاش کنید.";
      setFieldError(message);
      setFormError(message);
      setIsSubmitting(false);
    }
  };

  const handleResend = () => {
    if (resendRemaining > 0 || isSubmitting) return;
    void sendCode(mobile);
  };

  const handleEditMobile = () => {
    setStep("mobile");
    setCode("");
    setFormError(null);
    setFieldError(null);
    setDevCode(null);
    setResendRemaining(0);
  };

  const switchHref = (target: AuthMode) =>
    nextPath === "/account"
      ? `/${target}`
      : `/${target}?next=${encodeURIComponent(nextPath)}`;

  if (!ready || sessionCheckPending) {
    return <AuthFormSkeleton fields={mode === "register" ? 3 : 2} />;
  }

  if (step === "otp") {
    return (
      <div className="flex flex-col gap-6">
        <AuthCardHeader
          icon={<LockIcon className="h-5 w-5" />}
          title="تأیید شماره موبایل"
          description={`کد ۶ رقمی ارسال‌شده به شماره ${toPersianDigits(mobile)} را وارد کنید.`}
        />

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleVerify(code);
          }}
          noValidate
          className="flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="otp-code" className="text-xs font-bold text-text-primary">
              کد تأیید
            </label>
            <OtpInput
              id="otp-code"
              value={code}
              onChange={(value) => {
                setCode(value);
                if (formError) setFormError(null);
              }}
              length={OTP_LENGTH}
              invalid={Boolean(formError)}
              disabled={isSubmitting}
              autoFocus
              describedBy={formError ? "otp-error" : undefined}
            />
            {formError && (
              <p id="otp-error" role="alert" className="text-[11px] font-bold text-rose-text">
                {formError}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 text-text-muted">
              <ClockIcon className="h-3.5 w-3.5" />
              {expiryRemaining > 0 ? (
                <span dir="ltr" className="tabular-nums">
                  {formatCountdown(expiryRemaining)}
                </span>
              ) : (
                <span className="font-bold text-rose-text">کد منقضی شد</span>
              )}
            </span>

            <button
              type="button"
              onClick={handleResend}
              disabled={resendRemaining > 0 || isSubmitting}
              className={cn(
                "font-bold transition-colors",
                resendRemaining > 0
                  ? "cursor-not-allowed text-text-muted"
                  : "text-brand-primary hover:text-brand-dark",
              )}
            >
              {resendRemaining > 0
                ? `ارسال مجدد کد تا ${toPersianDigits(resendRemaining)} ثانیه`
                : "ارسال مجدد کد"}
            </button>
          </div>

          {devCode && (
            <p className="rounded-2xl bg-surface-light px-3.5 py-2.5 text-[11px] leading-6 text-brand-dark">
              حالت آزمایشی: پیامک واقعی ارسال نمی‌شود. کد شما{" "}
              <span dir="ltr" className="font-bold tabular-nums">
                {devCode}
              </span>{" "}
              است.
            </p>
          )}

          <Button type="submit" size="lg" fullWidth isLoading={isSubmitting} shape="rounded">
            تأیید و ادامه
          </Button>

          <button
            type="button"
            onClick={handleEditMobile}
            className="mx-auto text-[11px] font-bold text-text-muted transition-colors hover:text-brand-primary"
          >
            ویرایش شماره موبایل
          </button>
        </form>
      </div>
    );
  }

  if (step === "profile") {
    return (
      <div className="flex flex-col gap-6">
        <AuthCardHeader
          icon={<UserIcon className="h-5 w-5" />}
          title="ساخت حساب کاربری"
          description="برای ساخت حساب، نام و نام خانوادگی خود را وارد کنید."
        />

        <form onSubmit={handleProfileSubmit} noValidate className="flex flex-col gap-4">
          <AuthField
            id="register-fullname"
            label="نام و نام خانوادگی"
            placeholder="مثلاً نازنین رضایی"
            icon={<UserIcon className="h-4 w-4" />}
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value);
              if (fieldError) setFieldError(null);
            }}
            error={fieldError ?? undefined}
            autoComplete="name"
            autoFocus
            disabled={isSubmitting}
          />

          <AuthField
            id="register-mobile"
            label="شماره موبایل"
            dir="ltr"
            value={toPersianDigits(mobile)}
            readOnly
            disabled
            icon={<PhoneIcon className="h-4 w-4" />}
          />

          {formError && (
            <p role="alert" className="text-[11px] font-bold text-rose-text">
              {formError}
            </p>
          )}

          <Button type="submit" size="lg" fullWidth isLoading={isSubmitting} shape="rounded">
            تأیید و ساخت حساب
          </Button>

          <p className="text-center text-[11px] leading-6 text-text-muted">
            با ساخت حساب، قوانین و شرایط استفاده از خدمات الماس اخوان را می‌پذیرید.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AuthCardHeader
        icon={<LockIcon className="h-5 w-5" />}
        title={mode === "login" ? "ورود به حساب کاربری" : "ساخت حساب کاربری"}
        description={
          mode === "login"
            ? "شماره موبایل خود را وارد کنید. کد ورود را برایتان پیامک می‌کنیم."
            : "برای ساخت حساب، شماره موبایل خود را وارد کنید."
        }
      />

      <form onSubmit={handleMobileSubmit} noValidate className="flex flex-col gap-4">
        <AuthField
          id="auth-mobile"
          label="شماره موبایل"
          dir="ltr"
          inputMode="tel"
          autoComplete="tel"
          placeholder="۰۹۱۲۱۲۳۴۵۶۷"
          icon={<PhoneIcon className="h-4 w-4" />}
          value={mobile}
          onChange={(event) => {
            setMobile(event.target.value);
            if (fieldError) setFieldError(null);
          }}
          error={fieldError ?? undefined}
          disabled={isSubmitting}
        />

        {formError && (
          <p role="alert" className="text-[11px] font-bold text-rose-text">
            {formError}
          </p>
        )}

        {adminMobile && (
          <a
            href="/admin/login"
            className="text-center text-[12px] font-bold text-brand-primary hover:text-brand-dark"
          >
            ورود به پنل مدیریت
          </a>
        )}

        <Button
          type="submit"
          size="lg"
          fullWidth
          isLoading={isSubmitting}
          shape="rounded"
          endIcon={<SendIcon className="h-4 w-4" />}
        >
          {mode === "login" ? "ارسال کد ورود" : "ارسال کد تأیید"}
        </Button>

        <p className="text-center text-[11px] leading-6 text-text-muted">
          {mode === "login" ? (
            <>
              حساب کاربری ندارید؟{" "}
              <a
                href={switchHref("register")}
                className="font-bold text-brand-primary hover:text-brand-dark"
              >
                ثبت‌نام
              </a>
            </>
          ) : (
            <>
              قبلاً ثبت‌نام کرده‌اید؟{" "}
              <a
                href={switchHref("login")}
                className="font-bold text-brand-primary hover:text-brand-dark"
              >
                ورود به حساب
              </a>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
