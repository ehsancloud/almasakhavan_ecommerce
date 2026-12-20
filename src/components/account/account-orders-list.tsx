"use client";

import Image from "next/image";
import Link from "next/link";
import { paymentProvider } from "@/lib/payment/provider";
import { ChevronLeftIcon, ReceiptIcon } from "@/components/icons";
import { OrderStatusBadge } from "@/components/orders/order-status-stepper";
import { Button } from "@/components/ui/button";
import { formatPrice, toPersianDigits } from "@/lib/format";
import { formatOrderDate, orderItemCount, type DemoOrder } from "@/lib/orders";
import { cn } from "@/lib/cn";

export interface AccountOrdersListProps {
  orders: DemoOrder[];
  emptyMessage?: string;
  className?: string;
}

/** Order history list: desktop table + mobile cards, each linking to the detail page. */
export function AccountOrdersList({
  orders,
  emptyMessage = "هنوز سفارشی ثبت نکرده‌اید.",
  className,
}: AccountOrdersListProps) {
  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-[22px] border border-border-subtle bg-white px-6 py-12 text-center shadow-card">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-light text-brand-primary">
          <ReceiptIcon className="h-6 w-6" />
        </span>
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-bold text-brand-dark">{emptyMessage}</p>
          <p className="text-[11px] leading-6 text-text-muted">
            محصولات تازه‌برداشت الماس اخوان را ببینید و اولین سفارش خود را ثبت کنید.
          </p>
        </div>
        <Button href="/products" size="sm">
          مشاهده محصولات
        </Button>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-[22px] border border-border-subtle bg-white shadow-card md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-start text-xs">
          <thead>
            <tr className="border-b border-border-subtle bg-background/60 text-[11px] text-text-muted">
              <th scope="col" className="px-4 py-3 text-start font-bold">
                شماره سفارش
              </th>
              <th scope="col" className="px-4 py-3 text-start font-bold">
                تاریخ
              </th>
              <th scope="col" className="px-4 py-3 text-start font-bold">
                مبلغ
              </th>
              <th scope="col" className="px-4 py-3 text-start font-bold">
                وضعیت
              </th>
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">جزئیات</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {orders.map((order) => (
              <tr key={order.code} className="transition-colors hover:bg-background/70">
                <td className="px-4 py-3.5">
                  <Link
                    href={`/account/orders/${encodeURIComponent(order.code.replace(/^#+/, ""))}`}
                    dir="ltr"
                    className="font-bold tabular-nums text-brand-dark hover:text-brand-primary"
                  >
                    #{order.code.replace(/^#+/, "")}
                  </Link>
                  <p className="mt-0.5 text-[10px] text-text-muted">
                    {toPersianDigits(orderItemCount(order))} قلم کالا
                  </p>
                </td>
                <td className="px-4 py-3.5 text-text-muted">{formatOrderDate(order.createdAt)}</td>
                <td className="px-4 py-3.5 font-bold tabular-nums text-text-primary">
                  {formatPrice(order.total)}{" "}
                  <span className="text-[10px] font-normal text-text-muted">تومان</span>
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <OrderStatusBadge order={order} />
                    {order.status === "awaiting-payment" && (
                      <button
                        type="button"
                        onClick={async () => {
                          const { redirectUrl } = await paymentProvider.createPayment({
                            orderCode: order.code,
                            amount: order.total,
                            description: `ادامه‌ی پرداخت سفارش ${order.code}`,
                            mobile: order.mobile,
                          });
                          window.location.assign(redirectUrl);
                        }}
                        className="rounded-full bg-brand-primary px-2.5 py-1 text-[10px] font-bold text-white hover:bg-brand-dark cursor-pointer"
                      >
                        ادامه‌ی پرداخت
                      </button>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3.5 text-end">
                  <Link
                    href={`/account/orders/${encodeURIComponent(order.code.replace(/^#+/, ""))}`}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-primary hover:text-brand-dark"
                  >
                    مشاهده
                    <ChevronLeftIcon className="h-3 w-3" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>

      <ul className="flex flex-col gap-2.5 md:hidden">
        {orders.map((order) => (
          <li key={order.code}>
            <OrderMobileCard order={order} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function OrderMobileCard({ order }: { order: DemoOrder }) {
  return (
    <Link
      href={`/account/orders/${encodeURIComponent(order.code.replace(/^#+/, ""))}`}
      className="flex flex-col gap-3 rounded-[20px] border border-border-subtle bg-white p-3.5 shadow-card transition-colors hover:border-brand-primary/30"
    >
      <div className="flex items-center justify-between gap-3">
        <span dir="ltr" className="text-xs font-bold tabular-nums text-brand-dark">
          #{order.code.replace(/^#+/, "")}
        </span>
        <OrderStatusBadge order={order} />
      </div>

      <div className="flex items-center gap-2">
        {order.items.slice(0, 3).map((item) => (
          <span
            key={`${item.title}-${item.weightLabel}`}
            className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-background"
          >
            <Image
              src={item.image}
              alt={item.title}
              fill
              sizes="40px"
              className="object-contain p-0.5 mix-blend-multiply"
            />
          </span>
        ))}
        <span className="text-[11px] text-text-muted">
          {toPersianDigits(orderItemCount(order))} قلم
        </span>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-2.5 text-[11px]">
        <span className="text-text-muted">{formatOrderDate(order.createdAt)}</span>
        <span className="flex items-center gap-1 font-bold text-text-primary">
          {formatPrice(order.total)}
          <span className="text-[10px] font-normal text-text-muted">تومان</span>
          <ChevronLeftIcon className="h-3 w-3 text-brand-primary" />
        </span>
      </div>
    </Link>
  );
}
