import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";

const BOX =
  "rounded-2xl border bg-background/60 transition-colors focus-within:bg-white focus-within:border-brand-primary";

function boxTone(error?: string) {
  return error ? "border-rose-text/60" : "border-border-subtle";
}

interface FieldShellProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}

function FieldShell({ id, label, required, error, hint, className, children }: FieldShellProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-bold text-text-primary">
        {label}
        {required && <span className="ms-0.5 text-rose-text">*</span>}
      </label>
      {children}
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

type BaseProps = Omit<FieldShellProps, "children"> & { icon?: ReactNode };

export function TextField({
  id, label, required, error, hint, className, icon,
  ...inputProps
}: BaseProps & Omit<InputHTMLAttributes<HTMLInputElement>, "id">) {
  return (
    <FieldShell {...{ id, label, required, error, hint, className }}>
      <div className={cn("flex h-11 items-center gap-2 px-3.5", BOX, boxTone(error))}>
        {icon && <span className="shrink-0 text-text-muted">{icon}</span>}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="w-full bg-transparent text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          {...inputProps}
        />
      </div>
    </FieldShell>
  );
}

export function SelectField({
  id, label, required, error, hint, className, children,
  ...selectProps
}: Omit<FieldShellProps, "children"> &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & { children: ReactNode }) {
  return (
    <FieldShell {...{ id, label, required, error, hint, className }}>
      <div className={cn("flex h-11 items-center px-3", BOX, boxTone(error))}>
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="w-full cursor-pointer bg-transparent text-xs sm:text-sm text-text-primary focus:outline-none"
          {...selectProps}
        >
          {children}
        </select>
      </div>
    </FieldShell>
  );
}

export function TextAreaField({
  id, label, required, error, hint, className,
  ...textareaProps
}: Omit<FieldShellProps, "children"> & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id">) {
  return (
    <FieldShell {...{ id, label, required, error, hint, className }}>
      <div className={cn("p-3", BOX, boxTone(error))}>
        <textarea
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="w-full resize-none bg-transparent text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          {...textareaProps}
        />
      </div>
    </FieldShell>
  );
}
