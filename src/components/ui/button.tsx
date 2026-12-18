import Link, { type LinkProps } from "next/link";
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from "react";
import { SpinnerIcon } from "@/components/icons";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "dark"
  | "outline"
  | "soft"
  | "surface"
  | "ghost"
  | "glass";

export type ButtonSize =
  | "xs"
  | "sm"
  | "md"
  | "lg"
  | "icon"
  | "icon-sm"
  | "icon-pill";

export type ButtonShape = "pill" | "rounded";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-primary text-white hover:bg-brand-dark focus-visible:ring-brand-primary/35",
  dark:
    "bg-brand-dark text-white hover:bg-[#10320e] focus-visible:ring-brand-dark/35",
  outline:
    "border-[1.5px] border-brand-primary bg-surface-card text-brand-dark hover:bg-surface-light focus-visible:ring-brand-primary/30",
  soft:
    "bg-brand-light text-brand-dark hover:bg-[#c7e6a3] focus-visible:ring-brand-primary/30",
  surface:
    "bg-surface-light text-brand-dark hover:bg-brand-light/70 focus-visible:ring-brand-primary/30",
  ghost:
    "bg-transparent text-text-primary hover:bg-surface-light hover:text-brand-dark focus-visible:ring-brand-primary/25",
  glass:
    "border border-white/25 bg-black/25 text-white backdrop-blur-sm hover:bg-black/40 focus-visible:ring-white/40",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "h-8 px-3.5 text-xs gap-1.5",
  sm: "h-9 px-4 text-xs sm:text-sm gap-1.5",
  md: "h-11 px-6 text-sm gap-2",
  lg: "h-12 px-8 text-base gap-2.5",
  icon: "h-10 w-10 p-0",
  "icon-sm": "h-8 w-8 p-0",
  "icon-pill": "h-10 min-w-[54px] px-4 p-0",
};

const SHAPE_CLASSES: Record<ButtonShape, string> = {
  pill: "rounded-full",
  rounded: "rounded-2xl",
};

const BASE_CLASSES =
  "inline-flex items-center justify-center font-bold leading-none select-none transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-4 active:scale-[0.98] disabled:pointer-events-none disabled:bg-disabled-bg disabled:text-disabled-text disabled:border-transparent disabled:shadow-none";

interface ButtonCommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  fullWidth?: boolean;
  isLoading?: boolean;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  className?: string;
  children?: ReactNode;
}

type ButtonAsButtonProps = ButtonCommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof ButtonCommonProps> & {
    href?: undefined;
  };

type ButtonAsLinkProps = ButtonCommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof ButtonCommonProps | "href"> & {
    href: LinkProps["href"];
    disabled?: boolean;
    prefetch?: LinkProps["prefetch"];
  };

export type ButtonProps = ButtonAsButtonProps | ButtonAsLinkProps;

function getButtonClasses({
  variant = "primary",
  size = "md",
  shape = "pill",
  fullWidth = false,
  isLoading = false,
  className,
}: Pick<
  ButtonCommonProps,
  "variant" | "size" | "shape" | "fullWidth" | "isLoading" | "className"
>) {
  return cn(
    BASE_CLASSES,
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    SHAPE_CLASSES[shape],
    fullWidth && "w-full",
    isLoading && "pointer-events-none opacity-80",
    className,
  );
}

function renderButtonContent(
  isLoading: boolean,
  startIcon: ReactNode,
  endIcon: ReactNode,
  children: ReactNode,
) {
  return (
    <>
      {isLoading ? (
        <SpinnerIcon className="h-4 w-4 animate-spin shrink-0" />
      ) : (
        startIcon && <span className="inline-flex shrink-0">{startIcon}</span>
      )}
      {children}
      {!isLoading && endIcon && (
        <span className="inline-flex shrink-0">{endIcon}</span>
      )}
    </>
  );
}

function LinkButton({
  href,
  disabled,
  prefetch,
  variant,
  size,
  shape,
  fullWidth,
  isLoading = false,
  startIcon,
  endIcon,
  className,
  children,
  ...anchorProps
}: ButtonAsLinkProps) {
  const classes = getButtonClasses({
    variant,
    size,
    shape,
    fullWidth,
    isLoading,
    className,
  });

  if (disabled) {
    return (
      <span
        aria-disabled="true"
        className={cn(
          classes,
          "pointer-events-none bg-disabled-bg text-disabled-text border-transparent shadow-none",
        )}
      >
        {renderButtonContent(isLoading, startIcon, endIcon, children)}
      </span>
    );
  }

  return (
    <Link href={href} prefetch={prefetch} className={classes} {...anchorProps}>
      {renderButtonContent(isLoading, startIcon, endIcon, children)}
    </Link>
  );
}

function NativeButton({
  type = "button",
  disabled,
  variant,
  size,
  shape,
  fullWidth,
  isLoading = false,
  startIcon,
  endIcon,
  className,
  children,
  ...buttonProps
}: Omit<ButtonAsButtonProps, "href">) {
  const classes = getButtonClasses({
    variant,
    size,
    shape,
    fullWidth,
    isLoading,
    className,
  });

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={classes}
      {...buttonProps}
    >
      {renderButtonContent(isLoading, startIcon, endIcon, children)}
    </button>
  );
}

/**
 * Reusable Button supporting brand variants, icon/pill sizes, loading state, and Next.js Link navigation.
 */
export function Button(props: ButtonProps) {
  if ("href" in props && props.href !== undefined) {
    return <LinkButton {...props} />;
  }

  const { href: _unusedHref, ...buttonProps } = props;
  void _unusedHref;

  return <NativeButton {...buttonProps} />;
}
