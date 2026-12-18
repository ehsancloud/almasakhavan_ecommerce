"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AdminFormPageSkeleton } from "@/components/admin/ui/skeletons";
import { useAdminAuth } from "@/lib/admin/auth";
import { getAllowedSettingsItems } from "@/lib/admin/permissions";

/**
 * Redirects `/admin/settings` to the first sub-section allowed for the active role.
 * - super_admin → `/admin/settings/general`
 * - writer      → `/admin/settings/home`
 */
export function AdminSettingsIndexRedirect() {
  const router = useRouter();
  const { user, ready } = useAdminAuth();

  useEffect(() => {
    if (!ready || !user) return;
    const allowed = getAllowedSettingsItems(user.role);
    if (allowed.length > 0) {
      router.replace(allowed[0].href);
    }
  }, [ready, user, router]);

  return <AdminFormPageSkeleton />;
}
