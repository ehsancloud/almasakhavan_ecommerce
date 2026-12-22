"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AdminSidebar } from "@/components/admin/layout/admin-sidebar";
import { AdminTopbar } from "@/components/admin/layout/admin-topbar";
import { AdminRouteGuard } from "@/components/admin/route-guard";
import { AdminShellSkeleton } from "@/components/admin/ui/skeletons";
import { ToastProvider } from "@/components/admin/ui/toast";
import { logoutAdmin, useAdminAuth } from "@/lib/admin/auth";
import { revalidateLiveSession, useUnifiedSessionCheck } from "@/lib/auth";

export interface AdminShellProps {
  children: ReactNode;
}

/**
 * Full protected admin layout shell:
 * - Unauthenticated users redirect to `/admin/login?next=...` with no sidebar flash.
 * - Authenticated users see the right-hand sidebar (drawer on mobile/tablet), top header,
 *   and `AdminRouteGuard`-protected main workspace (renders 403 when route is unauthorized).
 */
export function AdminShell({ children }: AdminShellProps) {
  const router = useRouter();
  const pathname = usePathname() || "/admin";
  const { user, ready } = useAdminAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Close drawer automatically on route transitions (adjust state during render).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setDrawerOpen(false);
  }

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const sessionCheckPending = useUnifiedSessionCheck(ready && !user);

  // Keep the shared session truth fresh while in the panel (role changes,
  // backend logout/expiry clear both sides); throttled inside.
  useEffect(() => {
    void revalidateLiveSession();
  }, [pathname]);

  useEffect(() => {
    if (ready && !user && !sessionCheckPending) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [ready, user, sessionCheckPending, router, pathname]);

  useEffect(() => {
    if (!drawerOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDrawer();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [drawerOpen, closeDrawer]);

  const handleLogout = async () => {
    closeDrawer();
    await logoutAdmin();
    // Hard navigation so the login form cannot be restored from router
    // cache with the previous OTP step/digits, and the guard effect
    // cannot race this redirect.
    window.location.replace("/admin/login");
  };

  if (!ready || !user) {
    return <AdminShellSkeleton />;
  }

  return (
    <ToastProvider>
      <div className="flex min-h-dvh w-full overflow-x-clip bg-background">
        {/* Desktop sticky right-hand sidebar (first flex item in RTL) */}
        <aside className="hidden w-[272px] shrink-0 lg:sticky lg:top-0 lg:block lg:h-dvh print:hidden">
          <AdminSidebar role={user.role} onLogout={handleLogout} />
        </aside>

        {/* Main workspace column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <AdminTopbar user={user} onOpenMenu={() => setDrawerOpen(true)} />

          <main className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 overflow-x-clip px-4 py-5 sm:px-6 sm:py-6 lg:px-8 print:max-w-none print:p-0">
            <AdminRouteGuard>{children}</AdminRouteGuard>
          </main>
        </div>
      </div>

      {/* Mobile / tablet slide-in drawer from RTL start (right) edge */}
      <div className="lg:hidden print:hidden">
        <div
          aria-hidden="true"
          onClick={closeDrawer}
          className={`fixed inset-0 z-50 bg-brand-dark/45 backdrop-blur-[2px] transition-opacity duration-250 ${
            drawerOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        />
        <div
          id="admin-sidebar-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="منوی پنل مدیریت"
          aria-hidden={!drawerOpen}
          inert={!drawerOpen}
          className={`fixed inset-y-0 start-0 z-50 w-[84%] max-w-[290px] shadow-card-hover transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            drawerOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <AdminSidebar
            role={user.role}
            onLogout={handleLogout}
            onNavigate={closeDrawer}
            showCloseButton
            onClose={closeDrawer}
          />
        </div>
      </div>
    </ToastProvider>
  );
}
