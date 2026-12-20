import Image from "next/image";
import { OrderStatusBadge, OrderStatusStepper } from "@/components/orders/order-status-stepper";
import { BoxIcon, ClockIcon, TruckIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { getShippingMethod } from "@/lib/order";
import { formatPrice, toPersianDigits } from "@/lib/format";
import {
  ORDER_STATUS_HINTS,
  formatOrderDateTime,
  orderItemCount,
  type DemoOrder,
} from "@/lib/orders";

interface TrackResultProps {
  order: DemoOrder;
  onReset: () => void;
}

/** Successful tracking lookup: status stepper + safe order details (no recipient PII). */
export function TrackResult({ order, onReset }: TrackResultProps) {
  const shipping = getShippingMethod(order.shippingMethodId);
  const lastEvent = order.history[order.history.length - 1];

  return (
    <div className="flex flex-col gap-5" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand-dark">
          <BoxIcon className="h-6 w-6" />
        </span>
        <h1 className="text-lg font-bold text-brand-dark sm:text-xl">وضعیت سفارش شما</h1>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span
            dir="ltr"
            className="rounded-full bg-surface-light px-3 py-1 text-xs font-bold tabular-nums text-brand-dark"
          >
            {`#${order.code.replace(/^#+/, "")}`}
          </span>
          <OrderStatusBadge order={order} />
        </div>
        <p className="text-[11px] leading-6 text-text-muted">{ORDER_STATUS_HINTS[order.status]}</p>
      </div>

      <div className="rounded-2xl border border-border-subtle bg-background/50 p-4">
        <OrderStatusStepper order={order} />
      </div>

      <dl className="flex flex-col divide-y divide-border-subtle rounded-2xl border border-border-subtle text-xs">
        <Row label="تاریخ ثبت" value={formatOrderDateTime(order.createdAt)} />
        <Row label="تعداد اقلام" value={`${toPersianDigits(orderItemCount(order))} قلم`} />
        <Row label="روش ارسال" value={`${shipping.title} (${shipping.eta})`} />
        <Row label="مبلغ کل" value={`${formatPrice(order.total)} تومان`} />
      </dl>

      <ul className="flex flex-col gap-2.5">
        {order.items.map((item) => (
          <li
            key={`${item.title}-${item.weightLabel}`}
            className="flex items-center gap-3 rounded-2xl bg-background/70 p-2.5"
          >
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white">
              <Image
                src={item.image}
                alt={item.title}
                fill
                sizes="48px"
                className="object-contain p-1 mix-blend-multiply"
              />
            </div>
            <span className="min-w-0 flex-1 truncate text-xs font-bold text-text-primary">
              {item.title}
            </span>
            <span className="text-[11px] text-text-muted">
              {item.weightLabel} × {toPersianDigits(item.quantity)}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-2 rounded-2xl bg-surface-light px-3 py-2.5 text-[11px] text-brand-dark">
        <TruckIcon className="h-4 w-4 shrink-0 text-brand-primary" />
        برای مشاهده جزئیات کامل و تاریخچه سفارش وارد حساب کاربری شوید.
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Button href="/login" size="md" fullWidth>
          ورود به حساب
        </Button>
        <Button type="button" variant="outline" size="md" fullWidth onClick={onReset}>
          پیگیری سفارش دیگر
        </Button>
      </div>

      {lastEvent && (
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-text-muted">
          <ClockIcon className="h-3.5 w-3.5" />
          آخرین به‌روزرسانی: {formatOrderDateTime(lastEvent.at)}
        </p>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <dt className="shrink-0 text-text-muted">{label}</dt>
      <dd className="text-end font-bold text-text-primary">{value}</dd>
    </div>
  );
}
