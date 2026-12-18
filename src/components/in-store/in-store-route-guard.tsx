"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { AdminShellSkeleton } from "@/components/admin/ui/skeletons";
import { AdminForbiddenState } from "@/components/admin/ui/states";
import { useAdminAuth } from "@/lib/admin/auth";
import { canAccessInStorePath } from "@/lib/in-store/permissions";

/**
 * Reuses the site admin auth session and enforces `/in-store` role authorization.
 * Unauthenticated → `/admin/login?next=<pathname>`
 * Unauthorized role → shared `AdminForbiddenState` (403)
 */
export function InStoreRouteGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || "/in-store";
  const { user, ready } = useAdminAuth();

  useEffect(() => {
    if (ready && !user) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [ready, user, router, pathname]);

  if (!ready || !user) {
    return <AdminShellSkeleton />;
  }

  if (!canAccessInStorePath(user.role, pathname)) {
    return (
      <div className="mx-auto flex min-h-[70dvh] max-w-3xl items-center py-8">
        <AdminForbiddenState pathname={pathname} />
      </div>
    );
  }

  return <>{children}</>;
}
