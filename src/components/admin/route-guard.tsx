"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AdminShellSkeleton } from "@/components/admin/ui/skeletons";
import { AdminForbiddenState } from "@/components/admin/ui/states";
import { useAdminAuth } from "@/lib/admin/auth";
import { useUnifiedSessionCheck } from "@/lib/auth";
import { canAccessPath } from "@/lib/admin/permissions";

export interface AdminRouteGuardProps {
  children: ReactNode;
}

/**
 * Enforces mock admin authentication and RBAC route authorization:
 * - Unauthenticated → redirect to `/admin/login?next=<pathname>`
 * - Authenticated without route permission → render 403 Forbidden screen
 */
export function AdminRouteGuard({ children }: AdminRouteGuardProps) {
  const router = useRouter();
  const pathname = usePathname() || "/admin";
  const { user, ready } = useAdminAuth();
  // Storefront login may already hold the shared backend session: sync
  // before bouncing to the admin login (no second OTP).
  const sessionCheckPending = useUnifiedSessionCheck(ready && !user);

  useEffect(() => {
    if (ready && !user && !sessionCheckPending) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [ready, user, sessionCheckPending, router, pathname]);

  if (!ready || !user) {
    return <AdminShellSkeleton />;
  }

  if (!canAccessPath(user.role, pathname)) {
    return (
      <div className="py-4 sm:py-8">
        <AdminForbiddenState pathname={pathname} />
      </div>
    );
  }

  return <>{children}</>;
}
