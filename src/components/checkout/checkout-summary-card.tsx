import Image from "next/image";
import { ReceiptIcon, ShieldCheckIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { CartItem } from "@/context/cart-context";
import { cn } from "@/lib/cn";
import { formatPrice, toPersianDigits } from "@/lib/format";

export interface CheckoutSummaryCardProps {
  items: CartItem[];
  subtotal: number;
  /** Null until the customer selects a shipping method. */
  shippingCost: number | null;
  discount?: number;
  isPaying: boolean;
  className?: string;
}

/** Read-only order recap + the submit button for `#checkout-form`. */
export function CheckoutSummaryCard({
  items,
  subtotal,
  shippingCost,
  discount = 0,
  isPaying,
  className,
}: CheckoutSummaryCardProps) {
  const total =
    items.length === 0
      ? 0
      : Math.max(0, subtotal - discount + (shippingCost ?? 0));

  return (
    <aside
      className={cn(
        "flex flex-col gap-5 rounded-[24px] border border-brand-primary/10 bg-[#EEF4E5] p-5 sm:p-6",
        className,
      )}
    >
      <div className="flex items-center justify-center gap-2 border-b border-brand-primary/12 pb-3.5">
        <ReceiptIcon className="h-5 w-5 text-brand-primary" />
        <h2 className="text-base sm:text-lg font-bold text-brand-dark">خلاصه سفارش</h2>
      </div>

      <ul className="flex max-h-64 flex-col gap-3 overflow-y-auto pe-1">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white">
              <Image
                src={item.image}
                alt={item.title}
                fill
                sizes="56px"
                className="object-contain p-1 mix-blend-multiply"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-text-primary">{item.title}</p>
              <p className="mt-0.5 text-[11px] text-text-muted">
                {item.weightLabel} × {toPersianDigits(item.quantity)}
              </p>
            </div>
            <span className="shrink-0 text-xs font-bold text-brand-dark tabular-nums">
              {formatPrice(item.unitPrice * item.quantity)}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-3 border-t border-brand-primary/12 pt-4 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-text-muted">جمع کل محصولات</span>
          <span className="font-bold text-text-primary tabular-nums">{formatPrice(subtotal)} تومان</span>
        </div>
        {discount > 0 && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-text-muted">تخفیف کد تخفیف</span>
            <span className="font-bold text-brand-primary tabular-nums">
              {formatPrice(discount)} تومان
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="text-text-muted">هزینه ارسال</span>
          <span className="font-bold text-brand-primary tabular-nums">
            {shippingCost === null
              ? "پس از انتخاب روش ارسال"
              : shippingCost === 0
                ? "رایگان"
                : `${formatPrice(shippingCost)} تومان`}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 border-t border-brand-primary/12 pt-3.5">
          <span className="font-bold text-brand-dark">مبلغ قابل پرداخت</span>
          <span className="text-base font-bold text-brand-primary tabular-nums">{formatPrice(total)} تومان</span>
        </div>
      </div>

      <Button type="submit" form="checkout-form" variant="primary" size="lg" fullWidth isLoading={isPaying}>
        {isPaying ? "در حال انتقال به درگاه…" : "پرداخت و ثبت سفارش"}
      </Button>

      <p className="flex items-center justify-center gap-1.5 text-[11px] text-text-muted">
        <ShieldCheckIcon className="h-4 w-4 text-brand-primary" />
        پرداخت شما از طریق درگاه امن بانکی انجام می‌شود.
      </p>
    </aside>
  );
}
