"use client";

import Image from "next/image";
import Link from "next/link";
import { AccountShell } from "@/components/account/account-shell";
import { OrderStatusBadge, OrderStatusStepper } from "@/components/orders/order-status-stepper";
import { BoxIcon, ReceiptIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ListRowsSkeleton, Skeleton, SkeletonRegion } from "@/components/ui/skeleton";
import { useAccountOrders } from "@/lib/account-orders";
import { useAuth } from "@/lib/auth";
import { PAYMENT_GATEWAYS } from "@/data/checkout";
import { getShippingMethod } from "@/lib/order";
import { formatPrice, toPersianDigits } from "@/lib/format";
import {
  ORDER_STATUS_HINTS,
  ORDER_STATUS_LABELS,
  formatOrderDateTime,
  normalizeOrderCode,
  orderItemCount,
  type DemoOrder,
} from "@/lib/orders";

export interface AccountOrderDetailContentProps {
  /** Order code from the route params. */
  code: string;
}

/** Single order detail view (/account/orders/[code]) with stepper, items, totals, and address. */
export function AccountOrderDetailContent({ code }: AccountOrderDetailContentProps) {
  const { user } = useAuth();
  const { orders, ready } = useAccountOrders(user);
  // Live codes are numeric ("10004", displayed "#10004"); mock codes are
  // "AK-…". Compare canonically so both route forms resolve.
  const canonical = (value: string) =>
    decodeURIComponent(value).replace(/^#+/, "").toUpperCase();
  const normalized = canonical(code);
  const order =
    orders.find(
      (entry) =>
        canonical(entry.code) === normalized ||
        normalizeOrderCode(entry.code).toUpperCase() ===
          normalizeOrderCode(code).toUpperCase(),
    ) ?? null;

  if (!user) {
    return <AccountShell breadcrumb={normalized}>{null}</AccountShell>;
  }

  if (!ready) {
    return (
      <AccountShell breadcrumb="جزئیات سفارش" breadcrumbHref="/account/orders">
        <SkeletonRegion className="flex flex-col gap-4">
          <Skeleton className="h-28 w-full rounded-[22px]" />
          <Skeleton className="h-52 w-full rounded-[22px]" />
          <ListRowsSkeleton rows={3} variant="cards" />
        </SkeletonRegion>
      </AccountShell>
    );
  }

  if (!order) {
    return (
      <AccountShell breadcrumb="سفارش یافت نشد" breadcrumbHref="/account/orders">
        <div className="flex flex-col items-center gap-4 rounded-[22px] border border-border-subtle bg-white px-6 py-14 text-center shadow-card">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-soft text-rose-text">
            <ReceiptIcon className="h-6 w-6" />
          </span>
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-bold text-brand-dark">این سفارش پیدا نشد.</p>
            <p className="text-[11px] leading-6 text-text-muted">
              ممکن است شماره سفارش اشتباه باشد یا این سفارش به حساب شما تعلق نداشته باشد.
            </p>
          </div>
          <Button href="/account/orders" size="sm">
            بازگشت به سفارش‌ها
          </Button>
        </div>
      </AccountShell>
    );
  }

  const shipping = getShippingMethod(order.shippingMethodId);
  const gateway = PAYMENT_GATEWAYS.find((entry) => entry.id === order.gatewayId);

  return (
    <AccountShell
      subtitle={ORDER_STATUS_HINTS[order.status]}
      breadcrumb={`#${order.code.replace(/^#+/, "")}`}
      breadcrumbHref="/account/orders"
    >
      <div className="flex flex-col gap-4">
        <section className="flex flex-col gap-4 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-light text-brand-primary">
                <BoxIcon className="h-5 w-5" />
              </span>
              <div className="flex flex-col">
                <span className="text-[11px] text-text-muted">شماره سفارش</span>
                <span dir="ltr" className="text-sm font-bold tabular-nums text-brand-dark">
                  #{order.code.replace(/^#+/, "")}
                </span>
              </div>
            </div>
            <OrderStatusBadge order={order} className="text-[11px]" />
          </div>

          <div className="rounded-2xl border border-border-subtle bg-background/50 p-4">
            <OrderStatusStepper order={order} />
          </div>
        </section>

        <OrderItems order={order} />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <PaymentDetailsCard order={order} gatewayTitle={gateway?.title ?? "درگاه بانکی"} />
          <ShippingDetailsCard order={order} shippingLabel={`${shipping.title} (${shipping.eta})`} />
        </div>

        <section className="flex flex-col gap-3 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card">
          <h2 className="text-sm font-bold text-brand-dark">تاریخچه سفارش</h2>
          <ol className="flex flex-col gap-3">
            {order.history.map((event) => (
              <li key={`${event.status}-${event.at}`} className="flex items-start gap-3">
                <span
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-primary"
                  aria-hidden="true"
                />
                <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-text-primary">
                    {ORDER_STATUS_LABELS[event.status]}
                  </span>
                  <span className="text-[11px] text-text-muted">
                    {formatOrderDateTime(event.at)}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-end">
          <Button href="/account/orders" variant="outline" size="sm">
            بازگشت به سفارش‌ها
          </Button>
          <Button href="/track" size="sm">
            پیگیری سفارش
          </Button>
        </div>
      </div>
    </AccountShell>
  );
}

function PaymentDetailsCard({ order, gatewayTitle }: { order: DemoOrder; gatewayTitle: string }) {
  return (
    <section className="flex flex-col gap-3 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card">
      <h2 className="text-sm font-bold text-brand-dark">جزئیات پرداخت</h2>
      <dl className="flex flex-col gap-2.5 text-xs">
        <SummaryRow label="جمع اقلام" value={`${formatPrice(order.subtotal)} تومان`} />
        <SummaryRow
          label="هزینه ارسال"
          value={order.shippingCost === 0 ? "رایگان" : `${formatPrice(order.shippingCost)} تومان`}
        />
        <div className="mt-1 flex items-center justify-between border-t border-dashed border-border-subtle pt-2.5">
          <dt className="font-bold text-brand-dark">مبلغ کل</dt>
          <dd className="font-bold text-brand-primary">{formatPrice(order.total)} تومان</dd>
        </div>
      </dl>

      <dl className="flex flex-col gap-2 border-t border-border-subtle pt-3 text-[11px]">
        <SummaryRow label="تاریخ ثبت" value={formatOrderDateTime(order.createdAt)} muted />
        <SummaryRow label="روش پرداخت" value={gatewayTitle} muted />
        <SummaryRow
          label="تعداد اقلام"
          value={`${toPersianDigits(orderItemCount(order))} قلم`}
          muted
        />
      </dl>
    </section>
  );
}

function ShippingDetailsCard({
  order,
  shippingLabel,
}: {
  order: DemoOrder;
  shippingLabel: string;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card">
      <h2 className="text-sm font-bold text-brand-dark">اطلاعات ارسال</h2>
      <dl className="flex flex-col gap-2.5 text-xs">
        <SummaryRow
          label="گیرنده"
          value={`${order.recipient.firstName} ${order.recipient.lastName}`}
        />
        <SummaryRow label="شماره تماس" value={toPersianDigits(order.mobile)} />
        <SummaryRow
          label="آدرس"
          value={`${order.recipient.province}، ${order.recipient.city} — ${order.recipient.address}`}
          align="start"
        />
        <SummaryRow label="کد پستی" value={toPersianDigits(order.recipient.postalCode)} />
        <SummaryRow label="روش ارسال" value={shippingLabel} />
      </dl>
    </section>
  );
}

function OrderItems({ order }: { order: DemoOrder }) {
  return (
    <section className="flex flex-col gap-3 rounded-[22px] border border-border-subtle bg-white p-4 shadow-card">
      <h2 className="text-sm font-bold text-brand-dark">اقلام سفارش</h2>
      <ul className="flex flex-col divide-y divide-border-subtle">
        {order.items.map((item) => (
          <li
            key={`${item.title}-${item.weightLabel}`}
            className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
          >
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-background">
              <Image
                src={item.image}
                alt={item.title}
                fill
                sizes="56px"
                className="object-contain p-1 mix-blend-multiply"
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Link
                href={item.href}
                className="truncate text-xs font-bold text-text-primary transition-colors hover:text-brand-primary"
              >
                {item.title}
              </Link>
              <span className="text-[11px] text-text-muted">
                {item.weightLabel} × {toPersianDigits(item.quantity)}
              </span>
            </div>
            <span className="shrink-0 text-xs font-bold tabular-nums text-text-primary">
              {formatPrice(item.unitPrice * item.quantity)}{" "}
              <span className="text-[10px] font-normal text-text-muted">تومان</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SummaryRow({
  label,
  value,
  muted = false,
  align = "center",
}: {
  label: string;
  value: string;
  muted?: boolean;
  align?: "center" | "start";
}) {
  return (
    <div
      className={`flex justify-between gap-4 ${
        align === "start" ? "items-start" : "items-center"
      }`}
    >
      <dt className="shrink-0 text-text-muted">{label}</dt>
      <dd
        className={`min-w-0 break-words text-end ${
          muted ? "font-normal text-text-primary" : "font-bold text-text-primary"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
