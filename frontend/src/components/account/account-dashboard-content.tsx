"use client";

import Link from "next/link";
import { AccountOrdersList } from "@/components/account/account-orders-list";
import { AccountShell } from "@/components/account/account-shell";
import { ProfileForm } from "@/components/account/profile-form";
import { AccountAddresses } from "@/components/account/account-addresses";
import { BoxIcon, ChevronLeftIcon, ReceiptIcon, TruckIcon, UserIcon } from "@/components/icons";
import { useAccountOrders } from "@/lib/account-orders";
import { useAccountIdentity } from "@/lib/admin-account";
import { toPersianDigits } from "@/lib/format";

/**
 * Customer dashboard: profile summary, order statistics, recent orders,
 * and profile editing. Admin identities have no customer dashboard —
 * the shell redirects /account to اطلاعات حساب کاربری (/account/profile)
 * and no order data is requested for them.
 */
export function AccountDashboardContent() {
  const identity = useAccountIdentity();
  const user = identity.isAdmin ? null : identity.user;
  const { orders, ready } = useAccountOrders(user);

  if (!user) return <AccountShell>{null}</AccountShell>;

  const activeCount = orders.filter(
    (order) => order.status === "processing" || order.status === "shipped",
  ).length;
  const deliveredCount = orders.filter((order) => order.status === "delivered").length;
  const recentOrders = orders.slice(0, 3);

  return (
    <AccountShell>
      <section aria-labelledby="dashboard-overview-title" className="flex flex-col gap-3">
        <h2 id="dashboard-overview-title" className="sr-only">
          نمای کلی حساب
        </h2>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard
            label="کل سفارش‌ها"
            value={ready ? toPersianDigits(orders.length) : "…"}
            icon={<ReceiptIcon className="h-4 w-4" />}
            href="/account/orders"
          />
          <StatCard
            label="در حال آماده‌سازی/ارسال"
            value={ready ? toPersianDigits(activeCount) : "…"}
            icon={<TruckIcon className="h-4 w-4" />}
            href="/account/orders"
          />
          <StatCard
            label="تحویل‌شده"
            value={ready ? toPersianDigits(deliveredCount) : "…"}
            icon={<BoxIcon className="h-4 w-4" />}
            href="/account/orders"
          />
          <StatCard
            label="شماره موبایل"
            value={toPersianDigits(user.mobile)}
            icon={<UserIcon className="h-4 w-4" />}
            isText
            dir="ltr"
          />
        </div>
      </section>

      <ProfileForm />

      <AccountAddresses />

      <section aria-labelledby="dashboard-orders-title" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="dashboard-orders-title" className="text-sm font-bold text-brand-dark">
            آخرین سفارش‌ها
          </h2>
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-primary transition-colors hover:text-brand-dark"
          >
            مشاهده همه
            <ChevronLeftIcon className="h-3.5 w-3.5" />
          </Link>
        </div>

        {!ready ? (
          <OrderListSkeleton />
        ) : (
          <AccountOrdersList orders={recentOrders} />
        )}
      </section>
    </AccountShell>
  );
}

interface StatCardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  href?: string;
  isText?: boolean;
  dir?: "ltr" | "rtl";
}

function StatCard({ label, value, icon, href, isText = false, dir }: StatCardProps) {
  const inner = (
    <>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-light text-brand-dark">
        {icon}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-[10px] text-text-muted">{label}</span>
        <span
          dir={dir}
          className={
            isText
              ? "text-end text-[13px] font-bold tabular-nums text-brand-dark"
              : "text-xl font-bold text-brand-dark sm:text-2xl"
          }
        >
          {value}
        </span>
      </span>
    </>
  );

  const classes =
    "flex min-w-0 items-center gap-3 rounded-[20px] border border-border-subtle bg-white p-3.5 shadow-card transition-colors sm:p-4";

  return href ? (
    <Link href={href} className={`${classes} hover:border-brand-primary/30`}>
      {inner}
    </Link>
  ) : (
    <div className={classes}>{inner}</div>
  );
}

/** Lightweight placeholder while the client-side order store loads. */
export function OrderListSkeleton() {
  return (
    <div className="flex flex-col gap-2 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card">
      {[0, 1, 2].map((index) => (
        <div key={index} className="flex items-center gap-3">
          <span className="h-10 w-10 animate-pulse rounded-xl bg-surface-light" />
          <span className="h-4 flex-1 animate-pulse rounded-full bg-surface-light/80" />
          <span className="h-4 w-16 animate-pulse rounded-full bg-surface-light" />
        </div>
      ))}
    </div>
  );
}
