"use client";

import { useState, type FormEvent } from "react";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckIcon,
  HandshakeIcon,
  PhoneIcon,
  UserIcon,
} from "@/components/icons";
import {
  TextAreaField,
  TextField,
} from "@/components/admin/ui/fields";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { useCart } from "@/context/cart-context";
import { useSiteContact } from "@/lib/site-contact";
import { toCanonicalMobile } from "@/lib/mobile";
import { toPersianDigits } from "@/lib/format";
import { smsProvider } from "@/lib/sms/provider";
import { createWholesaleRequest } from "@/lib/wholesale/store";

const COOLDOWN_KEY = "almasakhavan_wholesale_cooldown_v1";
const COOLDOWN_MS = 30_000;

/**
 * Storefront dedicated wholesale request form (`/wholesale` — D05).
 * Feeds directly into `/in-store/wholesale`. Includes honeypot + UI rate-limit.
 * No tiered pricing is shown on the site; the team follows up manually.
 */
export function WholesaleFormContent() {
  const siteContact = useSiteContact();
  const { totalCount } = useCart();

  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [mobile, setMobile] = useState("");
  const [city, setCity] = useState("");
  const [productInterest, setProductInterest] = useState("");
  const [approxQuantity, setApproxQuantity] = useState("");
  const [description, setDescription] = useState("");
  // Hidden honeypot trap for basic bot filtering
  const [honeypot, setHoneypot] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!fullName.trim()) {
      setError("نام و نام خانوادگی الزامی است.");
      return;
    }
    const canonical = toCanonicalMobile(mobile);
    if (!canonical) {
      setError("شماره موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).");
      return;
    }
    if (!city.trim()) {
      setError("نام شهر الزامی است.");
      return;
    }

    // UI rate-limit check
    try {
      const lastSent = Number(window.sessionStorage.getItem(COOLDOWN_KEY) ?? "0");
      const remaining = Math.ceil((COOLDOWN_MS - (Date.now() - lastSent)) / 1000);
      if (lastSent > 0 && remaining > 0) {
        setError(
          `برای جلوگیری از ارسال مکرر، لطفاً ${toPersianDigits(remaining)} ثانیه دیگر دوباره تلاش کنید.`,
        );
        return;
      }
    } catch {
      // Ignore storage errors.
    }

    setError(null);
    setIsSubmitting(true);
    await new Promise((resolve) => window.setTimeout(resolve, 250));

    // Honeypot: pretend success without saving if a bot filled the hidden field
    if (honeypot.trim()) {
      setIsSubmitting(false);
      setSubmitted(true);
      return;
    }

    createWholesaleRequest({
      fullName,
      companyName,
      mobile: canonical,
      city,
      productInterest,
      approxQuantity,
      description,
    });

    await smsProvider.send({
      to: canonical,
      template: "wholesale_request_received",
      variables: {
        name: fullName.trim(),
        city: city.trim(),
        product: productInterest.trim() || "برنج ایرانی",
      },
    });

    try {
      window.sessionStorage.setItem(COOLDOWN_KEY, String(Date.now()));
    } catch {
      // Ignore.
    }

    setIsSubmitting(false);
    setSubmitted(true);
  };

  const resetForm = () => {
    setFullName("");
    setCompanyName("");
    setMobile("");
    setCity("");
    setProductInterest("");
    setApproxQuantity("");
    setDescription("");
    setError(null);
    setSubmitted(false);
  };

  return (
    <>
      <Header activePath="/wholesale" cartCount={totalCount} sticky />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 pt-[96px] pb-16 sm:gap-8 sm:px-6 sm:pt-[116px] sm:pb-24">
        <div className="rounded-[28px] border border-border-subtle bg-gradient-to-l from-brand-surface-from via-brand-dark to-brand-deep px-6 py-8 text-white shadow-card sm:px-10 sm:py-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-brand-light">
            <HandshakeIcon className="h-4 w-4" />
            تأمین مستقیم برای فروشگاه‌ها، رستوران‌ها و سازمان‌ها
          </div>
          <h1 className="mt-4 text-2xl font-bold sm:text-3xl">
            درخواست خرید عمده برنج
          </h1>
          <p className="mt-2 max-w-2xl text-xs leading-7 text-white/85 sm:text-sm">
            برای سفارش‌های عمده، فرم زیر را تکمیل کنید. در وب‌سایت قیمت‌گذاری پلکانی
            جداگانه وجود ندارد؛ همکاران فروش حضوری پس از بررسی درخواست، مستقیماً با شما
            تماس می‌گیرند.
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card sm:p-8">
            {submitted ? (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-light text-brand-primary">
                  <CheckIcon className="h-7 w-7" />
                </span>
                <h2 className="text-lg font-bold text-brand-dark">
                  درخواست شما ثبت شد
                </h2>
                <p className="max-w-md text-xs leading-7 text-text-muted sm:text-sm">
                  همکاران ما در بخش فروش عمده با شما تماس می‌گیرند و جزئیات تأمین و
                  ارسال را هماهنگ خواهند کرد.
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-2.5">
                  <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                    ثبت درخواست جدید
                  </Button>
                  <Button
                    href="/products"
                    size="sm"
                    endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
                  >
                    مشاهده محصولات
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <TextField
                    id="wh-fullname"
                    label="نام و نام خانوادگی"
                    required
                    icon={<UserIcon className="h-4 w-4" />}
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (error) setError(null);
                    }}
                  />

                  <TextField
                    id="wh-company"
                    label="نام فروشگاه / شرکت (اختیاری)"
                    placeholder="مثال: رستوران سنتی نگین"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                  />

                  <TextField
                    id="wh-mobile"
                    label="شماره موبایل"
                    required
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    placeholder="09121234567"
                    icon={<PhoneIcon className="h-4 w-4" />}
                    value={mobile}
                    onChange={(e) => {
                      setMobile(e.target.value);
                      if (error) setError(null);
                    }}
                    className="[&_input]:text-start [&_input]:tabular-nums"
                  />

                  <TextField
                    id="wh-city"
                    label="شهر"
                    required
                    placeholder="مثال: اراک، تهران..."
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      if (error) setError(null);
                    }}
                  />

                  <TextField
                    id="wh-product"
                    label="محصول / وزن مورد نظر"
                    placeholder="مثال: طارم هاشمی ۱۰ کیلویی"
                    value={productInterest}
                    onChange={(e) => setProductInterest(e.target.value)}
                  />

                  <TextField
                    id="wh-quantity"
                    label="مقدار تقریبی (کیسه / کیلوگرم)"
                    placeholder="مثال: ۵۰ کیسه"
                    value={approxQuantity}
                    onChange={(e) => setApproxQuantity(e.target.value)}
                  />

                  <div className="sm:col-span-2">
                    <TextAreaField
                      id="wh-desc"
                      label="توضیحات تکمیلی"
                      rows={4}
                      placeholder="بازه ارسال مدنظر، تکرار خرید یا نکات مهم..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                </div>

                {/* Hidden Honeypot field against simple spam bots */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="wh-website">وب‌سایت</label>
                  <input
                    id="wh-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl border border-rose-text/20 bg-rose-soft px-4 py-3 text-xs font-bold text-rose-text"
                  >
                    <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="pt-1">
                  <Button
                    type="submit"
                    size="lg"
                    isLoading={isSubmitting}
                    endIcon={<ArrowLeftIcon className="h-4 w-4" />}
                  >
                    ثبت درخواست خرید عمده
                  </Button>
                </div>
              </form>
            )}
          </section>

          <aside className="flex flex-col gap-4 rounded-[24px] border border-border-subtle bg-surface-light/70 p-6 shadow-card">
            <h2 className="text-sm font-bold text-brand-dark">
              راهنمای ثبت درخواست عمده
            </h2>
            <ul className="flex flex-col gap-2.5 text-xs leading-6 text-text-secondary">
              <li>• درخواست شما مستقیماً در پنل فروش حضوری ثبت می‌شود.</li>
              <li>• کارشناسان ما بر اساس موجودی روز انبار مشترک با شما تماس می‌گیرند.</li>
              <li>• ارسال بار به سراسر کشور با هماهنگی تلفنی انجام می‌گردد.</li>
            </ul>
            <div className="border-t border-border-subtle pt-4 text-xs text-text-muted">
              <p>تماس مستقیم دفتر فروش:</p>
              <a
                href={siteContact.phoneHref}
                className="mt-1 inline-flex items-center gap-1.5 font-bold text-brand-dark hover:text-brand-primary"
              >
                <PhoneIcon className="h-4 w-4" />
                {siteContact.phoneDisplay}
              </a>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </>
  );
}
