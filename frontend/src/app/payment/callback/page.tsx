"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { SpinnerIcon } from "@/components/icons";
import { paymentProvider } from "@/lib/payment/provider";
import { markOrderPaid } from "@/lib/account-orders";
import { saveLastOrder } from "@/lib/order";
import { recordBatchStockMovements } from "@/lib/inventory/store";
import { updateAdminOrderStatus } from "@/lib/admin/orders-store";

function CallbackProcessor() {
  const router = useRouter();
  const params = useSearchParams();
  const startedRef = useRef(false);
  const [message, setMessage] = useState("در حال تأیید تراکنش با درگاه زرین‌پال...");

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const authority = params.get("Authority") ?? "";
    const statusRaw = (params.get("Status") ?? "NOK").toUpperCase();
    const status =
      statusRaw === "OK" ? "OK" : statusRaw === "CANCEL" ? "CANCEL" : "NOK";

    if (!authority) {
      router.replace("/checkout/failed?reason=verification-failed");
      return;
    }

    void (async () => {
      const result = await paymentProvider.verifyPayment({ authority, status });
      const orderCode = result.transaction?.orderCode ?? "";

      if (result.ok) {
        if (!result.alreadyVerified && orderCode) {
          markOrderPaid(orderCode);
          updateAdminOrderStatus(orderCode, "paid");

          // Deduct shared inventory strictly once on first verification (D15 / D13).
          try {
            const rawOrder = window.localStorage.getItem("almasakhavan_last_order_v1");
            if (rawOrder) {
              const parsed = JSON.parse(rawOrder) as {
                code: string;
                stockDeducted?: boolean;
                items: { id: string; productId?: string; variantId?: string; quantity: number }[];
                customer: { firstName: string; lastName: string };
              };
              if (parsed.code === orderCode && !parsed.stockDeducted) {
                recordBatchStockMovements(
                  parsed.items.map((item) => ({
                    productId: item.productId ?? item.id,
                    variantId: item.variantId ?? item.id,
                    delta: -item.quantity,
                    type: "online_sale" as const,
                    refCode: orderCode,
                    refHref: `/admin/orders/${orderCode}`,
                    note: `سفارش آنلاین ${parsed.customer.firstName} ${parsed.customer.lastName}`,
                    actorName: "درگاه زرین‌پال",
                  })),
                  { allowNegative: true },
                );
                saveLastOrder({ ...(parsed as Parameters<typeof saveLastOrder>[0]), stockDeducted: true });
              }
            }
          } catch {
            // Keep redirect flow resilient.
          }
        }

        const qs = new URLSearchParams({
          order: orderCode,
          ...(result.refId ? { ref: result.refId } : {}),
        });
        router.replace(`/checkout/success?${qs.toString()}`);
        return;
      }

      setMessage("تراکنش تأیید نشد؛ در حال انتقال...");
      const failQs = new URLSearchParams({
        ...(orderCode ? { order: orderCode } : {}),
        reason: result.reason ?? "bank-error",
      });
      router.replace(`/checkout/failed?${failQs.toString()}`);
    })();
  }, [params, router]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <SpinnerIcon className="h-10 w-10 animate-spin text-brand-primary" />
      <p className="text-sm font-bold text-brand-dark">{message}</p>
      <p className="text-xs text-text-muted">لطفاً تا پایان بررسی صفحه‌ی مرورگر را نبندید.</p>
    </div>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <CallbackProcessor />
    </Suspense>
  );
}
