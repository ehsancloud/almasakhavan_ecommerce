import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeVariant =
  | "green"
  | "dark-green"
  | "primary"
  | "rose"
  | "discount"
  | "surface"
  | "neutral"
  | "outline";

export type BadgeSize = "xs" | "sm" | "md";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  green: "bg-brand-light text-brand-dark",
  "dark-green": "bg-brand-dark text-white",
  primary: "bg-brand-primary text-white",
  rose: "bg-rose-soft text-text-primary",
  discount: "bg-rose-soft text-rose-text",
  surface: "bg-surface-light text-brand-dark border border-brand-light",
  neutral: "bg-disabled-bg text-text-muted",
  outline: "border border-brand-primary/25 bg-white/90 text-brand-dark",
};

const SIZE_CLASSES: Record<BadgeSize, string> = {
  xs: "px-2 py-0.5 text-[11px] gap-1",
  sm: "px-3 py-1 text-xs gap-1.5",
  md: "px-3.5 py-1.5 text-xs sm:text-[13px] gap-1.5",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  icon?: ReactNode;
  iconPosition?: "start" | "end";
}

/**
 * Pill badge for product tags, statuses, and discount percentages.
 */
export function Badge({
  variant = "green",
  size = "sm",
  icon,
  iconPosition = "start",
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full font-bold leading-none whitespace-nowrap",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      {icon && iconPosition === "start" && (
        <span className="inline-flex shrink-0">{icon}</span>
      )}
      <span>{children}</span>
      {icon && iconPosition === "end" && (
        <span className="inline-flex shrink-0">{icon}</span>
      )}
    </span>
  );
}
