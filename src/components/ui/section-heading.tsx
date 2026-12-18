import Link, { type LinkProps } from "next/link";
import { ArrowLeftIcon } from "@/components/icons";
import { cn } from "@/lib/cn";

export interface SectionHeadingProps {
  title: string;
  actionLabel?: string;
  actionHref?: LinkProps["href"];
  className?: string;
}

/**
 * Centered section heading with flanking decorative lines and optional action link.
 */
export function SectionHeading({
  title,
  actionLabel,
  actionHref,
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center",
        className,
      )}
    >
      <div className="flex items-center gap-3.5 sm:gap-5">
        <span
          aria-hidden="true"
          className="hidden sm:block h-px w-12 md:w-20 bg-brand-primary/35"
        />
        <h2 className="text-xl sm:text-2xl lg:text-[26px] font-bold text-brand-dark text-center">
          {title}
        </h2>
        <span
          aria-hidden="true"
          className="hidden sm:block h-px w-12 md:w-20 bg-brand-primary/35"
        />
      </div>

      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="hidden lg:inline-flex items-center gap-1.5 absolute end-0 text-sm font-bold text-text-primary transition-colors hover:text-brand-primary"
        >
          <span>{actionLabel}</span>
          <ArrowLeftIcon className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}
