"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  CheckIcon,
  CloseIcon,
  LockIcon,
  ShieldCheckIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { formatPrice, toPersianDigits } from "@/lib/format";
import { LOGO_SRC } from "@/config/brand";

function MockGatewayInner() {
  const router = useRouter();
  const params = useSearchParams();
  const authority = params.get("authority") ?? "";
  const orderCode = params.get("order") ?? "";
  const amountRaw = Number.parseInt(params.get("amount") ?? "0", 10) || 0;
  const [submitting, setSubmitting] = useState(false);

  const settle = (status: "OK" | "NOK" | "CANCEL") => {
    if (submitting || !authority) return;
    setSubmitting(true);
    const qs = new URLSearchParams({
      Authority: authority,
      Status: status,
    });
    // Use replace so browser Back does not re-trigger gateway submission.
    router.replace(`/payment/callback?${qs.toString()}`);
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-surface-light via-background to-brand-light/40 px-4 py-10">
      <div className="w-full max-w-md rounded-[28px] border border-border-subtle bg-white p-6 shadow-card-hover sm:p-8">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-light text-brand-primary">
            <LockIcon className="h-6 w-6" />
          </span>
          <Image
            src={LOGO_SRC}
            alt="الماس اخوان"
            width={130}
            height={32}
            className="mt-3 h-7 w-auto object-contain"
          />
          <h1 className="mt-3 text-lg font-bold text-brand-dark">
            درگاه پرداخت شبیه‌سازی‌شده زرین‌پال
          </h1>
          <p className="mt-1 text-xs text-text-muted">
            محیط آزمایشی (Mock) — هیچ وجهی کسر نمی‌شود
          </p>
        </div>

        <dl className="mt-6 divide-y divide-border-subtle rounded-2xl border border-border-subtle bg-background/60 px-4 text-xs sm:text-sm">
          <div className="flex items-center justify-between py-3">
            <dt className="text-text-muted">پذیرنده</dt>
            <dd className="font-bold text-brand-dark">فروشگاه برنج الماس اخوان</dd>
          </div>
          <div className="flex items-center justify-between py-3">
            <dt className="text-text-muted">شماره سفارش</dt>
            <dd dir="ltr" className="font-mono font-bold text-text-primary">
              {orderCode || "—"}
            </dd>
          </div>
          <div className="flex items-center justify-between py-3">
            <dt className="text-text-muted">شناسه Authority</dt>
            <dd dir="ltr" className="max-w-[180px] truncate font-mono text-[11px] text-text-muted">
              {authority || "—"}
            </dd>
          </div>
          <div className="flex items-center justify-between py-3.5">
            <dt className="font-bold text-brand-dark">مبلغ قابل پرداخت</dt>
            <dd className="text-base font-bold tabular-nums text-brand-primary">
              {formatPrice(amountRaw)} تومان
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-col gap-2.5">
          <Button
            type="button"
            size="lg"
            fullWidth
            isLoading={submitting}
            onClick={() => settle("OK")}
            startIcon={<CheckIcon className="h-4.5 w-4.5" />}
          >
            پرداخت موفق
          </Button>
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={submitting}
              onClick={() => settle("NOK")}
              startIcon={<CloseIcon className="h-4 w-4 text-rose-text" />}
            >
              پرداخت ناموفق
            </Button>
            <Button
              type="button"
              variant="surface"
              size="md"
              disabled={submitting}
              onClick={() => settle("CANCEL")}
            >
              انصراف
            </Button>
          </div>
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-text-muted">
          <ShieldCheckIcon className="h-4 w-4 text-brand-primary" />
          پرداخت امن از طریق لایه‌ی انتزاعی زرین‌پال (شبیه‌سازی درگاه {toPersianDigits(1)})
        </p>
      </div>
    </div>
  );
}

export default function MockGatewayPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <MockGatewayInner />
    </Suspense>
  );
}
