"use client";

import { useAdminAuth } from "@/lib/admin/auth";
import { canAccessPath, canPerform, getDashboardMode } from "@/lib/admin/permissions";
import type { AdminDashboardMode, AdminRole, PermissionKey } from "@/lib/admin/types";

/**
 * Returns true if the signed-in admin holds the requested `<resource>.<action>` permission.
 */
export function useCan(permission: PermissionKey): boolean {
  const { user, ready } = useAdminAuth();
  if (!ready || !user) return false;
  return canPerform(user.role, permission);
}

/**
 * Returns true if the signed-in admin holds at least one of the listed permissions.
 */
export function useCanAny(permissions: readonly PermissionKey[]): boolean {
  const { user, ready } = useAdminAuth();
  if (!ready || !user) return false;
  return permissions.some((permission) => canPerform(user.role, permission));
}

/**
 * Returns true if the signed-in admin may open the specified `/admin/*` pathname.
 */
export function useCanAccessPath(pathname: string): boolean {
  const { user, ready } = useAdminAuth();
  if (!ready || !user) return false;
  return canAccessPath(user.role, pathname);
}

/**
 * Returns the active role of the signed-in admin user.
 */
export function useAdminRole(): AdminRole | null {
  const { user, ready } = useAdminAuth();
  if (!ready || !user) return null;
  return user.role;
}

/**
 * Returns the dashboard display mode (`full` / `content` / `support`) for the current admin.
 */
export function useDashboardMode(): AdminDashboardMode {
  const { user } = useAdminAuth();
  return getDashboardMode(user?.role);
}
