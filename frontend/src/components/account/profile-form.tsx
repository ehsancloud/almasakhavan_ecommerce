"use client";

import { useState, type FormEvent } from "react";
import { AuthField } from "@/components/auth/auth-field";
import { MailIcon, PhoneIcon, SaveIcon, UserIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { updateProfile, useAuth, validateEmail, validateFullName } from "@/lib/auth";
import { toPersianDigits } from "@/lib/format";

export interface ProfileFormProps {
  className?: string;
}

/** Editable account details (name + optional email); the mobile number is read-only. */
export function ProfileForm({ className }: ProfileFormProps) {
  const { user } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [formError, setFormError] = useState<string | null>(null);

  if (!user) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "saving") return;

    const nextNameError = validateFullName(fullName);
    const nextEmailError = validateEmail(email);
    setNameError(nextNameError);
    setEmailError(nextEmailError);
    setFormError(null);
    if (nextNameError || nextEmailError) return;

    setStatus("saving");
    try {
      await updateProfile(user.id, { fullName, email });
      setStatus("saved");
      window.setTimeout(() => setStatus("idle"), 3200);
    } catch (error) {
      setStatus("error");
      setFormError(
        error instanceof Error ? error.message : "ذخیره اطلاعات با خطا مواجه شد.",
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className={className}>
      <div className="flex flex-col gap-4 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-brand-dark">اطلاعات شخصی</h2>
          <span className="rounded-full bg-surface-light px-2.5 py-1 text-[10px] font-bold text-brand-dark">
            حساب فعال
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AuthField
            id="profile-fullname"
            label="نام و نام خانوادگی"
            icon={<UserIcon className="h-4 w-4" />}
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value);
              if (nameError) setNameError(null);
              if (status === "saved") setStatus("idle");
            }}
            error={nameError ?? undefined}
            autoComplete="name"
            disabled={status === "saving"}
            className="sm:col-span-2"
          />

          <AuthField
            id="profile-mobile"
            label="شماره موبایل"
            dir="ltr"
            value={toPersianDigits(user.mobile)}
            readOnly
            disabled
            icon={<PhoneIcon className="h-4 w-4" />}
            hint="شماره موبایل شناسه ورود شماست و قابل تغییر نیست."
            className="sm:col-span-2"
          />

          <AuthField
            id="profile-email"
            label="ایمیل (اختیاری)"
            dir="ltr"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            icon={<MailIcon className="h-4 w-4" />}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (emailError) setEmailError(null);
              if (status === "saved") setStatus("idle");
            }}
            error={emailError ?? undefined}
            disabled={status === "saving"}
            className="sm:col-span-2"
          />
        </div>

        {formError && (
          <p role="alert" className="text-[11px] font-bold text-rose-text">
            {formError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-3.5">
          <p
            aria-live="polite"
            className="text-[11px] font-bold text-brand-primary"
          >
            {status === "saved" ? "تغییرات با موفقیت ذخیره شد." : ""}
          </p>

          <Button
            type="submit"
            size="sm"
            isLoading={status === "saving"}
            startIcon={<SaveIcon className="h-4 w-4" />}
          >
            ذخیره تغییرات
          </Button>
        </div>
      </div>
    </form>
  );
}
