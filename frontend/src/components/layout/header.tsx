"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BoxIcon,
  CartIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  CloseIcon,
  FileTextIcon,
  HomeIcon,
  InfoIcon,
  MenuIcon,
  PhoneIcon,
  SearchIcon,
  TruckIcon,
  UserIcon,
} from "@/components/icons";
import { SearchBox } from "@/components/search/search-box";
import { PRODUCT_CATEGORIES, type CategoryItem } from "@/data/home";
import { LOGO_MARK_SRC, LOGO_SRC, USE_NEW_BRAND_ASSETS } from "@/config/brand";
import { cn } from "@/lib/cn";
import { toPersianDigits } from "@/lib/format";
import {
  adminPanelHrefForUser,
  revalidateLiveSession,
  useAuth,
} from "@/lib/auth";
import { useAdminAuth } from "@/lib/admin/auth";

export interface NavItem {
  label: string;
  href: string;
}

export const DEFAULT_NAV_ITEMS: NavItem[] = [
  { label: "خانه", href: "/" },
  { label: "محصولات", href: "/products" },
  { label: "درباره ما", href: "/about" },
  { label: "تماس با ما", href: "/contact" },
  { label: "وبلاگ", href: "/blog" },
];

export interface HeaderProps {
  navItems?: NavItem[];
  activePath?: string;
  cartCount?: number;
  cartHref?: string;
  /** When set, an account link is rendered instead of the login/sign-up CTA. */
  accountHref?: string;
  trackingHref?: string;
  loginHref?: string;
  sticky?: boolean;
  onCartClick?: () => void;
  onSearchSubmit?: (query: string) => void;
  className?: string;
}

type ActivePanel = "none" | "search" | "menu" | "categories";

/**
 * Responsive sticky floating header whose desktop pills merge smoothly into one unified dock on scroll.
 */
export function Header({
  navItems = DEFAULT_NAV_ITEMS,
  activePath = "/",
  cartCount = 0,
  cartHref = "/cart",
  accountHref,
  trackingHref = "/track",
  loginHref = "/login",
  sticky = true,
  onCartClick,
  onSearchSubmit,
  className,
}: HeaderProps) {
  const { user } = useAuth();
  const { user: adminUser } = useAdminAuth();
  // Separate admin session OR an admin identity on the storefront (customer
  // OTP) session — the latter previously never saw the پنل مدیریت link.
  const adminPanelHref = adminUser
    ? adminUser.role === "pos_manager"
      ? "/in-store"
      : "/admin"
    : adminPanelHrefForUser(user);
  const pathname = usePathname();
  // Signed-in customers get the account link on every page (cart, checkout,
  // blog, …), not only where a caller remembered to pass accountHref.
  const effectiveAccountHref =
    accountHref ?? (user || adminUser ? "/account" : undefined);

  // Keep the cached session honest across navigation and tab refocus.
  useEffect(() => {
    void revalidateLiveSession();
  }, [pathname]);
  useEffect(() => {
    const onFocus = () => void revalidateLiveSession();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void revalidateLiveSession();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const [activePanel, setActivePanel] = useState<ActivePanel>("none");
  // Categories are hardcoded (برنج، زعفران، چای، هل) — no backend fetch.
  const categories: CategoryItem[] = PRODUCT_CATEGORIES;
  const [isScrolled, setIsScrolled] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  const isSearchOpen = activePanel === "search";
  const isMenuOpen = activePanel === "menu";
  const isCategoriesOpen = activePanel === "categories";

  useEffect(() => {
    if (!sticky) return;

    const updateScrollState = () => {
      const y = window.scrollY;
      setIsScrolled((prev) => {
        if (!prev && y > 36) return true;
        if (prev && y < 14) return false;
        return prev;
      });
    };

    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, [sticky]);

  useEffect(() => {
    if (activePanel === "none") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActivePanel("none");
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setActivePanel("none");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [activePanel]);

  const togglePanel = (panel: Exclude<ActivePanel, "none">) => {
    setActivePanel((prev) => (prev === panel ? "none" : panel));
  };

  const closePanels = () => setActivePanel("none");

  const iconButtonClasses = (isActive: boolean, size: "sm" | "md") =>
    cn(
      "flex shrink-0 items-center justify-center rounded-full transition-all duration-300",
      size === "sm" ? "h-9 w-9" : "h-10 w-10",
      isActive
        ? "bg-surface-light text-brand-dark"
        : "text-text-primary hover:bg-surface-light hover:text-brand-dark",
    );

  // Category mini-cards shared by the desktop dropdown and the mobile
  // menu (round 6: cards, not chips/rows). They use the photo-side crop
  // (`thumbImage`) of Rubik's designed category banners — the full
  // banner's baked title/slogan/button would be unreadable at this size,
  // and the category name is shown as real text below the photo.
  const categoryCard = (category: CategoryItem, tabIndex: number) => (
    <Link
      key={category.id}
      href={category.href}
      tabIndex={tabIndex}
      onClick={closePanels}
      aria-label={`دسته‌بندی ${category.title}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-brand-primary/10 bg-surface-light/60 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-primary/30 hover:bg-surface-light hover:shadow-[0_10px_24px_-10px_rgba(23,70,21,0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
    >
      <span className="relative block aspect-[8/5] w-full overflow-hidden bg-surface-light">
        <Image
          src={category.thumbImage}
          alt=""
          aria-hidden="true"
          width={660}
          height={412}
          sizes="(max-width: 640px) 42vw, 180px"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </span>
      <span className="flex items-center justify-between gap-1 px-3 py-2 text-[13px] font-extrabold text-brand-dark">
        {category.title}
        <ChevronLeftIcon className="h-3.5 w-3.5 shrink-0 text-brand-primary transition-transform duration-200 group-hover:-translate-x-0.5" />
      </span>
    </Link>
  );

  const categoriesDropdown = (
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={isCategoriesOpen}
                  aria-haspopup="true"
                  onClick={() => togglePanel("categories")}
                  className={cn(
                    "flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2 py-2 text-[13px] transition-colors xl:px-4 xl:text-sm",
                    isCategoriesOpen
                      ? "bg-surface-light font-bold text-brand-dark"
                      : "font-normal text-text-primary hover:bg-surface-light hover:text-brand-dark",
                  )}
                >
                  دسته‌بندی‌ها
                  <ChevronDownIcon
                    className={cn(
                      "h-3.5 w-3.5 transition-transform duration-200",
                      isCategoriesOpen && "rotate-180",
                    )}
                  />
                </button>

                <div
                  aria-hidden={!isCategoriesOpen}
                  className={cn(
                    "absolute end-0 top-full z-50 mt-3 w-[380px] max-w-[calc(100vw-2rem)] origin-top overflow-hidden rounded-[22px] border border-brand-primary/12 bg-white/98 p-2.5 shadow-[0_20px_48px_-10px_rgba(23,70,21,0.22)] backdrop-blur-md transition-all duration-200",
                    isCategoriesOpen
                      ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                      : "pointer-events-none -translate-y-1 scale-[0.98] opacity-0",
                  )}
                >
                  <div
                    role="menu"
                    aria-label="دسته‌بندی محصولات"
                    className="grid grid-cols-2 gap-2"
                  >
                    {categories.map((category) =>
                      categoryCard(category, isCategoriesOpen ? 0 : -1),
                    )}
                  </div>

                  <Link
                    href="/products"
                    tabIndex={isCategoriesOpen ? 0 : -1}
                    onClick={closePanels}
                    className="mt-2 flex items-center justify-center rounded-2xl bg-brand-primary px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-brand-dark"
                  >
                    مشاهده همه محصولات
                  </Link>
                </div>
              </div>
  );

  const navIconFor = (href: string) => {
    const cls = "h-5 w-5 shrink-0";
    if (href === "/") return <HomeIcon className={cls} />;
    if (href === "/products") return <BoxIcon className={cls} />;
    if (href === "/about") return <InfoIcon className={cls} />;
    if (href === "/contact") return <PhoneIcon className={cls} />;
    if (href === "/blog") return <FileTextIcon className={cls} />;
    return <BoxIcon className={cls} />;
  };

  const mobileMenuRow = (
    href: string,
    label: string,
    icon: ReactNode,
    isActive = false,
  ) => (
    <Link
      key={href + label}
      href={href}
      tabIndex={isMenuOpen ? 0 : -1}
      onClick={closePanels}
      className={cn(
        "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition-colors",
        isActive
          ? "bg-brand-primary font-bold text-white"
          : "font-bold text-text-primary hover:bg-surface-light hover:text-brand-dark",
      )}
    >
      {icon}
      <span className="flex-1">{label}</span>
      <ChevronLeftIcon
        className={cn("h-4 w-4", isActive ? "text-white/80" : "text-text-muted")}
      />
    </Link>
  );

  return (
    <header
      ref={headerRef}
      className={cn(
        sticky
          ? cn(
              "fixed inset-x-0 top-0 z-50 pointer-events-none transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
              isScrolled ? "pt-2.5 sm:pt-3.5" : "pt-5 sm:pt-7",
            )
          : "relative z-30 w-full",
        className,
      )}
    >
      <div
        className={cn(
          "relative mx-auto w-full max-w-7xl",
          sticky && "px-4 sm:px-6 lg:px-4 xl:px-10",
        )}
      >
        {/* Desktop Header: Splits at top, merges smoothly into a unified dock on scroll */}
        <div
          className={cn(
            "mx-auto hidden w-full items-center justify-between rounded-full border transition-[max-width,padding,background-color,border-color,box-shadow,gap] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex",
            isScrolled
              ? "pointer-events-auto max-w-[1180px] gap-2 border-brand-primary/10 bg-white/90 px-3 py-1.5 shadow-[0_14px_40px_-8px_rgba(23,70,21,0.16)] backdrop-blur-xl"
              : "pointer-events-none max-w-7xl gap-3 xl:gap-5 border-transparent bg-white/0 px-0 py-0 shadow-none",
          )}
        >
          {/* Right (RTL Start): Logotype */}
          <Link
            href="/"
            className={cn(
              "pointer-events-auto flex shrink-0 items-center justify-center gap-2.5 rounded-full transition-[height,padding,background-color,box-shadow,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
              isScrolled
                ? "h-[46px] bg-transparent px-3 shadow-none hover:opacity-80 xl:px-4"
                : "h-[62px] bg-white/95 px-4 xl:px-7 shadow-[0_8px_28px_rgba(23,70,21,0.08)] backdrop-blur-md hover:bg-white",
            )}
          >
            {!USE_NEW_BRAND_ASSETS && (
              <Image
                src={LOGO_MARK_SRC}
                alt=""
                aria-hidden="true"
                width={40}
                height={40}
                className={cn(
                  "w-auto shrink-0 object-contain transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  isScrolled ? "h-7" : "h-9",
                )}
                preload
              />
            )}
            <Image
              src={LOGO_SRC}
              alt="الماس اخوان"
              width={136}
              height={93}
              className={cn(
                "w-auto object-contain transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                isScrolled ? "h-11" : "h-14",
              )}
              preload
            />
          </Link>

          {/* Left/Center (RTL End): Navigation + Actions */}
          <div
            className={cn(
              "pointer-events-auto flex min-w-0 flex-1 items-center justify-between gap-2 rounded-full xl:gap-4 transition-[height,max-width,padding,background-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
              isScrolled
                ? "h-[46px] max-w-full bg-transparent ps-2 pe-0 shadow-none"
                : "h-[62px] max-w-full bg-white/95 ps-2 pe-2 xl:ps-4 xl:pe-3 shadow-[0_8px_28px_rgba(23,70,21,0.08)] backdrop-blur-md",
            )}
          >
            {/* DESKTOP_NAV_PLACEHOLDER */}
            <nav aria-label="منوی اصلی" className="flex min-w-0 items-center gap-0.5 xl:gap-2">
              {navItems.map((item) => {
                const isActive = activePath === item.href;
                return (
                  <span key={item.href} className="contents">
                    {/* Categories dropdown sits immediately before Products */}
                    {item.href === "/products" && categoriesDropdown}
                  <Link
                    href={item.href}
                    className={cn(
                      "whitespace-nowrap rounded-full px-2 py-2 text-[13px] transition-colors xl:px-4 xl:text-sm",
                      isActive
                        ? "bg-brand-primary font-bold text-white"
                        : "font-normal text-text-primary hover:bg-surface-light hover:text-brand-dark",
                    )}
                  >
                    {item.label}
                  </Link>
                  </span>
                );
              })}
              {/* Fallback when a custom nav has no Products item */}
              {!navItems.some((item) => item.href === "/products") &&
                categoriesDropdown}

            </nav>
            {/* HEADER_ACTIONS_PLACEHOLDER */}
            <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
              <Link
                href={trackingHref}
                aria-label="پیگیری سفارش"
                title="پیگیری سفارش"
                className={cn(
                  iconButtonClasses(activePath === trackingHref, "md"),
                  "hidden border border-border-subtle xl:flex",
                )}
              >
                <TruckIcon className="h-[19px] w-[19px]" />
              </Link>

              <button
                type="button"
                aria-label="جستجو"
                aria-expanded={isSearchOpen}
                onClick={() => togglePanel("search")}
                className={cn(
                  iconButtonClasses(isSearchOpen, "md"),
                  "cursor-pointer border border-border-subtle",
                )}
              >
                <SearchIcon className="h-[19px] w-[19px]" />
              </button>

              {onCartClick ? (
                <button
                  type="button"
                  aria-label="سبد خرید"
                  data-cart-target=""
                  onClick={onCartClick}
                  className={cn(
                    "relative flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-white text-brand-dark transition-all duration-300 hover:bg-surface-light",
                    isScrolled ? "h-9 w-9" : "h-10 w-10",
                  )}
                >
                  <CartIcon className="h-[19px] w-[19px]" />
                  <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1 text-[11px] font-bold text-white shadow-xs tabular-nums">
                    {toPersianDigits(cartCount)}
                  </span>
                </button>
              ) : (
                <Link
                  href={cartHref}
                  aria-label="سبد خرید"
                  data-cart-target=""
                  className={cn(
                    "relative flex shrink-0 items-center justify-center rounded-full border border-border-subtle bg-white text-brand-dark transition-all duration-300 hover:bg-surface-light",
                    isScrolled ? "h-9 w-9" : "h-10 w-10",
                  )}
                >
                  <CartIcon className="h-[19px] w-[19px]" />
                  <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1 text-[11px] font-bold text-white shadow-xs tabular-nums">
                    {toPersianDigits(cartCount)}
                  </span>
                </Link>
              )}

              {adminPanelHref && (
                <Link
                  href={adminPanelHref}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border border-brand-primary/30 bg-surface-light px-2.5 text-[13px] font-bold text-brand-dark xl:px-4 xl:text-sm transition-all duration-300 hover:bg-brand-light",
                    isScrolled ? "h-9" : "h-10",
                  )}
                >
                  پنل مدیریت
                </Link>
              )}

              {effectiveAccountHref ? (
                <Link
                  href={effectiveAccountHref}
                  aria-label="حساب کاربری"
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full bg-brand-primary px-2.5 text-[13px] font-bold text-white transition-all duration-300 hover:bg-brand-dark xl:px-4 xl:text-sm",
                    isScrolled ? "h-9" : "h-10",
                  )}
                >
                  <UserIcon className="h-[18px] w-[18px]" />
                  <span className="whitespace-nowrap">حساب من</span>
                </Link>
              ) : (
                <Link
                  href={loginHref}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full bg-brand-primary px-2.5 text-[13px] font-bold text-white transition-all duration-300 hover:bg-brand-dark xl:gap-2 xl:px-5 xl:text-sm",
                    isScrolled ? "h-9" : "h-10",
                  )}
                >
                  <UserIcon className="h-[18px] w-[18px]" />
                  <span className="whitespace-nowrap">ورود / ثبت‌نام</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Mobile header: menu pill (start), centered logotype,
            search + cart (end). When the menu opens the pill becomes
            بستن ×, the search icon hides, and a search field appears
            at the top of the menu panel instead. */}
        <div
          className={cn(
            "pointer-events-auto relative flex items-center justify-between gap-2 rounded-full border px-3 transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-4 lg:hidden",
            isScrolled
              ? "border-brand-primary/10 bg-white/92 py-1.5 shadow-[0_14px_34px_-8px_rgba(23,70,21,0.16)] backdrop-blur-xl"
              : "border-transparent bg-white/95 py-2 shadow-[0_8px_24px_rgba(23,70,21,0.08)] backdrop-blur-md",
          )}
        >
          <button
            type="button"
            aria-expanded={isMenuOpen}
            aria-label={isMenuOpen ? "بستن منو" : "باز کردن منو"}
            onClick={() => togglePanel("menu")}
            className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-brand-primary px-4 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
          >
            {isMenuOpen ? "بستن" : "منو"}
            {isMenuOpen ? (
              <CloseIcon className="h-4 w-4" />
            ) : (
              <MenuIcon className="h-4 w-4" />
            )}
          </button>

          <Link
            href="/"
            aria-label="الماس اخوان — خانه"
            className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center"
          >
            <Image
              src={LOGO_SRC}
              alt="الماس اخوان"
              width={118}
              height={81}
              className="h-11 w-auto object-contain"
              preload
            />
          </Link>

          <div className="flex items-center gap-1 sm:gap-1.5">
            {!isMenuOpen && (
              <button
                type="button"
                aria-label="جستجو"
                aria-expanded={isSearchOpen}
                onClick={() => togglePanel("search")}
                className={cn(iconButtonClasses(isSearchOpen, "sm"), "cursor-pointer")}
              >
                <SearchIcon className="h-[19px] w-[19px]" />
              </button>
            )}

            {onCartClick ? (
              <button
                type="button"
                aria-label="سبد خرید"
                data-cart-target=""
                onClick={onCartClick}
                className="relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-light text-brand-dark transition-colors hover:bg-brand-light"
              >
                <CartIcon className="h-[18px] w-[18px]" />
                <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1 text-[11px] font-bold text-white shadow-xs tabular-nums">
                  {toPersianDigits(cartCount)}
                </span>
              </button>
            ) : (
              <Link
                href={cartHref}
                aria-label="سبد خرید"
                data-cart-target=""
                className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-light text-brand-dark transition-colors hover:bg-brand-light"
              >
                <CartIcon className="h-[18px] w-[18px]" />
                <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-primary px-1 text-[11px] font-bold text-white shadow-xs tabular-nums">
                  {toPersianDigits(cartCount)}
                </span>
              </Link>
            )}
          </div>
        </div>

        {/* SEARCH_AND_MENU_PLACEHOLDER */}
        {/* Floating Search Overlay */}
        <div
          aria-hidden={!isSearchOpen}
          className={cn(
            "absolute inset-x-0 top-full z-40 mt-2.5 flex origin-top justify-end transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]",
            sticky && "px-4 sm:px-6 lg:px-10",
            isSearchOpen
              ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
              : "pointer-events-none -translate-y-2 scale-[0.98] opacity-0",
          )}
        >
          <div className="w-full lg:max-w-[560px]">
            <SearchBox
              variant="header"
              autoFocus={isSearchOpen}
              onSubmit={onSearchSubmit}
              onNavigate={closePanels}
              onClose={closePanels}
              showCloseButton
              placeholder="جستجوی برنج، زعفران، چای…"
            />
          </div>
        </div>

        {/* Floating Mobile Navigation Overlay */}
        <div
          aria-hidden={!isMenuOpen}
          className={cn(
            "absolute inset-x-0 top-full z-40 mt-2.5 origin-top transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden",
            sticky && "px-4 sm:px-6",
            isMenuOpen
              ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
              : "pointer-events-none -translate-y-2 scale-[0.98] opacity-0",
          )}
        >
          <div className="flex max-h-[calc(100vh-110px)] flex-col gap-3 overflow-y-auto rounded-[24px] border border-brand-primary/12 bg-[#F7F8F2]/98 p-3 shadow-[0_16px_38px_rgba(23,70,21,0.14)] backdrop-blur-md">
            <SearchBox
              variant="inline"
              placeholder="جستجو در محصولات؛ مثلاً برنج طارم"
              onSubmit={onSearchSubmit}
              onNavigate={closePanels}
            />
            <nav
              aria-label="منوی موبایل"
              className="flex flex-col gap-1 rounded-[20px] border border-border-subtle bg-white p-2"
            >
              {navItems.map((item) =>
                mobileMenuRow(
                  item.href,
                  item.label,
                  navIconFor(item.href),
                  activePath === item.href,
                ),
              )}
            </nav>

            <section className="rounded-[20px] border border-border-subtle bg-white p-3.5">
              <h2 className="mb-2.5 text-[13px] font-bold text-brand-dark">
                دسته‌بندی محصولات
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {categories.map((category) =>
                  categoryCard(category, isMenuOpen ? 0 : -1),
                )}
              </div>
              <Link
                href="/products"
                tabIndex={isMenuOpen ? 0 : -1}
                onClick={closePanels}
                className="mt-2 flex items-center justify-center gap-1 rounded-2xl border border-border-subtle bg-white px-2 py-2.5 text-xs font-bold text-text-primary transition-colors hover:bg-surface-light hover:text-brand-dark"
              >
                همه دسته‌ها
                <ChevronLeftIcon className="h-3.5 w-3.5" />
              </Link>
            </section>

            <section className="rounded-[20px] border border-border-subtle bg-white p-2">
              <h2 className="px-3 pb-1 pt-2 text-[13px] font-bold text-brand-dark">
                خدمات مشتریان
              </h2>
              {mobileMenuRow(
                trackingHref,
                "پیگیری سفارش",
                <TruckIcon className="h-5 w-5 shrink-0" />,
                activePath === trackingHref,
              )}
              {adminPanelHref &&
                mobileMenuRow(
                  adminPanelHref,
                  "پنل مدیریت",
                  <UserIcon className="h-5 w-5 shrink-0" />,
                )}
              {effectiveAccountHref
                ? mobileMenuRow(
                    effectiveAccountHref,
                    "حساب کاربری",
                    <UserIcon className="h-5 w-5 shrink-0" />,
                    activePath === effectiveAccountHref,
                  )
                : mobileMenuRow(
                    loginHref,
                    "ورود / ثبت‌نام",
                    <UserIcon className="h-5 w-5 shrink-0" />,
                    activePath === loginHref,
                  )}
            </section>

            <Link
              href="/products"
              tabIndex={isMenuOpen ? 0 : -1}
              onClick={closePanels}
              className="flex items-center gap-3 overflow-hidden rounded-[20px] bg-brand-dark p-3.5 text-white transition-colors hover:bg-[#10320e]"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[11px] font-bold text-brand-light">
                  محصول پرفروش
                </span>
                <span className="truncate text-base font-bold">
                  برنج طارم هاشمی
                </span>
                <span className="flex items-center gap-1 text-xs font-bold text-white/85">
                  مشاهده جزئیات
                  <ChevronLeftIcon className="h-3.5 w-3.5" />
                </span>
              </span>
              <span className="relative h-20 w-24 shrink-0 overflow-hidden rounded-2xl bg-surface-light">
                <Image
                  src="/دسته بندی (1).png"
                  alt="برنج طارم هاشمی"
                  fill
                  sizes="96px"
                  className="object-contain p-1.5 mix-blend-multiply"
                />
              </span>
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
