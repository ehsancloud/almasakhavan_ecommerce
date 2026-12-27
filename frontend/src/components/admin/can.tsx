"use client";

import type { ReactNode } from "react";
import { useCan, useCanAny } from "@/lib/admin/use-permissions";
import type { PermissionKey } from "@/lib/admin/types";

export interface CanProps {
  /** Single permission key (e.g. `"orders.changeStatus"`). */
  permission?: PermissionKey;
  /** Alternative: allow if the role holds at least one of these permissions. */
  anyOf?: readonly PermissionKey[];
  /**
   * - `"hide"` (default): renders `fallback` (or null) when unauthorized.
   * - `"disable"`: renders children visually disabled with `aria-disabled="true"`.
   */
  mode?: "hide" | "disable";
  fallback?: ReactNode;
  disabledTitle?: string;
  children: ReactNode | ((allowed: boolean) => ReactNode);
}

/**
 * Declarative RBAC guard for buttons, actions, table controls, and sections.
 */
export function Can({
  permission,
  anyOf,
  mode = "hide",
  fallback = null,
  disabledTitle = "نقش فعلی شما مجوز انجام این عملیات را ندارد",
  children,
}: CanProps) {
  const singleAllowed = useCan(permission ?? "dashboard.view");
  const anyAllowed = useCanAny(anyOf ?? []);
  const allowed = permission ? singleAllowed : anyOf ? anyAllowed : false;

  if (typeof children === "function") {
    return <>{children(allowed)}</>;
  }

  if (allowed) {
    return <>{children}</>;
  }

  if (mode === "disable") {
    return (
      <span
        aria-disabled="true"
        title={disabledTitle}
        className="inline-flex cursor-not-allowed opacity-50 [&>*]:pointer-events-none"
      >
        {children}
      </span>
    );
  }

  return <>{fallback}</>;
}
