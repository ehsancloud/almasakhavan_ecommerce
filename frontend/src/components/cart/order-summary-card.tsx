import { ArrowLeftIcon, CartIcon, ReceiptIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatPrice, toPersianDigits } from "@/lib/format";

export interface OrderSummaryCardProps {
  subtotal: number;
  itemCount: number;
  /** Shipping cost for the default method; null = calculated at checkout. */
  shippingCost?: number | null;
  /** Coupon discount (Toman) already validated by the server. */
  discount?: number;
  shippingLabel?: string;
  checkoutHref?: string;
  className?: string;
}

/**
 * Order summary card displaying subtotal, shipping, and primary checkout actions.
 */
export function OrderSummaryCard({
  subtotal,
  itemCount,
  shippingCost = null,
  discount = 0,
  shippingLabel,
  checkoutHref = "/checkout",
  className,
}: OrderSummaryCardProps) {
  const isEmpty = itemCount === 0;
  const resolvedShippingLabel =
    shippingLabel ??
    (shippingCost === null
      ? "پس از انتخاب روش ارسال"
      : shippingCost === 0
        ? "رایگان"
        : `${formatPrice(shippingCost)} تومان`);
  // An empty cart has no shipping and nothing payable — never let the
  // default method's fee (e.g. 80,000) leak into an empty summary.
  const payable = isEmpty
    ? 0
    : Math.max(0, subtotal - discount + (shippingCost ?? 0));

  return (
    <aside
      className={cn(
        "flex flex-col justify-between gap-5 rounded-[24px] border border-brand-primary/10 bg-[#EEF4E5] p-5 sm:p-6",
        className,
      )}
    >
      <div>
        <div className="flex items-center justify-center gap-2 border-b border-brand-primary/12 pb-3.5">
          <ReceiptIcon className="h-5 w-5 text-brand-primary" />
          <h2 className="text-base sm:text-lg font-bold text-brand-dark">
            خلاصه سفارش
          </h2>
        </div>

        <div className="mt-4 flex flex-col gap-3.5 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-text-muted">تعداد اقلام</span>
            <span className="font-bold text-text-primary tabular-nums">
              {toPersianDigits(itemCount)} عدد
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-text-muted">جمع کل محصولات</span>
            <span className="font-bold text-text-primary tabular-nums">
              {formatPrice(subtotal)} تومان
            </span>
          </div>

          {discount > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-text-muted">تخفیف کد تخفیف</span>
              <span className="font-bold text-brand-primary tabular-nums">
                −{formatPrice(discount)} تومان
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-text-muted">هزینه ارسال</span>
            <span className="font-bold text-brand-primary">
              {isEmpty ? "—" : resolvedShippingLabel}
            </span>
          </div>

          <div className="mt-1 flex items-center justify-between gap-2 border-t border-brand-primary/12 pt-3.5">
            <span className="font-bold text-brand-dark">مبلغ قابل پرداخت</span>
            <span className="text-base font-bold text-brand-primary tabular-nums">
              {formatPrice(payable)} تومان
            </span>
          </div>
          {!isEmpty && (
            <p className="text-[11px] leading-5 text-text-muted">
              {shippingCost === null
                ? "هزینه ارسال پس از انتخاب روش ارسال در مرحله پرداخت به مبلغ بالا اضافه می‌شود."
                : "هزینه ارسال بر اساس روش انتخاب‌شده محاسبه شده است."}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2.5 pt-1">
        <Button
          href={checkoutHref}
          variant="primary"
          size="md"
          fullWidth
          disabled={isEmpty}
          startIcon={<CartIcon className="h-4 w-4" />}
        >
          تکمیل خرید
        </Button>

        <Button
          href="/products"
          variant="outline"
          size="md"
          fullWidth
          endIcon={<ArrowLeftIcon className="h-4 w-4" />}
        >
          ادامه خرید
        </Button>
      </div>
    </aside>
  );
}
