"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  AccountNav,
  AccountSupportCard,
  getAccountSectionLabel,
} from "@/components/account/account-nav";
import {
  ArrowLeftIcon,
  CloseIcon,
  LockIcon,
  MenuIcon,
  ShieldCheckIcon,
  UserIcon,
} from "@/components/icons";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { useCart } from "@/context/cart-context";
import {
  isAdminOnlyAccountPath,
  isCustomerOnlyAccountPath,
  useAccountIdentity,
} from "@/lib/admin-account";
import {
  isPlaceholderProfileName,
  logout,
  useUnifiedSessionCheck,
} from "@/lib/auth";
import { toPersianDigits } from "@/lib/format";

export interface AccountShellProps {
  children: ReactNode;
  subtitle?: string;
  /** Optional breadcrumb label (e.g. order code). */
  breadcrumb?: string;
  breadcrumbHref?: string;
}

/**
 * Protected account layout: session guard, sticky right-hand sidebar (RTL), welcome banner,
 * mobile drawer navigation, and footer. Redirects unauthenticated visitors to /login?next=<path>.
 *
 * Admin identities get the formal «حساب کاربری مدیریت» variant instead:
 * role badge + full name hero, no ادامه خرید, no support card, admin nav,
 * and a route guard — customer-only sections (orders/wallet/favorites/
 * support) are closed to admins and admin-only sections (security/
 * sessions/notifications/access) are closed to customers, each with a
 * formal notice instead of the page content. There is deliberately no
 * customer/admin view switcher: an admin account never shops.
 */
export function AccountShell({
  children,
  subtitle,
  breadcrumb,
  breadcrumbHref,
}: AccountShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const identity = useAccountIdentity();
  const { user, ready, isAdmin } = identity;
  const { totalCount } = useCart();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Admin/POS login may already hold the shared backend session: sync
  // before bouncing to the storefront login (no second OTP).
  const sessionCheckPending = useUnifiedSessionCheck(ready && !user);

  useEffect(() => {
    if (ready && !user && !sessionCheckPending) {
      router.replace(`/login?next=${encodeURIComponent(pathname || "/account")}`);
    }
    // Placeholder-name profile = name step never finished; send them back
    // to /login, which now opens straight on the profile step. Admins fix
    // their name in اطلاعات حساب کاربری instead.
    if (ready && user && !isAdmin && isPlaceholderProfileName(user.fullName)) {
      router.replace(`/login?next=${encodeURIComponent(pathname || "/account")}`);
    }
    // The admin account has no customer dashboard; /account lands on the
    // identity page.
    if (ready && user && isAdmin && pathname === "/account") {
      router.replace("/account/profile");
    }
  }, [ready, user, isAdmin, sessionCheckPending, router, pathname]);

  // Close the mobile drawer whenever the route changes (adjust state during render).
  const [drawerPath, setDrawerPath] = useState(pathname);
  if (drawerPath !== pathname) {
    setDrawerPath(pathname);
    setIsDrawerOpen(false);
  }

  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  // Escape closes the drawer and body scroll is locked while it is open.
  useEffect(() => {
    if (!isDrawerOpen) return;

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
  }, [isDrawerOpen, closeDrawer]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    closeDrawer();
    await logout();
    window.location.replace(isAdmin ? "/admin/login" : "/");
  };

  if (!ready || !user) {
    return (
      <div className="flex min-h-dvh flex-col">
        <Header activePath="/account" cartCount={totalCount} sticky />
        <div className="mx-auto flex w-full max-w-7xl flex-1 items-center justify-center px-4 pt-[120px] pb-20">
          <div className="flex flex-col items-center gap-3 text-center" aria-live="polite">
            <span className="h-7 w-7 animate-spin rounded-full border-2 border-brand-primary/25 border-t-brand-primary" />
            <p className="text-xs text-text-muted">در حال بررسی حساب کاربری…</p>
          </div>
        </div>
      </div>
    );
  }

  const firstName = user.fullName.split(/\s+/)[0] || "کاربر";
  const sectionLabel = getAccountSectionLabel(pathname, isAdmin);
  const accountLabel = isAdmin ? "حساب کاربری مدیریت" : "حساب کاربری";

  const breadcrumbItems = [
    { label: "خانه", href: "/" },
    {
      label: accountLabel,
      href: isAdmin ? "/account/profile" : "/account",
    },
    ...(breadcrumb && breadcrumbHref
      ? [
          {
            label: getAccountSectionLabel(breadcrumbHref, isAdmin),
            href: breadcrumbHref,
          },
          { label: breadcrumb },
        ]
      : [{ label: sectionLabel }]),
  ];

  // Route guard: replace (never mount) content the identity may not see.
  const blockedForAdmin = isAdmin && isCustomerOnlyAccountPath(pathname);
  const blockedForCustomer = !isAdmin && isAdminOnlyAccountPath(pathname);
  const guardedChildren =
    blockedForAdmin || blockedForCustomer ? (
      <section
        aria-labelledby="account-guard-title"
        className="flex flex-col items-center gap-3 rounded-[22px] border border-border-subtle bg-white px-5 py-10 text-center shadow-card"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-light text-brand-dark">
          <LockIcon className="h-5 w-5" />
        </span>
        <h2 id="account-guard-title" className="text-sm font-bold text-brand-dark">
          {blockedForAdmin
            ? "این بخش در حساب کاربری مدیریت در دسترس نیست"
            : "این بخش مخصوص حساب‌های مدیریتی است"}
        </h2>
        <p className="max-w-[52ch] text-[11px] leading-6 text-text-muted sm:text-xs">
          {blockedForAdmin
            ? "بخش‌های خرید و سفارش مخصوص حساب‌های مشتری است. برای مدیریت حساب کاربری خود از منوی حساب کاربری مدیریت استفاده کنید."
            : "دسترسی به این بخش برای حساب کاربری شما امکان‌پذیر نیست. برای مشاهده اطلاعات حساب خود به پیشخوان حساب کاربری بازگردید."}
        </p>
        <Button
          href={blockedForAdmin ? "/account/profile" : "/account"}
          size="sm"
          className="mt-1"
        >
          {blockedForAdmin
            ? "بازگشت به اطلاعات حساب کاربری"
            : "بازگشت به حساب کاربری"}
        </Button>
      </section>
    ) : (
      children
    );

  return (
    <div className="flex min-h-dvh flex-col">
      <Header activePath="/account" cartCount={totalCount} sticky accountHref="/account" />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-[92px] pb-14 sm:px-6 sm:pt-[110px] sm:pb-20 lg:px-10">
        <Breadcrumb items={breadcrumbItems} currentHref={pathname} className="mb-4" />

        {/* RTL grid: sidebar is the first column, i.e. the right-hand side. */}
        <div className="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[286px_minmax(0,1fr)] lg:gap-6">
          <aside className="hidden min-w-0 lg:sticky lg:top-24 lg:flex lg:flex-col lg:gap-4">
            <div className="flex flex-col gap-3 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card">
              <div className="flex items-center gap-3 border-b border-border-subtle pb-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-light text-brand-dark">
                  {isAdmin ? (
                    <ShieldCheckIcon className="h-5 w-5" />
                  ) : (
                    <UserIcon className="h-5 w-5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-brand-dark">{user.fullName}</p>
                  <p dir="ltr" className="text-end text-[11px] tabular-nums text-text-muted">
                    {toPersianDigits(user.mobile)}
                  </p>
                  {isAdmin && identity.roleLabel && (
                    <p className="mt-0.5 text-[11px] font-bold text-brand-primary">
                      {identity.roleLabel}
                    </p>
                  )}
                </div>
              </div>

              <AccountNav onLogout={handleLogout} isLoggingOut={isLoggingOut} />
            </div>

            {!isAdmin && <AccountSupportCard />}
          </aside>

          <div className="flex min-w-0 flex-col gap-5">
            {isAdmin ? (
              <section className="relative overflow-hidden rounded-[24px] bg-gradient-to-l from-[#1D4016] via-[#234D1C] to-[#2a5a22] p-5 text-white shadow-card sm:p-7">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(215,240,186,0.18),transparent_55%)]"
                />
                <div className="relative z-10 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-bold backdrop-blur-sm">
                      <ShieldCheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      حساب کاربری مدیریت
                    </span>
                    {identity.roleLabel && (
                      <span className="inline-flex items-center rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-bold backdrop-blur-sm">
                        {identity.roleLabel}
                      </span>
                    )}
                  </div>
                  <h1 className="text-lg font-bold sm:text-2xl">{user.fullName}</h1>
                  <p className="max-w-[52ch] text-[11px] leading-6 text-white/80 sm:text-xs">
                    {subtitle ??
                      "اطلاعات حساب کاربری، امنیت حساب، نشست‌های فعال و دسترسی‌های شما در این بخش مدیریت می‌شود."}
                  </p>
                </div>
              </section>
            ) : (
              <section className="relative overflow-hidden rounded-[24px] bg-gradient-to-l from-[#1D4016] via-[#234D1C] to-[#2a5a22] p-5 text-white shadow-card sm:p-7">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(215,240,186,0.18),transparent_55%)]"
                />
                <div className="relative z-10 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-bold backdrop-blur-sm">
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-light" aria-hidden="true" />
                      حساب کاربری الماس اخوان
                    </span>
                    <Button
                      href="/products"
                      size="xs"
                      variant="soft"
                      endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
                      className="bg-white/95 text-brand-dark hover:bg-white"
                    >
                      ادامه خرید
                    </Button>
                  </div>
                  <h1 className="text-lg font-bold sm:text-2xl">{firstName} عزیز، خوش آمدید!</h1>
                  <p className="max-w-[52ch] text-[11px] leading-6 text-white/80 sm:text-xs">
                    {subtitle ??
                      "سفارش‌ها، اطلاعات حساب و پیگیری سفارش‌هایتان همه در یک‌جا در دسترس است."}
                  </p>
                </div>
              </section>
            )}

            {/* Mobile: compact section bar + drawer trigger */}
            <div className="flex items-center justify-between gap-3 rounded-[18px] border border-border-subtle bg-white p-2 ps-4 shadow-card lg:hidden">
              <span className="min-w-0 truncate text-xs font-bold text-brand-dark">
                {sectionLabel}
              </span>
              <button
                type="button"
                aria-expanded={isDrawerOpen}
                aria-controls="account-drawer"
                onClick={() => setIsDrawerOpen(true)}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-brand-primary px-4 text-xs font-bold text-white transition-colors hover:bg-brand-dark"
              >
                <MenuIcon className="h-4 w-4" />
                {isAdmin ? "منوی حساب کاربری" : "منوی حساب"}
              </button>
            </div>

            {guardedChildren}
          </div>
        </div>
      </main>

      {/* Mobile navigation drawer (slides in from the RTL start edge) */}
      <div className="lg:hidden">
        <div
          aria-hidden="true"
          onClick={closeDrawer}
          className={`fixed inset-0 z-50 bg-brand-dark/40 backdrop-blur-[2px] transition-opacity duration-250 ${
            isDrawerOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        />
        <div
          id="account-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={isAdmin ? "منوی حساب کاربری مدیریت" : "منوی حساب کاربری"}
          aria-hidden={!isDrawerOpen}
          inert={!isDrawerOpen}
          className={`fixed inset-y-0 start-0 z-50 flex w-[86%] max-w-xs flex-col gap-3 overflow-y-auto bg-white p-4 shadow-[0_16px_38px_rgba(23,70,21,0.24)] transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isDrawerOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold text-brand-dark">{accountLabel}</p>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="بستن منو"
              className="flex h-11 w-11 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-light hover:text-brand-dark"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-3 rounded-[18px] bg-surface-light p-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-light text-brand-dark">
              {isAdmin ? (
                <ShieldCheckIcon className="h-5 w-5" />
              ) : (
                <UserIcon className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-brand-dark">{user.fullName}</p>
              <p dir="ltr" className="text-end text-[11px] tabular-nums text-text-muted">
                {toPersianDigits(user.mobile)}
              </p>
              {isAdmin && identity.roleLabel && (
                <p className="mt-0.5 text-[11px] font-bold text-brand-primary">
                  {identity.roleLabel}
                </p>
              )}
            </div>
          </div>

          <AccountNav
            onLogout={handleLogout}
            isLoggingOut={isLoggingOut}
            onNavigate={closeDrawer}
          />

          {!isAdmin && <AccountSupportCard />}

          {!isAdmin && (
            <Link
              href="/products"
              onClick={closeDrawer}
              className="mt-auto inline-flex min-h-11 items-center justify-center rounded-full border border-brand-primary/20 text-xs font-bold text-brand-dark transition-colors hover:bg-surface-light"
            >
              ادامه خرید
            </Link>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
}
