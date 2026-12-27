import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { AuthBrandPanel } from "@/components/auth/auth-brand-panel";
import { cn } from "@/lib/cn";
import { LOGO_SRC } from "@/config/brand";

export interface AuthShellProps {
  children: ReactNode;
  className?: string;
}

/**
 * Two-panel auth layout: brand artwork + white form card, matching the reference designs.
 * RTL-safe (the artwork sits on the right in Persian) and collapses to a single column.
 */
export function AuthShell({ children, className }: AuthShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#fbfcf7]">
      <header className="mx-auto flex w-full max-w-[1180px] items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
        <Link href="/" className="inline-flex items-center gap-2" aria-label="الماس اخوان — صفحه اصلی">
          <Image
            src={LOGO_SRC}
            alt="الماس اخوان"
            width={132}
            height={34}
            className="h-7 w-auto object-contain"
            preload
          />
        </Link>

        <Link
          href="/"
          className="text-xs font-bold text-text-muted transition-colors hover:text-brand-primary"
        >
          بازگشت به فروشگاه
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[1180px] flex-1 items-stretch px-4 pb-8 sm:px-6 lg:px-8">
        <div
          className={cn(
            "grid w-full items-stretch gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)] lg:gap-6",
            className,
          )}
        >
          <AuthBrandPanel className="order-1 lg:order-2" />

          <section className="order-2 flex items-center justify-center rounded-[26px] border border-border-subtle bg-white p-5 shadow-card sm:rounded-[30px] sm:p-8 lg:order-1 lg:p-10">
            <div className="flex w-full max-w-[380px] flex-col gap-6">
              {children}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export interface AuthCardHeaderProps {
  icon?: ReactNode;
  title: string;
  description?: string;
}

/** Icon chip + title + description used at the top of every auth step. */
export function AuthCardHeader({ icon, title, description }: AuthCardHeaderProps) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      {icon && (
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-surface-light text-brand-primary">
          {icon}
        </span>
      )}
      <h1 className="text-xl font-bold text-brand-dark sm:text-[22px]">{title}</h1>
      {description && (
        <p className="text-xs leading-6 text-text-muted sm:text-[13px]">{description}</p>
      )}
    </div>
  );
}
