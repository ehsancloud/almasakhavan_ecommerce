"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  BoxIcon,
  CheckIcon,
  HandshakeIcon,
  PhoneIcon,
  ScaleIcon,
  ShieldCheckIcon,
  TruckIcon,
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
import { IS_LIVE_API } from "@/config/env";
import {
  CATALOG_PRODUCTS,
  formatWeight,
  getPricingForWeight,
  type CatalogProduct,
} from "@/data/products";
import { apiRequest } from "@/api/client";
import { fetchLiveProducts } from "@/lib/live-api";
import { liveSubmitWholesale } from "@/lib/live-mutations";
import { useSiteContact } from "@/lib/site-contact";
import { toCanonicalMobile } from "@/lib/mobile";
import { formatPrice, toPersianDigits } from "@/lib/format";
import { smsProvider } from "@/lib/sms/provider";
import {
  createWholesaleRequest,
  readWholesaleRequests,
  writeWholesaleRequests,
} from "@/lib/wholesale/store";

const COOLDOWN_KEY = "almasakhavan_wholesale_cooldown_v1";
const COOLDOWN_MS = 30_000;

/**
 * Minimum-quantity *guidance* only. There is no wholesale minimum or tiered
 * price defined in the backend/settings today, so this is a labelled
 * assumption (10 bags of the largest pack) to help buyers size an inquiry —
 * the final quantity/price is agreed by phone, as the copy states.
 */
const GUIDANCE_MIN_BAGS = 10;

const STATIC_CONDITIONS: { title: string; body: string }[] = [
  {
    title: "ثبت درخواست و تماس کارشناس",
    body: "درخواست شما در پنل فروش عمده ثبت می‌شود و کارشناسان بر اساس موجودی روز انبار با شما تماس می‌گیرند.",
  },
  {
    title: "قیمت و تسویه",
    body: "قیمت عمده بر اساس نوع برنج، وزن بسته‌بندی و مقدار سفارش در تماس تلفنی قطعی می‌شود؛ قیمت‌های این صفحه قیمت روز فروشگاه‌اند و مبنای مذاکره‌اند، نه قیمت نهایی عمده.",
  },
  {
    title: "ارسال به سراسر کشور",
    body: "ارسال بار برای فروشگاه‌ها، رستوران‌ها و سازمان‌ها با هماهنگی تلفنی انجام می‌شود و هزینه و زمان ارسال پیش از ثبت سفارش اعلام می‌گردد.",
  },
  {
    title: "تضمین کیفیت",
    body: "محصولات با همان تضمین کیفیت فروشگاه عرضه می‌شوند و در صورت مغایرت، پشتیبانی الماس اخوان پاسخ‌گوست.",
  },
];

interface VariantRow {
  weight: number;
  price: number;
  stock: number | null;
}

function variantRows(product: CatalogProduct): VariantRow[] {
  if (product.variants?.length) {
    return [...product.variants]
      .sort((a, b) => a.weight - b.weight)
      .map((v) => ({ weight: v.weight, price: v.price, stock: v.stock }));
  }
  return [...product.weights]
    .sort((a, b) => a - b)
    .map((weight) => ({
      weight,
      price: getPricingForWeight(product, weight).price,
      stock: null,
    }));
}

function guidanceFor(product: CatalogProduct): string {
  const rows = variantRows(product);
  const largest = rows[rows.length - 1];
  if (!largest) return "";
  const totalKg = (largest.weight * GUIDANCE_MIN_BAGS) / 1000;
  return `راهنمای تقریبی شروع: ${toPersianDigits(GUIDANCE_MIN_BAGS)} کیسه ${formatWeight(largest.weight)} (معادل ${toPersianDigits(totalKg)} کیلوگرم)`;
}

/**
 * Storefront wholesale page (`/wholesale`).
 * Live mode: products/variants/prices/stock come from the backend catalog,
 * conditions come from site settings / page blocks when present, and the
 * inquiry form POSTs to the wholesale-leads API — success is only shown
 * after the API confirms, failures keep the form data for retry.
 * Mock mode keeps the previous local-store behaviour and sample catalog.
 */
export function WholesaleFormContent() {
  const siteContact = useSiteContact();
  const { totalCount } = useCart();
  const formRef = useRef<HTMLElement | null>(null);

  const [liveProducts, setLiveProducts] = useState<CatalogProduct[] | null>(null);
  const [liveLoadFailed, setLiveLoadFailed] = useState(false);
  const [conditions, setConditions] = useState(STATIC_CONDITIONS);

  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveProducts()
      .then((products) => {
        if (!cancelled) setLiveProducts(products);
      })
      .catch(() => {
        if (!cancelled) setLiveLoadFailed(true);
      });

    // Conditions: page blocks for `wholesale` win, then wholesale settings
    // keys, then the static copy above. All failures keep the static copy.
    (async () => {
      try {
        const page = await apiRequest<{
          blocks?: { title?: string | null; body?: string | null }[];
        }>("/api/v1/pages/wholesale");
        const blocks = (page.blocks ?? []).filter((b) => b.title || b.body);
        if (!cancelled && blocks.length) {
          setConditions(
            blocks.map((b) => ({ title: b.title ?? "شرایط خرید عمده", body: b.body ?? "" })),
          );
          return;
        }
      } catch {
        // No wholesale page blocks yet — try settings, then static copy.
      }
      try {
        const settings = await apiRequest<Record<string, unknown>>("/api/v1/settings/site");
        const raw =
          settings["wholesale.conditions"] ??
          settings.wholesaleConditions ??
          settings["wholesale.note"];
        const items = Array.isArray(raw)
          ? raw.filter((v): v is string => typeof v === "string" && Boolean(v.trim()))
          : typeof raw === "string" && raw.trim()
            ? raw.split(/\n+/).map((s) => s.trim()).filter(Boolean)
            : [];
        if (!cancelled && items.length) {
          setConditions(items.map((body) => ({ title: "شرایط خرید عمده", body })));
        }
      } catch {
        // Keep static conditions.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const liveLoading = IS_LIVE_API && liveProducts === null && !liveLoadFailed;
  const products = useMemo<CatalogProduct[]>(() => {
    if (IS_LIVE_API && !liveLoadFailed) return liveProducts ?? [];
    return liveProducts ?? CATALOG_PRODUCTS;
  }, [liveProducts, liveLoadFailed]);

  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [mobile, setMobile] = useState("");
  const [city, setCity] = useState("");
  const [productInterest, setProductInterest] = useState("");
  const [approxQuantity, setApproxQuantity] = useState("");
  const [description, setDescription] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const preselect = (product: CatalogProduct, weight?: number) => {
    const rows = variantRows(product);
    const chosen = weight ?? rows[rows.length - 1]?.weight;
    setProductInterest(
      chosen ? `${product.title} (${formatWeight(chosen)})` : product.title,
    );
    if (!approxQuantity.trim()) {
      setApproxQuantity(`${toPersianDigits(GUIDANCE_MIN_BAGS)} کیسه`);
    }
    setError(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Deep link support: /wholesale?product=<slug> preselects that product.
  useEffect(() => {
    if (!products.length || productInterest) return;
    const slug = new URLSearchParams(window.location.search).get("product");
    const match = slug ? products.find((p) => p.id === slug) : undefined;
    if (!match) return;
    const rows = variantRows(match);
    const largest = rows[rows.length - 1];
    const timer = window.setTimeout(() => {
      setProductInterest(
        largest ? `${match.title} (${formatWeight(largest.weight)})` : match.title,
      );
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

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

    // Honeypot: pretend success without saving if a bot filled the hidden field.
    if (honeypot.trim()) {
      setIsSubmitting(false);
      setSubmittedRef("ok");
      return;
    }

    const input = {
      fullName,
      companyName,
      mobile: canonical,
      city,
      productInterest,
      approxQuantity,
      description,
    };

    try {
      let reference: string;
      if (IS_LIVE_API) {
        // Await the real wholesale-leads API; only then show success.
        const created = await liveSubmitWholesale(input);
        reference = created.id;
        // Mirror into the local store so the in-store panel list stays in sync.
        writeWholesaleRequests([
          created,
          ...readWholesaleRequests().filter((item) => item.id !== created.id),
        ]);
      } else {
        reference = createWholesaleRequest(input).id;
      }

      // Confirmation SMS is best-effort: the lead is already saved, so an
      // SMS failure must not turn a successful submission into an error.
      try {
        await smsProvider.send({
          to: canonical,
          template: "wholesale_request_received",
          variables: {
            name: fullName.trim(),
            city: city.trim(),
            product: productInterest.trim() || "برنج ایرانی",
          },
        });
      } catch {
        // Ignore — lead registration already succeeded.
      }

      try {
        window.sessionStorage.setItem(COOLDOWN_KEY, String(Date.now()));
      } catch {
        // Ignore.
      }
      setSubmittedRef(reference);
    } catch (submitError) {
      const message =
        submitError instanceof Error && submitError.message
          ? submitError.message
          : "ثبت درخواست انجام نشد. لطفاً دوباره تلاش کنید یا با دفتر فروش تماس بگیرید.";
      setError(`ثبت درخواست ناموفق بود: ${message} اطلاعات فرم حفظ شده است؛ می‌توانید دوباره ارسال کنید.`);
    } finally {
      setIsSubmitting(false);
    }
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
    setSubmittedRef(null);
  };

  return (
    <>
      <Header activePath="/wholesale" cartCount={totalCount} sticky />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pt-[96px] pb-16 sm:gap-8 sm:px-6 sm:pt-[116px] sm:pb-24">
        <div className="rounded-[28px] border border-border-subtle bg-gradient-to-l from-brand-surface-from via-brand-dark to-brand-deep px-6 py-8 text-white shadow-card sm:px-10 sm:py-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-brand-light">
            <HandshakeIcon className="h-4 w-4" />
            تأمین مستقیم برای فروشگاه‌ها، رستوران‌ها و سازمان‌ها
          </div>
          <h1 className="mt-4 text-2xl font-bold sm:text-3xl">
            درخواست خرید عمده برنج
          </h1>
          <p className="mt-2 max-w-2xl text-xs leading-7 text-white/85 sm:text-sm">
            محصولات و بسته‌بندی‌های قابل تأمین را ببینید، محصول مورد نظر را
            انتخاب کنید و فرم درخواست را تکمیل نمایید. قیمت نهایی عمده بر اساس
            مقدار سفارش در تماس کارشناسان فروش قطعی می‌شود.
          </p>
        </div>

        {/* ---- Products available for wholesale ---- */}
        <section aria-labelledby="wholesale-products" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="wholesale-products" className="text-base font-bold text-brand-dark sm:text-lg">
              محصولات قابل تأمین عمده
            </h2>
            <p className="text-[11px] leading-5 text-text-muted sm:text-xs">
              حداقل سفارش رسمی در سایت تعریف نشده است؛ «راهنمای تقریبی شروع» زیر
              فقط برای برآورد مقدار است و شرایط نهایی تلفنی توافق می‌شود.
            </p>
          </div>

          {liveLoadFailed && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-rose-text/20 bg-rose-soft px-4 py-3 text-xs font-bold text-rose-text"
            >
              <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                دریافت فهرست زنده محصولات ممکن نشد؛ فهرست نمونه نمایش داده
                می‌شود. فرم درخواست همچنان قابل ثبت است.
              </span>
            </div>
          )}

          {liveLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-64 animate-pulse rounded-[24px] border border-border-subtle bg-surface-light/70"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <p className="rounded-[24px] border border-border-subtle bg-surface-card p-6 text-xs leading-6 text-text-muted shadow-card sm:text-sm">
              در حال حاضر محصول فعالی برای نمایش وجود ندارد؛ درخواست خود را در
              فرم زیر ثبت کنید تا کارشناسان با شما تماس بگیرند.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => {
                const rows = variantRows(product);
                const selected = productInterest.startsWith(product.title);
                return (
                  <article
                    key={product.id}
                    className={`flex flex-col gap-3 rounded-[24px] border bg-surface-card p-5 shadow-card ${
                      selected ? "border-brand-primary" : "border-border-subtle"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-surface-light">
                        <Image
                          src={product.image}
                          alt={product.title}
                          fill
                          sizes="64px"
                          className="object-contain"
                        />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-brand-dark">
                          <Link href={product.href} className="hover:text-brand-primary">
                            {product.title}
                          </Link>
                        </h3>
                        <p className="mt-0.5 text-[11px] leading-5 text-text-muted">
                          {product.subtitle} · {product.origin}
                        </p>
                        {product.badge && (
                          <span className="mt-1 inline-flex rounded-full bg-brand-light px-2 py-0.5 text-[10px] font-bold text-brand-primary">
                            {product.badge.label}
                          </span>
                        )}
                      </div>
                    </div>

                    <ul className="flex flex-col divide-y divide-border-subtle rounded-2xl bg-surface-light/70 px-3 py-1 text-xs">
                      {rows.map((row) => (
                        <li key={row.weight} className="flex items-center justify-between gap-2 py-2">
                          <button
                            type="button"
                            onClick={() => preselect(product, row.weight)}
                            className="inline-flex items-center gap-1 font-bold text-brand-dark hover:text-brand-primary"
                            title="انتخاب این بسته‌بندی در فرم درخواست"
                          >
                            <ScaleIcon className="h-3.5 w-3.5" />
                            {formatWeight(row.weight)}
                          </button>
                          <span className="text-text-secondary">
                            {formatPrice(row.price)} تومان
                            <span className="text-text-muted">
                              {" "}
                              (کیلویی {formatPrice(Math.round(row.price / (row.weight / 1000)))} تومان)
                            </span>
                          </span>
                          {row.stock !== null && (
                            <span
                              className={
                                row.stock > 0
                                  ? "font-bold text-brand-primary"
                                  : "font-bold text-rose-text"
                              }
                            >
                              {row.stock > 0
                                ? `موجودی ${toPersianDigits(row.stock)} کیسه`
                                : "ناموجود"}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>

                    <p className="inline-flex items-center gap-1.5 text-[11px] leading-5 text-text-muted">
                      <BoxIcon className="h-3.5 w-3.5 shrink-0" />
                      {guidanceFor(product)}
                    </p>

                    <div className="mt-auto flex flex-wrap gap-2">
                      <Button type="button" size="sm" onClick={() => preselect(product)}>
                        درخواست این محصول
                      </Button>
                      <Button href={product.href} variant="outline" size="sm">
                        جزئیات محصول
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* ---- Conditions ---- */}
        <section
          aria-labelledby="wholesale-conditions"
          className="rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card sm:p-8"
        >
          <h2 id="wholesale-conditions" className="inline-flex items-center gap-2 text-base font-bold text-brand-dark">
            <ShieldCheckIcon className="h-5 w-5 text-brand-primary" />
            شرایط خرید عمده
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {conditions.map((condition, index) => (
              <div key={`${condition.title}-${index}`} className="rounded-2xl bg-surface-light/70 p-4">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-dark sm:text-sm">
                  {index === 2 ? (
                    <TruckIcon className="h-4 w-4 text-brand-primary" />
                  ) : (
                    <CheckIcon className="h-4 w-4 text-brand-primary" />
                  )}
                  {condition.title}
                </h3>
                {condition.body && (
                  <p className="mt-1.5 text-xs leading-6 text-text-secondary">{condition.body}</p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* ---- Inquiry form ---- */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section
            ref={formRef}
            id="wholesale-form"
            className="scroll-mt-28 rounded-[24px] border border-border-subtle bg-surface-card p-6 shadow-card sm:p-8"
          >
            {submittedRef ? (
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
                  {submittedRef !== "ok" && (
                    <>
                      {" "}
                      کد پیگیری درخواست:{" "}
                      <span dir="ltr" className="font-bold text-brand-dark">
                        {submittedRef.slice(0, 8)}
                      </span>
                    </>
                  )}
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
                <h2 className="text-base font-bold text-brand-dark">فرم درخواست خرید عمده</h2>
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

                  <div>
                    <TextField
                      id="wh-product"
                      label="محصول / وزن مورد نظر"
                      placeholder="مثال: طارم هاشمی ۱۰ کیلویی"
                      list="wh-product-options"
                      value={productInterest}
                      onChange={(e) => setProductInterest(e.target.value)}
                    />
                    <datalist id="wh-product-options">
                      {products.flatMap((product) =>
                        variantRows(product).map((row) => (
                          <option
                            key={`${product.id}-${row.weight}`}
                            value={`${product.title} (${formatWeight(row.weight)})`}
                          />
                        )),
                      )}
                    </datalist>
                  </div>

                  <TextField
                    id="wh-quantity"
                    label="مقدار تقریبی (کیسه / کیلوگرم)"
                    placeholder={`مثال: ${toPersianDigits(GUIDANCE_MIN_BAGS)} کیسه`}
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
              <li>
                • راهنمای تقریبی مقدار شروع مذاکره {toPersianDigits(GUIDANCE_MIN_BAGS)}{" "}
                کیسه از بزرگ‌ترین بسته‌بندی است؛ مقدار کمتر هم قابل بررسی است.
              </li>
            </ul>
            {!siteContact.phoneIsPlaceholder && (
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
            )}
          </aside>
        </div>
      </main>

      <Footer />
    </>
  );
}
