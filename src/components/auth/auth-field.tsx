"use client";

import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface AuthFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "className"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
  /** Force the LTR / numeric styling used by the mobile and OTP inputs. */
  dir?: "ltr" | "rtl";
  className?: string;
}

/**
 * Labeled text input with inline validation message — the auth pages' single field primitive.
 */
export const AuthField = forwardRef<HTMLInputElement, AuthFieldProps>(function AuthField(
  { id, label, error, hint, icon, dir, className, ...inputProps },
  ref,
) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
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
        {icon && <span className="shrink-0 text-text-muted">{icon}</span>}
        <input
          ref={ref}
          id={id}
          dir={dir}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "w-full bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none",
            dir === "ltr" && "text-start tabular-nums tracking-[0.18em]",
          )}
          {...inputProps}
        />
      </div>

      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[11px] font-bold text-rose-text">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[11px] text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
