"use client";

import { useState, type FormEvent } from "react";
import { AuthBrandPanel } from "@/components/auth/auth-brand-panel";
import { AuthCardHeader } from "@/components/auth/auth-shell";
import { AuthField } from "@/components/auth/auth-field";
import { HeadsetIcon, PhoneIcon, ReceiptIcon, SearchIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useSiteContact } from "@/lib/site-contact";
import { toPersianDigits } from "@/lib/format";
import { isValidMobile, normalizeMobile } from "@/lib/mobile";
import { normalizeOrderCode, type DemoOrder } from "@/lib/orders";
import { trackOrder } from "@/lib/account-orders";
import { IS_LIVE_API } from "@/config/env";
import { TrackResult } from "@/components/track/track-result";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { useCart } from "@/context/cart-context";

interface FieldErrors {
  orderNumber?: string;
  mobile?: string;
}

/**
 * Guest order tracking page (no auth required).
 * Both the order number and the mobile number must match the same order; otherwise a single
 * generic "not found" message is shown so neither field can be probed.
 */
export function TrackPageContent() {
  const siteContact = useSiteContact();
  const { totalCount } = useCart();
  const [orderNumber, setOrderNumber] = useState("");
  const [mobile, setMobile] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<DemoOrder | null>(null);
  const [notFound, setNotFound] = useState(false);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!orderNumber.trim()) next.orderNumber = "شماره سفارش را وارد کنید.";
    else if (
      IS_LIVE_API
        ? !/^#?\d{4,}$/.test(orderNumber.trim()) &&
          !/^AK-[A-Z0-9]{4,14}$/.test(normalizeOrderCode(orderNumber))
        : !/^AK-[A-Z0-9]{4,14}$/.test(normalizeOrderCode(orderNumber))
    )
      next.orderNumber = IS_LIVE_API
        ? "شماره سفارش معتبر نیست (مثال: #10004)."
        : "شماره سفارش معتبر نیست (مثال: AK-10482).";

    if (!mobile.trim()) next.mobile = "شماره موبایل را وارد کنید.";
    else if (!isValidMobile(mobile))
      next.mobile = "شماره موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).";

    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;

    const nextErrors = validate();
    setErrors(nextErrors);
    setFormError(null);
    setNotFound(false);

    if (nextErrors.orderNumber) {
      document.getElementById("track-order-number")?.focus();
      return;
    }
    if (nextErrors.mobile) {
      document.getElementById("track-mobile")?.focus();
      return;
    }

    setIsLoading(true);
    setResult(null);
    try {
      const outcome = await trackOrder(orderNumber, normalizeMobile(mobile));
      if (outcome.status === "found") {
        setResult(outcome.order);
      } else if (outcome.status === "rate-limited") {
        setFormError(
          `تعداد درخواست‌های پیگیری بیش از حد مجاز است. لطفاً ${toPersianDigits(
            outcome.retryAfter,
          )} ثانیه دیگر دوباره تلاش کنید.`,
        );
      } else {
        setNotFound(true);
      }
    } catch {
      setFormError("بررسی سفارش با خطا مواجه شد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setNotFound(false);
    setFormError(null);
    setOrderNumber("");
    setMobile("");
    setErrors({});
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#fbfcf7]">
      <Header activePath="/track" cartCount={totalCount} sticky />
      <main className="mx-auto flex w-full max-w-[1180px] flex-1 items-stretch px-4 pt-[88px] pb-6 sm:px-6 sm:pt-[108px] sm:pb-10 lg:px-8">
        <div className="grid w-full items-stretch gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)] lg:gap-6">
          <AuthBrandPanel className="order-1 lg:order-2" />

          <section className="order-2 flex items-start justify-center rounded-[26px] border border-border-subtle bg-white p-5 shadow-card sm:rounded-[30px] sm:p-8 lg:order-1 lg:p-10">
            <div className="flex w-full max-w-[400px] flex-col gap-6">
              {result ? (
                <TrackResult order={result} onReset={handleReset} />
              ) : (
                <>
                  <AuthCardHeader
                    icon={<SearchIcon className="h-5 w-5" />}
                    title="پیگیری سفارش"
                    description="برای مشاهده وضعیت، شماره سفارش و شماره موبایل ثبت‌شده را وارد کنید."
                  />

                  <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
                    <AuthField
                      id="track-order-number"
                      label="شماره سفارش"
                      dir="ltr"
                      placeholder={IS_LIVE_API ? "#10004" : "AK-10482"}
                      icon={<ReceiptIcon className="h-4 w-4" />}
                      value={orderNumber}
                      onChange={(event) => {
                        setOrderNumber(event.target.value);
                        if (errors.orderNumber) {
                          setErrors((prev) => ({ ...prev, orderNumber: undefined }));
                        }
                        setNotFound(false);
                      }}
                      error={errors.orderNumber}
                      disabled={isLoading}
                    />

                    <AuthField
                      id="track-mobile"
                      label="شماره موبایل"
                      dir="ltr"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="۰۹۱۲۱۲۳۴۵۶۷"
                      icon={<PhoneIcon className="h-4 w-4" />}
                      value={mobile}
                      onChange={(event) => {
                        setMobile(event.target.value);
                        if (errors.mobile) {
                          setErrors((prev) => ({ ...prev, mobile: undefined }));
                        }
                        setNotFound(false);
                      }}
                      error={errors.mobile}
                      disabled={isLoading}
                    />

                    {notFound && (
                      <p
                        role="alert"
                        className="rounded-2xl bg-rose-soft px-4 py-3 text-[11px] font-bold leading-6 text-rose-text"
                      >
                        سفارشی با این مشخصات پیدا نشد. از درستی شماره سفارش و شماره موبایل
                        مطمئن شوید.
                      </p>
                    )}

                    {formError && (
                      <p
                        role="alert"
                        className="rounded-2xl bg-rose-soft px-4 py-3 text-[11px] font-bold leading-6 text-rose-text"
                      >
                        {formError}
                      </p>
                    )}

                    <Button
                      type="submit"
                      size="lg"
                      fullWidth
                      shape="rounded"
                      isLoading={isLoading}
                      endIcon={<SearchIcon className="h-4 w-4" />}
                    >
                      پیگیری سفارش
                    </Button>

                    <p className="text-center text-[11px] leading-6 text-text-muted">
                      اگر شماره سفارش را ندارید،{" "}
                      <a
                        href="/login"
                        className="font-bold text-brand-primary hover:text-brand-dark"
                      >
                        وارد حساب کاربری
                      </a>{" "}
                      شوید.
                    </p>
                  </form>

                  {!siteContact.phoneIsPlaceholder && (
                  <div className="flex items-center justify-center gap-2 rounded-2xl bg-surface-light px-3 py-2.5 text-[11px] text-brand-dark">
                    <HeadsetIcon className="h-4 w-4 shrink-0 text-brand-primary" />
                    نیاز به راهنمایی دارید؟
                    <a
                      href={siteContact.phoneHref}
                      className="font-bold tabular-nums hover:text-brand-primary"
                      dir="ltr"
                    >
                      {siteContact.phoneDisplay}
                    </a>
                  </div>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
