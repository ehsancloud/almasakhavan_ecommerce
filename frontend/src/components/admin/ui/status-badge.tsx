import { Badge, type BadgeSize } from "@/components/ui/badge";
import { resolveStatus, type AdminStatusKey } from "@/lib/admin/status";
import { cn } from "@/lib/cn";

export interface StatusBadgeProps {
  /** Canonical status key (e.g. `"published"`) or Persian status label (e.g. `"منتشر شده"`). */
  status: AdminStatusKey | string;
  /** Optional label override while keeping the status color mapping. */
  label?: string;
  size?: BadgeSize;
  showDot?: boolean;
  className?: string;
}

/**
 * Admin status pill powered by the central `STATUS_MAP` and the storefront `Badge` component.
 */
export function StatusBadge({
  status,
  label,
  size = "sm",
  showDot = true,
  className,
}: StatusBadgeProps) {
  const resolved = resolveStatus(status);

  return (
    <Badge
      variant={resolved.style.badgeVariant}
      size={size}
      className={cn(resolved.style.badgeClassName, className)}
      icon={
        showDot ? (
          <span
            aria-hidden="true"
            className={cn("h-1.5 w-1.5 rounded-full", resolved.style.dotClassName)}
          />
        ) : undefined
      }
    >
      {label ?? resolved.label}
    </Badge>
  );
}
