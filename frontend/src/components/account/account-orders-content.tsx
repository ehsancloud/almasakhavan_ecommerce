"use client";

import { AccountOrdersList } from "@/components/account/account-orders-list";
import { AccountShell } from "@/components/account/account-shell";
import { OrderListSkeleton } from "@/components/account/account-dashboard-content";
import { useAccountOrders } from "@/lib/account-orders";
import { useAuth } from "@/lib/auth";
import { toPersianDigits } from "@/lib/format";

/** Full order history page (/account/orders). */
export function AccountOrdersContent() {
  const { user } = useAuth();
  const { orders, ready } = useAccountOrders(user);

  if (!user) return <AccountShell breadcrumb="سفارش‌های من">{null}</AccountShell>;

  return (
    <AccountShell
      subtitle="تاریخچه کامل سفارش‌های شما با جزئیات و امکان مشاهده هر سفارش."
      breadcrumb="سفارش‌های من"
    >
      <section aria-labelledby="orders-page-title" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="orders-page-title" className="text-sm font-bold text-brand-dark">
            همه سفارش‌ها
          </h2>
          {ready && (
            <span className="rounded-full bg-surface-light px-3 py-1 text-[10px] font-bold text-brand-dark">
              {toPersianDigits(orders.length)} سفارش
            </span>
          )}
        </div>
        {!ready ? <OrderListSkeleton /> : <AccountOrdersList orders={orders} />}
      </section>
    </AccountShell>
  );
}
