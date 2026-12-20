"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { CheckoutSteps } from "@/components/checkout/checkout-steps";
import { ArrowLeftIcon, CheckIcon, CloseIcon, HeadsetIcon, PhoneIcon } from "@/components/icons";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { useCart } from "@/context/cart-context";
import {
  PAYMENT_FAILURE_MESSAGES,
  PAYMENT_GATEWAYS,
  parseFailureReason,
} from "@/data/checkout";
import { useSiteContact } from "@/lib/site-contact";
import { formatPrice, toPersianDigits } from "@/lib/format";
import { getShippingMethod, saveLastOrder, useLastOrder, type OrderSnapshot } from "@/lib/order";
import { markOrderPaid } from "@/lib/account-orders";
import { IS_LIVE_API } from "@/config/env";
import { clearLiveCart } from "@/lib/live-api";
import { recordBatchStockMovements } from "@/lib/inventory/store";

function formatOrderDate(iso: string) {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

function ResultShell({ current, children }: { current: 3; children: ReactNode }) {
  const { totalCount } = useCart();
  return (
    <>
      <Header activePath="/cart" cartCount={totalCount} sticky />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 pt-[92px] pb-14 sm:gap-8 sm:px-6 sm:pt-[110px] sm:pb-20">
        <CheckoutSteps current={current} />
        {children}
      </main>
    </>
  );
}

function OrderCodeRow({ code }: { code: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-light px-4 py-3 text-sm">
      <span className="text-text-muted">کد سفارش</span>
      <span dir="ltr" className="font-bold tracking-wide text-brand-dark">{code}</span>
    </div>
  );
}

function ReceiptDetails({ order }: { order: OrderSnapshot }) {
  const gateway = PAYMENT_GATEWAYS.find((g) => g.id === order.gatewayId);
  const shipping = getShippingMethod(order.shippingMethodId);
  const rows: [string, string][] = [
    ["تاریخ ثبت", formatOrderDate(order.createdAt)],
    ["گیرنده", `${order.customer.firstName} ${order.customer.lastName}`],
    ["شماره تماس", toPersianDigits(order.customer.mobile)],
    ["آدرس", `${order.customer.province}، ${order.customer.city} — ${order.customer.address}`],
    ["نوع ارسال", `${order.shippingMethodTitle ?? shipping.title} (${shipping.eta})`],
    ["درگاه پرداخت", gateway?.title ?? "—"],
    ["مبلغ سفارش", `${formatPrice(order.total)} تومان`],
  ];

  return (
    <div className="flex flex-col gap-4">
      <dl className="flex flex-col divide-y divide-border-subtle rounded-2xl border border-border-subtle text-xs sm:text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-4 px-4 py-3">
            <dt className="shrink-0 text-text-muted">{label}</dt>
            <dd className="text-end font-bold text-text-primary">{value}</dd>
          </div>
        ))}
      </dl>

      <ul className="flex flex-col gap-2.5">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 rounded-2xl bg-background/70 p-2.5">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white">
              <Image src={item.image} alt={item.title} fill sizes="48px" className="object-contain p-1 mix-blend-multiply" />
            </div>
            <span className="min-w-0 flex-1 truncate text-xs font-bold text-text-primary">{item.title}</span>
            <span className="text-[11px] text-text-muted">
              {item.weightLabel} × {toPersianDigits(item.quantity)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ResultCard({ tone, children }: { tone: "success" | "failed"; children: ReactNode }) {
  return (
    <section
      aria-live="polite"
      className="flex flex-col items-center gap-5 rounded-[28px] border border-border-subtle bg-white p-6 text-center shadow-card sm:p-9"
    >
      <span
        className={
          tone === "success"
            ? "flex h-20 w-20 items-center justify-center rounded-full bg-brand-primary text-white shadow-card"
            : "flex h-20 w-20 items-center justify-center rounded-full bg-rose-soft text-rose-text shadow-card"
        }
      >
        {tone === "success" ? <CheckIcon className="h-10 w-10" /> : <CloseIcon className="h-10 w-10" />}
      </span>
      {children}
    </section>
  );
}

/**
 * Payment return page. Live backend callback redirects to
 * /checkout/success?order=<code>&status=paid|failed|canceled.
 * Mock flow uses ?order=<code> (and ?code=<code> from live no-redirect
 * orders) with no status, which keeps the original success behaviour.
 */
export function PaymentSuccessContent() {
  const params = useSearchParams();
  const status = params.get("status");
  const code = params.get("order") ?? params.get("code");
  const refId = params.get("ref");
  const { order, ready } = useLastOrder();
  const { clearCart } = useCart();
  const matched = order && (!code || order.code === code) ? order : null;
  const displayCode = matched?.code ?? code;
  const isPaid = status === "paid";
  const isFailed =
    status === "failed" || status === "canceled" || status === "cancelled";
  // Never clear/mark-paid on a failed return, even with a stored snapshot.
  const shouldClear = matched !== null && !matched.cartCleared && !isFailed;

  // Paid return: local + server cart must be empty even when this device
  // has no stored order snapshot (e.g. payment finished in another tab).
  useEffect(() => {
    if (!isPaid) return;
    clearCart();
    if (IS_LIVE_API) void clearLiveCart();
    if (code) markOrderPaid(code);
  }, [isPaid, code, clearCart]);

  useEffect(() => {
    if (shouldClear && matched) {
      // Deduct exact purchased variants from shared inventory once per order (D15).
      if (!matched.stockDeducted) {
        recordBatchStockMovements(
          matched.items.map((item) => ({
            productId: item.productId ?? item.id,
            variantId: item.variantId ?? item.id,
            delta: -item.quantity,
            type: "online_sale" as const,
            refCode: matched.code,
            refHref: `/admin/orders/${matched.code}`,
            note: `سفارش آنلاین ${matched.customer.firstName} ${matched.customer.lastName}`,
            actorName: "سیستم فروشگاه",
          })),
          { allowNegative: true },
        );
      }
      clearCart();
      saveLastOrder({ ...matched, cartCleared: true, stockDeducted: true });
      markOrderPaid(matched.code);
    }
  }, [shouldClear, matched, clearCart]);

  if (isFailed) return <PaymentFailedContent />;

  return (
    <ResultShell current={3}>
      <ResultCard tone="success">
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-bold text-brand-dark sm:text-2xl">پرداخت موفق — از خرید شما سپاسگزاریم!</h1>
          <p className="text-xs leading-7 text-text-muted sm:text-sm">
            سفارش شما ثبت شد و به‌زودی برای بسته‌بندی آماده می‌شود. جزئیات و کد رهگیری از طریق پیامک اطلاع‌رسانی خواهد شد.
          </p>
        </div>

        {displayCode && (
          <div className="flex w-full flex-col gap-2">
            <OrderCodeRow code={displayCode} />
            {refId && (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-light/70 px-4 py-2.5 text-xs">
                <span className="text-text-muted">کد پیگیری تراکنش زرین‌پال</span>
                <span dir="ltr" className="font-mono font-bold text-brand-dark tabular-nums">
                  {refId}
                </span>
              </div>
            )}
          </div>
        )}

        {matched ? (
          <div className="w-full text-start"><ReceiptDetails order={matched} /></div>
        ) : (
          ready && (
            <p className="text-xs text-text-muted">
              جزئیات این سفارش روی این دستگاه ذخیره نشده است؛ برای پیگیری با پشتیبانی تماس بگیرید.
            </p>
          )
        )}

        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-center">
          <Button href="/account/orders" size="md" endIcon={<ArrowLeftIcon className="h-4 w-4" />}>مشاهده سفارش‌های من</Button>
          <Button href="/track" variant="outline" size="md">پیگیری سفارش</Button>
          <Button href="/products" variant="outline" size="md">ادامه خرید</Button>
        </div>
      </ResultCard>
    </ResultShell>
  );
}

/** /checkout/failed?order=<code>&reason=<PaymentFailureReason> — the cart is kept intact. */
export function PaymentFailedContent() {
  const siteContact = useSiteContact();
  const params = useSearchParams();
  const code = params.get("order") ?? params.get("code");
  const refId = params.get("ref");
  const status = params.get("status");
  const reason =
    PAYMENT_FAILURE_MESSAGES[
      parseFailureReason(
        params.get("reason") ??
          (status === "canceled" || status === "cancelled"
            ? "cancelled"
            : null),
      )
    ];

  return (
    <ResultShell current={3}>
      <ResultCard tone="failed">
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-bold text-rose-text sm:text-2xl">{reason.title}</h1>
          <p className="text-xs leading-7 text-text-muted sm:text-sm">{reason.description}</p>
        </div>

        {code && <div className="w-full"><OrderCodeRow code={code} /></div>}
        {refId && (
          <p className="w-full rounded-2xl border border-border-subtle bg-background px-4 py-2.5 text-xs text-text-muted">
            کد پیگیری درگاه: <span dir="ltr" className="font-bold text-text-primary tabular-nums">{toPersianDigits(refId)}</span>
          </p>
        )}

        <p className="w-full rounded-2xl bg-surface-light px-4 py-3 text-xs leading-6 text-brand-dark">
          اگر مبلغی از حساب شما کسر شده، معمولاً حداکثر تا ۷۲ ساعت به حساب شما بازمی‌گردد.
        </p>

        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button
            href={code ? `/checkout?retry=${encodeURIComponent(code)}` : "/checkout"}
            size="md"
            endIcon={<ArrowLeftIcon className="h-4 w-4" />}
          >
            تلاش مجدد برای پرداخت
          </Button>
          <Button href="/cart" variant="outline" size="md">بازگشت به سبد خرید</Button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-text-muted">
          <span className="flex items-center gap-1.5"><HeadsetIcon className="h-4 w-4 text-brand-primary" />نیاز به کمک دارید؟</span>
          {!siteContact.phoneIsPlaceholder && (
            <a href={siteContact.phoneHref} className="flex items-center gap-1.5 font-bold text-brand-dark hover:text-brand-primary">
              <PhoneIcon className="h-4 w-4" />{siteContact.phoneDisplay}
            </a>
          )}
        </div>
      </ResultCard>
    </ResultShell>
  );
}
