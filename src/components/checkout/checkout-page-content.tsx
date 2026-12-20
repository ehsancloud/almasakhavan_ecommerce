"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { CheckoutSteps } from "@/components/checkout/checkout-steps";
import { CheckoutSummaryCard } from "@/components/checkout/checkout-summary-card";
import { SelectField, TextAreaField, TextField } from "@/components/checkout/checkout-fields";
import {
  ArrowLeftIcon,
  CreditCardIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  TruckIcon,
  UserIcon,
  WalletIcon,
} from "@/components/icons";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { useCart } from "@/context/cart-context";
import {
  IRAN_PROVINCES,
  PAYMENT_GATEWAYS,
  type PaymentGatewayId,
} from "@/data/checkout";
import {
  getEffectiveShippingCost,
  useShippingMethods,
} from "@/lib/shipping/store";
import { useSearchParams } from "next/navigation";
import { CheckIcon, ShieldCheckIcon } from "@/components/icons";
import { OtpInput } from "@/components/auth/otp-input";
import { useCountdown } from "@/components/auth/use-countdown";
import {
  findUnifiedCustomerByMobile,
  upsertUnifiedCustomerByMobile,
  useUnifiedCustomers,
} from "@/lib/customers/unified-store";
import { createOnlineAdminOrder } from "@/lib/admin/orders-store";
import {
  OTP_LENGTH,
  OTP_TTL_SECONDS,
  registerAccount,
  requestOtp,
  useAuth,
  verifyOtp,
} from "@/lib/auth";
import { toCanonicalMobile } from "@/lib/mobile";
import { IS_SMS_MOCK_MODE, MOCK_OTP_CODE } from "@/lib/sms/provider";
import { cn } from "@/lib/cn";
import { formatPrice, toEnglishDigits, toPersianDigits } from "@/lib/format";
import {
  EMPTY_CHECKOUT_FORM,
  generateOrderCode,
  isShippingAvailable,
  saveLastOrder,
  validateCheckoutForm,
  type CheckoutFormErrors,
  type CheckoutFormValues,
  type OrderSnapshot,
} from "@/lib/order";
import { initiatePayment } from "@/lib/payment";
import { IS_LIVE_API } from "@/config/env";
import {
  fetchLiveWallet,
  loadAppliedCoupon,
  lookupPostalCode,
  placeLiveOrder,
  previewLiveCheckout,
  saveAppliedCoupon,
  syncLiveCart,
  validateLiveCoupon,
  type CheckoutPreview,
} from "@/lib/live-api";
import { saveAccountOrder } from "@/lib/account-orders";

const FIELD_ORDER: (keyof CheckoutFormValues)[] = [
  "firstName", "lastName", "mobile", "email", "province", "city", "postalCode", "address",
];

const SHOW_DEV_PANEL = process.env.NODE_ENV !== "production";

function nowMs(): number {
  return Date.now();
}

function SectionCard({
  step, icon, title, children,
}: { step: number; icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className="rounded-[24px] border border-border-subtle bg-white p-5 shadow-card sm:p-6"
    >
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-primary text-white">
          {icon}
        </span>
        <h2 className="text-base font-bold text-brand-dark sm:text-lg">
          {step}. {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

const OPTION_CARD =
  "relative flex cursor-pointer items-start gap-3 rounded-2xl border border-border-subtle bg-background/60 p-3.5 transition-colors has-checked:border-brand-primary has-checked:bg-surface-light has-focus-visible:ring-4 has-focus-visible:ring-brand-primary/25 has-disabled:cursor-not-allowed has-disabled:opacity-55";

function RadioDot() {
  return (
    <span
      aria-hidden="true"
      className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 border-brand-primary/40 peer-checked:border-brand-primary after:h-2 after:w-2 after:rounded-full after:bg-brand-primary after:opacity-0 peer-checked:after:opacity-100"
    />
  );
}

/**
 * Checkout page: recipient info → address → shipping method → gateway → pay.
 * Payment goes through `initiatePayment` (lib/payment.ts), a mock until the backend exists.
 */
export function CheckoutPageContent() {
  const router = useRouter();
  const { items, totalCount, subtotal, clearCart } = useCart();
  const { user } = useAuth();
  const { customers: unifiedCustomers } = useUnifiedCustomers();
  const { activeMethods: shippingMethods } = useShippingMethods();
  const searchParams = useSearchParams();
  const retryOrderCode = searchParams.get("retry");

  const matchedProfile = user
    ? unifiedCustomers.find((c) => c.mobile === toCanonicalMobile(user.mobile))
    : null;

  const [draft, setDraft] = useState<Partial<CheckoutFormValues>>({});
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");

  const savedDefaultAddr = matchedProfile?.addresses[0];
  const resolvedAddressId = selectedAddressId || savedDefaultAddr?.id || "";
  const values: CheckoutFormValues = {
    ...EMPTY_CHECKOUT_FORM,
    firstName: draft.firstName ?? (user ? user.fullName.split(" ")[0] ?? "" : ""),
    lastName: draft.lastName ?? (user ? user.fullName.split(" ").slice(1).join(" ") : ""),
    mobile: draft.mobile ?? (user?.mobile ?? ""),
    email: draft.email ?? (matchedProfile?.email ?? ""),
    province: draft.province ?? (savedDefaultAddr?.province ?? matchedProfile?.province ?? ""),
    city: draft.city ?? (savedDefaultAddr?.city ?? matchedProfile?.city ?? ""),
    postalCode: draft.postalCode ?? (savedDefaultAddr?.postalCode ?? matchedProfile?.postalCode ?? ""),
    address: draft.address ?? (savedDefaultAddr?.street ?? matchedProfile?.address ?? ""),
    notes: draft.notes ?? "",
  };
  const [errors, setErrors] = useState<CheckoutFormErrors>({});
  const [shippingId, setShippingId] = useState<string>("");
  const [gatewayId, setGatewayId] = useState<PaymentGatewayId>("zarinpal");
  const [isPaying, setIsPaying] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Guest OTP verification (Step 4 — D03 / A01)
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpIssuedAt, setOtpIssuedAt] = useState(0);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);
  const otpRemaining = useCountdown(OTP_TTL_SECONDS, otpIssuedAt);

  const canonicalMobile = toCanonicalMobile(values.mobile);
  const existingByMobile =
    !user && canonicalMobile ? findUnifiedCustomerByMobile(canonicalMobile) : null;
  const requiresOtp = !user && !otpVerified;

  // Read live active shipping methods from the shared settings store (D04 / A07).
  const selectedMethod =
    shippingMethods.find((m) => m.id === shippingId && isShippingAvailable(m, values)) ??
    shippingMethods.find((m) => isShippingAvailable(m, values)) ??
    shippingMethods[0] ??
    null;
  const shippingCost = selectedMethod
    ? getEffectiveShippingCost(selectedMethod, subtotal)
    : 0;

  // Live mode: server reprices the cart (preview) and validates coupons.
  const [livePreview, setLivePreview] = useState<CheckoutPreview | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponOk, setCouponOk] = useState(false);

  // Payment method: online gateway (default) or customer wallet (live+auth).
  const [paymentMethod, setPaymentMethod] = useState<"ONLINE" | "WALLET">("ONLINE");
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [walletLoading, setWalletLoading] = useState(true);

  // Postal-code lookup autofill (soft: never blocks checkout, never fakes data).
  const [postalResult, setPostalResult] = useState<{
    code: string; ok: boolean; message: string;
  } | null>(null);

  const liveItems = items
    .filter((item) => item.variantId)
    .map((item) => ({
      variantId: item.variantId as string,
      quantity: item.quantity,
    }));
  const liveItemsKey = JSON.stringify(liveItems);

  useEffect(() => {
    if (!IS_LIVE_API || !selectedMethod || liveItems.length === 0) return;
    let cancelled = false;
    previewLiveCheckout({
      items: JSON.parse(liveItemsKey) as typeof liveItems,
      shippingMethodId: selectedMethod.id,
      couponCode: appliedCoupon ?? undefined,
    })
      .then((preview) => {
        if (!cancelled) setLivePreview(preview);
      })
      .catch(() => {
        if (!cancelled) setLivePreview(null);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveItemsKey, selectedMethod?.id, appliedCoupon]);

  useEffect(() => {
    if (!IS_LIVE_API || !user) return;
    let cancelled = false;
    fetchLiveWallet()
      .then((w) => { if (!cancelled) setWalletBalance(w.balance); })
      .catch(() => { if (!cancelled) setWalletBalance(null); })
      .finally(() => { if (!cancelled) setWalletLoading(false); });
    return () => { cancelled = true; };
  }, [user]);

  // Coupon applied on the cart page carries into checkout (re-validated by
  // the server preview + apply step before the order is created). Restored
  // during first client render (adjust-state-during-render pattern).
  const [couponRestored, setCouponRestored] = useState(false);
  if (!couponRestored && typeof window !== "undefined") {
    setCouponRestored(true);
    if (IS_LIVE_API) {
      const saved = loadAppliedCoupon();
      if (saved) {
        setCouponCode(saved);
        setAppliedCoupon(saved);
        setCouponOk(true);
        setCouponMessage("کد تخفیف سبد خرید اعمال شده است.");
      }
    }
  }

  // Debounced postal lookup: a valid 10-digit code (Persian digits normalized)
  // autofills province/city (and address only when empty); 404/501 and any
  // other failure just show a manual-entry hint. Fields stay editable.
  const postalDigits = toEnglishDigits(values.postalCode).replace(/\D/g, "");
  useEffect(() => {
    if (!IS_LIVE_API || postalDigits.length !== 10) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      lookupPostalCode(postalDigits)
        .then((result) => {
          if (cancelled) return;
          if (result.ok) {
            setDraft((prev) => ({
              ...prev,
              province:
                result.province && (IRAN_PROVINCES as readonly string[]).includes(result.province)
                  ? result.province
                  : prev.province,
              city: result.city || prev.city,
              address: prev.address ?? (values.address || result.address),
            }));
            setErrors((prev) => ({
              ...prev, province: undefined, city: undefined,
            }));
            setPostalResult({
              code: postalDigits, ok: true,
              message: "نشانی بر اساس کد پستی تکمیل شد؛ در صورت نیاز آن را ویرایش کنید.",
            });
          } else {
            setPostalResult({ code: postalDigits, ok: false, message: result.message });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPostalResult({
              code: postalDigits, ok: false,
              message: "استعلام کد پستی انجام نشد؛ نشانی را دستی وارد کنید.",
            });
          }
        });
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // values.address is read once at lookup time on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postalDigits]);

  const postalMessage =
    postalDigits.length !== 10
      ? null
      : postalResult?.code === postalDigits
        ? postalResult.message
        : "در حال استعلام کد پستی…";
  const postalOk = postalResult?.code === postalDigits && postalResult.ok;

  const displaySubtotal = livePreview?.subtotal ?? subtotal;
  const displayShipping = livePreview?.shippingCost ?? shippingCost;
  const displayDiscount = livePreview?.discount ?? 0;

  const handleApplyCoupon = async () => {
    const code = couponCode.trim();
    if (!code) return;
    setCouponBusy(true);
    setCouponMessage(null);
    try {
      const result = await validateLiveCoupon(code, displaySubtotal);
      if (result.valid) {
        setAppliedCoupon(code);
        saveAppliedCoupon(code);
        setCouponOk(true);
        setCouponMessage(
          result.freeShipping
            ? "کد ارسال رایگان با موفقیت اعمال شد."
            : `کد تخفیف با موفقیت اعمال شد؛ ${formatPrice(result.discount)} تومان تخفیف.`,
        );
      } else {
        setAppliedCoupon(null);
        saveAppliedCoupon(null);
        setCouponOk(false);
        setCouponMessage(result.message ?? "کد تخفیف معتبر نیست.");
      }
    } catch (err) {
      setAppliedCoupon(null);
      saveAppliedCoupon(null);
      setCouponOk(false);
      setCouponMessage(
        err instanceof Error ? err.message : "کد تخفیف معتبر نیست.",
      );
    } finally {
      setCouponBusy(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponMessage(null);
    setCouponOk(false);
    saveAppliedCoupon(null);
  };

  const displayTotal = displaySubtotal + displayShipping - displayDiscount;
  const walletInsufficient =
    walletBalance !== null && walletBalance < displayTotal;

  const update = (key: keyof CheckoutFormValues, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const handleSendGuestOtp = async () => {
    const mobile = toCanonicalMobile(values.mobile);
    if (!mobile) {
      setErrors((prev) => ({
        ...prev,
        mobile: "شماره موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).",
      }));
      return;
    }
    setOtpBusy(true);
    setOtpMessage(null);
    setSubmitError(null);
    try {
      await requestOtp(mobile);
      setOtpSent(true);
      setOtpCode("");
      setOtpIssuedAt(nowMs());
      setOtpMessage(
        existingByMobile
          ? "این شماره قبلاً ثبت شده؛ با تأیید کد وارد حساب خود می‌شوید."
          : "کد تأیید پیامکی برای ایجاد حساب کاربری ارسال شد.",
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "خطا در ارسال کد تأیید.");
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyGuestOtp = async () => {
    const mobile = toCanonicalMobile(values.mobile);
    if (!mobile || otpCode.length !== OTP_LENGTH) {
      setSubmitError("لطفاً کد تأیید ۶ رقمی را کامل وارد کنید.");
      return;
    }
    setOtpBusy(true);
    setSubmitError(null);
    try {
      const result = await verifyOtp(mobile, otpCode);
      const fullName = `${values.firstName} ${values.lastName}`.trim() || "مشتری آنلاین";
      if (result.status === "needs-profile") {
        await registerAccount(mobile, fullName);
      }
      upsertUnifiedCustomerByMobile({
        fullName,
        mobile,
        channel: "online",
        email: values.email,
        province: values.province,
        city: values.city,
        address: values.address,
        postalCode: toEnglishDigits(values.postalCode).replace(/\s|-/g, ""),
      });
      setOtpVerified(true);
      setOtpMessage("شماره موبایل با موفقیت تأیید شد و حساب شما آماده است.");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "کد تأیید نامعتبر است.");
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPaying || items.length === 0) return;

    const nextErrors = validateCheckoutForm(values);
    setErrors(nextErrors);
    const firstInvalid = FIELD_ORDER.find((key) => nextErrors[key]);
    if (firstInvalid) {
      document.getElementById(`checkout-${firstInvalid}`)?.focus();
      return;
    }

    if (requiresOtp) {
      setSubmitError("برای ادامه‌ی خرید مهمان، لطفاً ابتدا شماره‌ی موبایل خود را با کد OTP تأیید کنید.");
      return;
    }

    if (!selectedMethod) {
      setSubmitError("در حال حاضر روش ارسال فعالی برای این نشانی موجود نیست.");
      return;
    }

    const cleanMobile = toCanonicalMobile(values.mobile) ?? toEnglishDigits(values.mobile).replace(/\s|-/g, "");
    const cleanPostal = toEnglishDigits(values.postalCode).replace(/\s|-/g, "");
    const fullName = `${values.firstName} ${values.lastName}`.trim();

    if (IS_LIVE_API) {
      if (liveItems.length === 0) {
        setSubmitError("سبد خرید شما محصول قابل سفارشی ندارد؛ از فروشگاه دوباره انتخاب کنید.");
        return;
      }
      if (paymentMethod === "WALLET") {
        if (!user) {
          setSubmitError("برای پرداخت با کیف پول ابتدا وارد حساب کاربری شوید.");
          return;
        }
        if (walletBalance === null || walletBalance < displayTotal) {
          setSubmitError(
            "موجودی کیف پول برای پرداخت این سفارش کافی نیست؛ کیف پول را شارژ کنید یا پرداخت آنلاین را انتخاب کنید.",
          );
          return;
        }
      }
      setSubmitError(null);
      setIsPaying(true);
      try {
        await syncLiveCart(liveItems, appliedCoupon);
        const result = await placeLiveOrder({
          items: liveItems,
          shippingMethodId: selectedMethod.id,
          // Total shown to the customer (server preview when available);
          // backend 409s on mismatch instead of overcharging silently.
          expectedTotal:
            livePreview?.total ??
            displaySubtotal + displayShipping - displayDiscount,
          address: {
            province: values.province,
            city: values.city,
            fullAddress: values.address,
            postalCode: cleanPostal,
            receiverName: fullName,
            receiverMobile: cleanMobile,
          },
          note: values.notes || undefined,
          paymentMethod,
        });
        const snapshot: OrderSnapshot = {
          code: result.orderCode,
          createdAt: new Date().toISOString(),
          items,
          subtotal: displaySubtotal,
          shippingCost: displayShipping,
          total: result.total,
          shippingMethodId: selectedMethod.id,
          shippingMethodTitle: selectedMethod.title,
          gatewayId,
          customer: { ...values, mobile: cleanMobile, postalCode: cleanPostal },
        };
        saveLastOrder(snapshot);
        saveAccountOrder(snapshot, user?.id);
        saveAppliedCoupon(null);
        // Order created = cart converted server-side, so the local cart
        // (and header badge) must not keep showing the purchased items,
        // even if the gateway payment later fails/cancels.
        clearCart();
        if (result.redirectUrl) {
          window.location.assign(result.redirectUrl);
        } else {
          router.push(`/checkout/success?code=${encodeURIComponent(result.orderCode)}`);
        }
      } catch (err) {
        setIsPaying(false);
        setSubmitError(
          err instanceof Error
            ? err.message
            : "ثبت سفارش انجام نشد. لطفاً دوباره تلاش کنید.",
        );
      }
      return;
    }

    // Ensure unified customer record exists and carries the latest channel & address (D02 / D03).
    const { customer: unifiedCustomer } = upsertUnifiedCustomerByMobile({
      fullName,
      mobile: cleanMobile,
      channel: "online",
      email: values.email,
      province: values.province,
      city: values.city,
      address: values.address,
      postalCode: cleanPostal,
    });

    const orderCode = retryOrderCode || generateOrderCode();
    const order: OrderSnapshot = {
      code: orderCode,
      createdAt: new Date().toISOString(),
      items,
      subtotal,
      shippingCost,
      total: subtotal + shippingCost,
      shippingMethodId: selectedMethod.id,
      shippingMethodTitle: selectedMethod.title,
      gatewayId,
      customer: {
        ...values,
        mobile: cleanMobile,
        postalCode: cleanPostal,
      },
    };

    setSubmitError(null);
    setIsPaying(true);
    saveLastOrder(order);
    saveAccountOrder(order, user?.id ?? unifiedCustomer.id);

    // Sync into admin orders store so both `/admin` and `/in-store` unified customer profiles show it (AC #2).
    createOnlineAdminOrder({
      code: order.code,
      customerId: unifiedCustomer.id,
      customerName: fullName,
      customerMobile: cleanMobile,
      paymentMethod: "زرین‌پال (آنلاین)",
      shippingMethod: selectedMethod.title,
      shippingAddress: `${values.province}، ${values.city}، ${values.address}`,
      createdAt: order.createdAt,
      status: "pending_review",
      items: items.map((it) => ({
        productId: it.productId ?? it.id,
        variantId: it.variantId,
        sku: it.sku,
        title: it.title,
        weight: it.weightLabel,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        image: it.image,
      })),
      subtotal,
      discount: 0,
      shippingCost,
      total: order.total,
      timelineDates: {
        submittedAt: order.createdAt,
        paidAt: null,
        preparingAt: null,
        deliveredAt: null,
      },
    });

    try {
      const { redirectUrl } = await initiatePayment(order);
      if (redirectUrl.startsWith("/")) {
        router.push(redirectUrl);
      } else {
        window.location.assign(redirectUrl);
      }
    } catch {
      setIsPaying(false);
      setSubmitError("اتصال به درگاه پرداخت برقرار نشد. لطفاً دوباره تلاش کنید.");
    }
  };

  return (
    <>
      <Header activePath="/cart" cartCount={totalCount} sticky />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-[92px] pb-14 sm:gap-8 sm:px-6 sm:pt-[110px] sm:pb-20 lg:px-10">
        <CheckoutSteps current={2} />

        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[24px] border border-border-subtle bg-white px-6 py-16 text-center shadow-card">
            <p className="text-base font-bold text-brand-dark">سبد خرید شما خالی است.</p>
            <p className="text-xs text-text-muted sm:text-sm">برای تکمیل خرید، ابتدا محصولی به سبد اضافه کنید.</p>
            <Button href="/products" size="sm" className="mt-1 px-6" endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}>
              مشاهده محصولات
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <form id="checkout-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
              <SectionCard step={1} icon={<UserIcon className="h-4 w-4" />} title="مشخصات گیرنده">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <TextField id="checkout-firstName" label="نام" required autoComplete="given-name"
                    value={values.firstName} onChange={(e) => update("firstName", e.target.value)} error={errors.firstName} />
                  <TextField id="checkout-lastName" label="نام خانوادگی" required autoComplete="family-name"
                    value={values.lastName} onChange={(e) => update("lastName", e.target.value)} error={errors.lastName} />
                  <TextField id="checkout-mobile" label="شماره موبایل" required type="tel" inputMode="tel" dir="ltr"
                    autoComplete="tel" placeholder="۰۹۱۲۱۲۳۴۵۶۷" icon={<PhoneIcon className="h-4 w-4" />}
                    value={values.mobile} onChange={(e) => update("mobile", e.target.value)} error={errors.mobile}
                    hint="اطلاعات سفارش و کد رهگیری به این شماره اطلاع داده می‌شود." />
                  <TextField id="checkout-email" label="ایمیل (اختیاری)" type="email" dir="ltr"
                    autoComplete="email" icon={<MailIcon className="h-4 w-4" />}
                    value={values.email} onChange={(e) => update("email", e.target.value)} error={errors.email} />
                </div>
              </SectionCard>

              <SectionCard step={2} icon={<MapPinIcon className="h-4 w-4" />} title="آدرس تحویل">
                {user && matchedProfile && matchedProfile.addresses.length > 0 && (
                  <div className="mb-4 flex flex-col gap-2">
                    <span className="text-xs font-bold text-text-secondary">
                      انتخاب از آدرس‌های ذخیره‌شده
                    </span>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {matchedProfile.addresses.map((addr) => (
                        <label
                          key={addr.id}
                          className={cn(OPTION_CARD, "py-2.5")}
                        >
                          <input
                            type="radio"
                            name="saved-address"
                            className="peer sr-only"
                            checked={resolvedAddressId === addr.id}
                            onChange={() => {
                              setSelectedAddressId(addr.id);
                              setDraft((prev) => ({
                                ...prev,
                                province: addr.province,
                                city: addr.city,
                                postalCode: addr.postalCode,
                                address: addr.street,
                              }));
                              setErrors((prev) => ({
                                ...prev,
                                province: undefined,
                                city: undefined,
                                postalCode: undefined,
                                address: undefined,
                              }));
                            }}
                          />
                          <RadioDot />
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="text-xs font-bold text-brand-dark">
                              {addr.label}
                            </span>
                            <span className="truncate text-[11px] text-text-muted">
                              {addr.province}، {addr.city} — {addr.street}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <SelectField id="checkout-province" label="استان" required autoComplete="address-level1"
                    value={values.province} onChange={(e) => update("province", e.target.value)} error={errors.province}>
                    <option value="">انتخاب استان</option>
                    {IRAN_PROVINCES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </SelectField>
                  <TextField id="checkout-city" label="شهر" required autoComplete="address-level2"
                    value={values.city} onChange={(e) => update("city", e.target.value)} error={errors.city} />
                  <div className="flex flex-col gap-1.5 sm:col-span-2">
                    <TextField id="checkout-postalCode" label="کدپستی" required inputMode="numeric" dir="ltr"
                      maxLength={10} autoComplete="postal-code"
                      value={values.postalCode} onChange={(e) => update("postalCode", e.target.value)} error={errors.postalCode}
                      hint="کدپستی ۱۰ رقمی بدون خط تیره؛ با وارد کردن آن، استان و شهر به‌صورت خودکار تکمیل می‌شود." />
                    {postalMessage && (
                      <p
                        role="status"
                        className={`text-[11px] font-bold ${postalOk ? "text-brand-dark" : "text-text-muted"}`}
                      >
                        {postalMessage}
                      </p>
                    )}
                  </div>
                  <TextAreaField id="checkout-address" label="آدرس کامل" required rows={3} autoComplete="street-address"
                    className="sm:col-span-2" placeholder="خیابان، کوچه، پلاک، واحد"
                    value={values.address} onChange={(e) => update("address", e.target.value)} error={errors.address} />
                  <TextAreaField id="checkout-notes" label="توضیحات سفارش (اختیاری)" rows={2}
                    className="sm:col-span-2" value={values.notes} onChange={(e) => update("notes", e.target.value)} />
                </div>
              </SectionCard>

              <SectionCard step={3} icon={<TruckIcon className="h-4 w-4" />} title="نوع ارسال">
                <div role="radiogroup" aria-label="نوع ارسال" className="flex flex-col gap-2.5">
                  {shippingMethods.length === 0 ? (
                    <p className="rounded-2xl bg-warning-soft px-4 py-3 text-xs font-bold text-warning-text">
                      هیچ روش ارسال فعالی در تنظیمات سایت تعریف نشده است.
                    </p>
                  ) : (
                    shippingMethods.map((method) => {
                      const available = isShippingAvailable(method, values);
                      const effectiveCost = getEffectiveShippingCost(method, subtotal);
                      return (
                        <label key={method.id} className={OPTION_CARD}>
                          <input
                            type="radio"
                            name="shipping"
                            className="peer sr-only"
                            value={method.id}
                            disabled={!available}
                            checked={selectedMethod?.id === method.id}
                            onChange={() => setShippingId(method.id)}
                          />
                          <RadioDot />
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="text-sm font-bold text-text-primary">{method.title}</span>
                            <span className="text-[11px] text-text-muted">
                              {[...new Set([method.description, method.eta].filter(Boolean))].join(" · ")}
                            </span>
                            {method.freeShippingThreshold && method.freeShippingThreshold > 0 && effectiveCost > 0 && (
                              <span className="text-[10px] font-bold text-brand-primary">
                                ارسال رایگان برای سفارش‌های بالای {formatPrice(method.freeShippingThreshold)} تومان
                              </span>
                            )}
                            {!available && (
                              <span className="text-[11px] font-bold text-rose-text">
                                {method.allowedCity
                                  ? `فقط برای ${method.allowedProvince ? `${method.allowedProvince}، ` : ""}${method.allowedCity}`
                                  : `فقط برای استان ${method.allowedProvince}`}
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 text-xs font-bold text-brand-primary tabular-nums">
                            {effectiveCost === 0 ? "رایگان" : `${formatPrice(effectiveCost)} تومان`}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </SectionCard>

              <SectionCard step={4} icon={<ShieldCheckIcon className="h-4 w-4" />} title="تأیید موبایل و حساب کاربری">
                {user || otpVerified ? (
                  <div className="flex items-center gap-2 rounded-2xl bg-brand-light/70 px-4 py-3 text-xs font-bold text-brand-dark">
                    <CheckIcon className="h-4 w-4 shrink-0 text-brand-primary" />
                    <span>
                      {user
                        ? `وارد‌شده با حساب ${user.fullName} (${toPersianDigits(user.mobile)}) — نیازی به کد تأیید نیست.`
                        : otpMessage ?? "شماره موبایل شما تأیید شد و حساب کاربری آماده است."}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {existingByMobile && (
                      <p className="rounded-2xl border border-warning-text/20 bg-warning-soft px-4 py-2.5 text-xs font-bold text-warning-text">
                        این شماره قبلاً ثبت شده است؛ با تأیید کد OTP وارد حساب خود می‌شوید و سفارش در پرونده‌ی شما ذخیره خواهد شد.
                      </p>
                    )}

                    {!otpSent ? (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs text-text-muted">
                          برای ساخت حساب یا ورود به پرونده‌ی قبلی، کد تأیید پیامکی به شماره‌ی واردشده ارسال می‌شود.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          isLoading={otpBusy}
                          onClick={handleSendGuestOtp}
                        >
                          ارسال کد تأیید
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        <OtpInput
                          id="guest-checkout-otp"
                          length={OTP_LENGTH}
                          value={otpCode}
                          onChange={setOtpCode}
                          disabled={otpBusy}
                        />
                        {IS_SMS_MOCK_MODE && (
                          <p className="text-[11px] font-bold text-brand-primary">
                            حالت آزمایشی (Mock): کد تأیید {toPersianDigits(MOCK_OTP_CODE)}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-text-muted tabular-nums">
                            {otpRemaining > 0
                              ? `اعتبار: ${toPersianDigits(otpRemaining)} ثانیه`
                              : "کد منقضی شده"}
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              disabled={otpRemaining > 0 || otpBusy}
                              onClick={handleSendGuestOtp}
                            >
                              ارسال مجدد
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              isLoading={otpBusy}
                              onClick={handleVerifyGuestOtp}
                            >
                              تأیید و ادامه
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </SectionCard>

              {IS_LIVE_API && (
                <SectionCard step={5} icon={<CreditCardIcon className="h-4 w-4" />} title="کد تخفیف">
                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      <input
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void handleApplyCoupon();
                          }
                        }}
                        placeholder="کد تخفیف را وارد کنید"
                        aria-label="کد تخفیف"
                        className="h-11 min-w-0 flex-1 rounded-xl border border-border-subtle bg-white px-3 text-sm outline-none focus:border-brand-primary"
                      />
                      <Button
                        type="button"
                        size="sm"
                        isLoading={couponBusy}
                        onClick={handleApplyCoupon}
                      >
                        اعمال کد
                      </Button>
                    </div>
                    {appliedCoupon && (
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="self-start text-[11px] font-bold text-rose-text transition-colors hover:underline"
                      >
                        حذف کد تخفیف «{appliedCoupon}»
                      </button>
                    )}
                    {couponMessage && (
                      <p
                        role="status"
                        className={`text-xs font-bold ${couponOk ? "text-brand-dark" : "text-rose-text"}`}
                      >
                        {couponMessage}
                      </p>
                    )}
                  </div>
                </SectionCard>
              )}

              <SectionCard step={IS_LIVE_API ? 6 : 5} icon={<CreditCardIcon className="h-4 w-4" />} title="روش پرداخت">
                <div role="radiogroup" aria-label="روش پرداخت" className="grid grid-cols-1 gap-2.5">
                  {PAYMENT_GATEWAYS.filter((g) => g.id === "zarinpal").map((gateway) => (
                    <label key={gateway.id} className={cn(OPTION_CARD, "items-center")}>
                      <input
                        type="radio"
                        name="payment-method"
                        className="peer sr-only"
                        value={gateway.id}
                        checked={paymentMethod === "ONLINE" && gatewayId === gateway.id}
                        onChange={() => {
                          setPaymentMethod("ONLINE");
                          setGatewayId(gateway.id);
                        }}
                      />
                      <RadioDot />
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-sm font-bold text-text-primary">
                          پرداخت آنلاین ({gateway.title})
                        </span>
                        <span className="text-[11px] text-text-muted">{gateway.description}</span>
                      </span>
                    </label>
                  ))}
                  {IS_LIVE_API && (
                    <label className={cn(OPTION_CARD, "items-center")}>
                      <input
                        type="radio"
                        name="payment-method"
                        className="peer sr-only"
                        value="wallet"
                        disabled={!user || walletLoading || walletBalance === null || walletInsufficient}
                        checked={paymentMethod === "WALLET"}
                        onChange={() => setPaymentMethod("WALLET")}
                      />
                      <RadioDot />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
                          <WalletIcon className="h-4 w-4 text-brand-primary" />
                          پرداخت با کیف پول
                        </span>
                        <span className="text-[11px] tabular-nums text-text-muted">
                          {!user
                            ? "برای پرداخت با کیف پول ابتدا وارد حساب کاربری شوید."
                            : walletLoading
                              ? "در حال دریافت موجودی کیف پول…"
                              : walletBalance === null
                                ? "موجودی کیف پول در دسترس نیست."
                                : `موجودی کیف پول: ${formatPrice(walletBalance)} تومان`}
                        </span>
                        {user && walletInsufficient && (
                          <span className="text-[11px] font-bold text-rose-text">
                            موجودی کیف پول برای این سفارش کافی نیست.{" "}
                            <Link href="/account/wallet" className="underline">
                              شارژ کیف پول
                            </Link>
                          </span>
                        )}
                      </span>
                    </label>
                  )}
                </div>
              </SectionCard>

              {SHOW_DEV_PANEL && (
                <p className="rounded-2xl border border-dashed border-brand-primary/35 bg-surface-light px-4 py-3 text-xs text-brand-dark">
                  حالت آزمایشی (فقط در توسعه): پس از ثبت سفارش به صفحه‌ی شبیه‌سازی درگاه زرین‌پال هدایت می‌شوید و می‌توانید نتیجه‌ی «موفق / ناموفق / انصراف» را انتخاب کنید.
                </p>
              )}

              {submitError && (
                <p role="alert" className="rounded-2xl bg-rose-soft px-4 py-3 text-xs font-bold text-rose-text">
                  {submitError}
                </p>
              )}

              <Button href="/cart" variant="ghost" size="sm" className="self-start">
                بازگشت به سبد خرید
              </Button>
            </form>

            <CheckoutSummaryCard
              items={items}
              subtotal={displaySubtotal}
              shippingCost={displayShipping}
              discount={displayDiscount}
              isPaying={isPaying}
              className="lg:sticky lg:top-24"
            />
          </div>
        )}
      </main>
    </>
  );
}
