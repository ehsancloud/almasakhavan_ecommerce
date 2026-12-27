"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { MenuIcon } from "@/components/icons";
import { AdminShellSkeleton } from "@/components/admin/ui/skeletons";
import { ToastProvider } from "@/components/admin/ui/toast";
import { InStoreRouteGuard } from "@/components/in-store/in-store-route-guard";
import { InStoreSidebar } from "@/components/in-store/layout/in-store-sidebar";
import { logoutAdmin, useAdminAuth } from "@/lib/admin/auth";
import { revalidateLiveSession, useUnifiedSessionCheck } from "@/lib/auth";

export interface InStoreShellProps {
  children: ReactNode;
}

/**
 * Headerless layout shell for `/in-store`:
 * - Desktop: sticky right-hand sidebar + spacious main content area (NO top header).
 * - Mobile/Tablet: compact drawer trigger inside the content flow + slide-in drawer.
 * - Reuses `ToastProvider`, `useAdminAuth`, `logoutAdmin`, and `AdminShellSkeleton`.
 */
export function InStoreShell({ children }: InStoreShellProps) {
  const router = useRouter();
  const pathname = usePathname() || "/in-store";
  const { user, ready } = useAdminAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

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
    window.location.replace("/admin/login");
  };

  if (!ready || !user) {
    return <AdminShellSkeleton />;
  }

  return (
    <ToastProvider>
      <div className="flex min-h-dvh w-full overflow-x-clip bg-background">
        {/* Desktop sticky right-hand sidebar */}
        <aside className="hidden w-[268px] shrink-0 lg:sticky lg:top-0 lg:block lg:h-dvh print:hidden">
          <InStoreSidebar role={user.role} onLogout={handleLogout} />
        </aside>

        {/* Main content area (no top header bar!) */}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 overflow-x-clip px-4 py-4 sm:px-6 sm:py-6 lg:px-8 print:max-w-none print:p-0">
            {/* Compact mobile/tablet drawer trigger */}
            <div className="mb-4 flex items-center justify-between rounded-2xl border border-border-subtle bg-surface-card px-3.5 py-2 shadow-card lg:hidden print:hidden">
              <span className="text-xs font-bold text-brand-dark">
                پنل مدیریت حضوری
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-expanded={drawerOpen}
                aria-controls="in-store-drawer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand-primary px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-dark cursor-pointer"
              >
                <MenuIcon className="h-4 w-4" />
                منو
              </button>
            </div>

            <InStoreRouteGuard>{children}</InStoreRouteGuard>
          </main>
        </div>
      </div>

      {/* Mobile / tablet slide-in drawer */}
      <div className="lg:hidden print:hidden">
        <div
          aria-hidden="true"
          onClick={closeDrawer}
          className={`fixed inset-0 z-50 bg-brand-dark/45 backdrop-blur-[2px] transition-opacity duration-250 ${
            drawerOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        />
        <div
          id="in-store-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="منوی پنل مدیریت حضوری"
          aria-hidden={!drawerOpen}
          inert={!drawerOpen}
          className={`fixed inset-y-0 start-0 z-50 w-[84%] max-w-[286px] shadow-card-hover transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            drawerOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <InStoreSidebar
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
