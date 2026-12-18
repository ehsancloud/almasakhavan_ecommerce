import type { ReactNode } from "react";
import { Breadcrumb, type BreadcrumbItem } from "@/components/ui/breadcrumb";
import { cn } from "@/lib/cn";

export interface AdminPageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbItems?: BreadcrumbItem[];
  /** Primary action placed on the left (RTL end). */
  action?: ReactNode;
  /** Optional secondary action beside the primary button. */
  secondaryAction?: ReactNode;
  /** Optional compact badge displayed next to the title. */
  badge?: ReactNode;
  className?: string;
}

/**
 * Shared header for every admin page: breadcrumb (internal pages), title + subtitle (right),
 * and primary/secondary actions (left).
 */
export function AdminPageHeader({
  title,
  subtitle,
  breadcrumbItems,
  action,
  secondaryAction,
  badge,
  className,
}: AdminPageHeaderProps) {
  return (
    <header className={cn("flex flex-col gap-3", className)}>
      {breadcrumbItems && breadcrumbItems.length > 0 && (
        <Breadcrumb
          items={breadcrumbItems}
          variant="plain"
          includeJsonLd={false}
          className="text-[11px] sm:text-xs"
        />
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold leading-tight text-brand-dark sm:text-2xl">
              {title}
            </h1>
            {badge}
          </div>
          {subtitle && (
            <p className="mt-1 max-w-[68ch] text-xs leading-6 text-text-muted sm:text-[13px]">
              {subtitle}
            </p>
          )}
        </div>

        {(action || secondaryAction) && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
            {secondaryAction}
            {action}
          </div>
        )}
      </div>
    </header>
  );
}
