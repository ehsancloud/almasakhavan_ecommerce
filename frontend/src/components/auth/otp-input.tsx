"use client";

import { useEffect, useRef } from "react";
import { toEnglishDigits, toPersianDigits } from "@/lib/format";
import { cn } from "@/lib/cn";

export interface OtpInputProps {
  id: string;
  /** ASCII digits only, max `length` characters. */
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  onComplete?: (value: string) => void;
  describedBy?: string;
}

/**
 * Six-digit OTP field. Keeps a single input (best for paste + mobile keyboards) and
 * renders the entered digits as Persian numerals with generous letter spacing.
 */
export function OtpInput({
  id,
  value,
  onChange,
  length = 6,
  disabled = false,
  invalid = false,
  autoFocus = false,
  onComplete,
  describedBy,
}: OtpInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (value.length === length && !completedRef.current) {
      completedRef.current = true;
      onComplete?.(value);
    }
    if (value.length < length) completedRef.current = false;
  }, [value, length, onComplete]);

  const handleChange = (raw: string) => {
    const digits = toEnglishDigits(raw).replace(/\D/g, "").slice(0, length);
    onChange(digits);
  };

  return (
    <div
      className={cn(
        "relative flex h-14 items-center justify-center rounded-2xl border bg-background/60 px-4 transition-colors focus-within:bg-white",
        invalid
          ? "border-rose-text/70 focus-within:border-rose-text"
          : "border-brand-primary/70 focus-within:border-brand-primary",
        disabled && "opacity-60",
      )}
      onClick={() => inputRef.current?.focus()}
    >
      {/* Visual digits (Persian numerals) */}
      <div
        aria-hidden="true"
        dir="ltr"
        className="flex items-center gap-2 sm:gap-3"
      >
        {Array.from({ length }).map((_, index) => {
          const char = value[index];
          const isCursor = !disabled && index === value.length && value.length < length;
          return (
            <span key={index} className="flex flex-col items-center gap-1">
              <span
                className={cn(
                  "min-w-4 text-center text-xl font-bold tabular-nums sm:text-2xl",
                  char ? "text-brand-dark" : "text-text-muted/40",
                )}
              >
                {char ? toPersianDigits(char) : "•"}
              </span>
              <span
                className={cn(
                  "h-0.5 w-4 rounded-full transition-colors",
                  isCursor ? "bg-brand-primary" : "bg-transparent",
                )}
              />
            </span>
          );
        })}
      </div>

      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={length}
        value={value}
        disabled={disabled}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        onChange={(event) => handleChange(event.target.value)}
        className="absolute inset-0 h-full w-full cursor-text bg-transparent text-transparent caret-transparent focus:outline-none"
      />
    </div>
  );
}
