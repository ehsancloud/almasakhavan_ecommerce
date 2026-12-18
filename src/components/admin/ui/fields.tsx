"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { CheckIcon, EyeIcon, EyeOffIcon } from "@/components/icons";
import {
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/checkout/checkout-fields";
import { cn } from "@/lib/cn";

export { SelectField, TextAreaField, TextField };

export interface AdminCardProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

/**
 * Standard elevated white card container matching the storefront tokens.
 */
export function AdminCard({
  title,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
}: AdminCardProps) {
  return (
    <section
      className={cn(
        "rounded-[24px] border border-border-subtle bg-surface-card shadow-card",
        className,
      )}
    >
      {(title || subtitle || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle px-5 py-4 sm:px-6">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-bold text-brand-dark sm:text-[15px]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs leading-5 text-text-muted">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={cn("p-5 sm:p-6", bodyClassName)}>{children}</div>
    </section>
  );
}

export interface PasswordFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type"> {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  icon?: ReactNode;
  className?: string;
}

/**
 * Password input matching `TextField` tokens with an accessible show/hide toggle.
 */
export function PasswordField({
  id,
  label,
  required,
  error,
  hint,
  icon,
  className,
  ...inputProps
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-bold text-text-primary">
        {label}
        {required && <span className="ms-0.5 text-rose-text">*</span>}
      </label>

      <div
        className={cn(
          "flex h-11 items-center gap-2 rounded-2xl border bg-background/60 px-3.5 transition-colors focus-within:border-brand-primary focus-within:bg-white",
          error ? "border-rose-text/60" : "border-border-subtle",
        )}
      >
        {icon && <span className="shrink-0 text-text-muted">{icon}</span>}
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="w-full bg-transparent text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          {...inputProps}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"}
          aria-pressed={visible}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-light hover:text-brand-dark cursor-pointer"
        >
          {visible ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
        </button>
      </div>

      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[11px] font-bold text-rose-text">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export interface CheckboxFieldProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Custom RTL-friendly checkbox aligned with the brand palette.
 */
export function CheckboxField({
  id,
  label,
  checked,
  onChange,
  disabled = false,
  className,
}: CheckboxFieldProps) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "inline-flex items-center gap-2.5 text-xs font-bold text-text-primary select-none",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        className,
      )}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-brand-primary/25",
          checked
            ? "border-brand-primary bg-brand-primary text-white"
            : "border-brand-primary/30 bg-white text-transparent",
        )}
      >
        <CheckIcon className="h-3 w-3" />
      </span>
      <span>{label}</span>
    </label>
  );
}

export interface ToggleFieldProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Accessible toggle switch for active/published form controls.
 */
export function ToggleField({
  id,
  label,
  description,
  checked,
  onChange,
  disabled = false,
  className,
}: ToggleFieldProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-background/50 px-3.5 py-3",
        className,
      )}
    >
      <label
        htmlFor={id}
        className={cn(
          "min-w-0 flex-1",
          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        )}
      >
        <span className="block text-xs font-bold text-text-primary">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[11px] leading-5 text-text-muted">
            {description}
          </span>
        )}
      </label>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-primary/25 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer",
          checked ? "bg-brand-primary" : "bg-disabled-bg",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200",
            checked ? "-translate-x-5" : "translate-x-0",
          )}
        />
      </button>
    </div>
  );
}
