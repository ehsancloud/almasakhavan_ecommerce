"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { CheckIcon, ChevronLeftIcon, StarIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  QUALITY_OPTIONS,
  RICE_TYPE_OPTIONS,
  formatWeight,
  getProductFaqs,
  isRiceCategory,
  type CatalogProduct,
} from "@/data/products";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import {
  hasVerifiedPurchase,
  submitPendingReview,
  useProductReviews,
} from "@/lib/reviews/store";
import { cn } from "@/lib/cn";
import { toPersianDigits } from "@/lib/format";
import { IS_LIVE_API } from "@/config/env";
import { apiRequest } from "@/api/client";

export type ProductDetailTabKey = "description" | "specs" | "reviews" | "faq";

export interface ProductDetailTabsProps {
  product: CatalogProduct;
  activeTab: ProductDetailTabKey;
  onTabChange: (tab: ProductDetailTabKey) => void;
  className?: string;
}

/**
 * Tabbed product information panel: description, product features, interactive reviews, and FAQs.
 */
export function ProductDetailTabs({
  product,
  activeTab,
  onTabChange,
  className,
}: ProductDetailTabsProps) {
  const { user } = useAuth();
  const { reviews: allReviews } = useProductReviews();
  const approvedReviews = IS_LIVE_API
    ? (product.liveReviews ?? []).map((r) => ({
        id: r.id,
        productId: product.id,
        productName: product.title,
        customerMobile: "",
        authorName: r.authorName,
        rating: r.rating,
        comment: r.comment,
        status: "approved" as const,
        adminReply: undefined,
        createdAt: r.createdAt,
      }))
    : allReviews.filter(
        (r) => r.status === "approved" && r.productId === product.id,
      );
  // Header and tab badge share the API count in live mode.
  const reviewCount = IS_LIVE_API ? product.reviewCount : approvedReviews.length;
  // Live: backend decides (delivered/completed order). localStorage orders
  // from another account/install on this device must never unlock the form.
  // Mock: local verified-purchase check, same delivered/completed rule.
  const [liveEligibility, setLiveEligibility] = useState<{
    canReview: boolean;
    reason: string;
  } | null>(null);
  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    apiRequest<{ canReview: boolean; reason: string }>(
      `/api/v1/products/${encodeURIComponent(product.id)}/reviews/eligibility`,
    )
      .then((res) => { if (!cancelled) setLiveEligibility(res); })
      .catch(() => { if (!cancelled) setLiveEligibility({ canReview: false, reason: "NOT_PURCHASED" }); });
    return () => { cancelled = true; };
  }, [product.id, user?.id]);
  const canSubmitReview = IS_LIVE_API
    ? Boolean(liveEligibility?.canReview)
    : Boolean(user && hasVerifiedPurchase(user.mobile, product.id));
  const reviewBlockReason = !user
    ? "برای ثبت نظر ابتدا وارد حساب کاربری شوید. فقط خریداران این محصول می‌توانند نظر ثبت کنند."
    : liveEligibility?.reason === "ALREADY_REVIEWED"
      ? "شما قبلاً برای این محصول نظر ثبت کرده‌اید."
      : "فقط خریداران این محصول می‌توانند نظر ثبت کنند. پس از تحویل سفارش، امکان ثبت نظر فعال می‌شود.";

  const [commentText, setCommentText] = useState("");
  const [ratingValue, setRatingValue] = useState(5);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const categoryLabel =
    RICE_TYPE_OPTIONS.find((item) => item.value === product.category)?.label ??
    product.category;
  const qualityLabel =
    QUALITY_OPTIONS.find((item) => item.value === product.quality)?.label ??
    product.quality;
  const isRice = isRiceCategory(product.category);
  // سوالات متداول are admin-manual per product. Live/admin products carry
  // faqs (possibly empty -> tab hidden, no hardcoded copy); only the mock
  // catalog (faqs undefined) keeps the legacy category FAQs.
  const productFaqs = (product.faqs ?? (IS_LIVE_API ? [] : getProductFaqs(product.category)))
    .filter((row) => row.question.trim() && row.answer.trim());
  const showFaqTab = productFaqs.length > 0;
  const effectiveTab: ProductDetailTabKey =
    activeTab === "faq" && !showFaqTab ? "description" : activeTab;

  // ویژگی‌ها: admin-defined rows win. Live products with no custom rows
  // show only factual derived rows (category/quality/pack titles) — never
  // invented rice copy. Mock catalog products keep the legacy full table.
  const customAttributes = (product.attributes ?? []).filter(
    (row) => row.key.trim() && row.value.trim(),
  );
  const packTitles =
    product.variants && product.variants.length > 0
      ? [...new Set(product.variants.map((v) => v.weightLabel ?? formatWeight(v.weight)))]
      : [...new Set(product.weights.map((w) => formatWeight(w)))];
  const derivedSpecsRows = [
    {
      label: isRice ? "نوع برنج" : "دسته‌بندی محصول",
      value: isRice
        ? `برنج ${categoryLabel} اصیل ایرانی`
        : `${categoryLabel} درجه ${qualityLabel}`,
    },
    { label: "درجه کیفیت", value: qualityLabel },
    {
      label: isRice ? "منطقه کشت" : "منطقه تولید",
      value: product.origin,
    },
    {
      label: "اوزان بسته‌بندی موجود",
      value: packTitles.join("، "),
    },
    {
      label: "نوع بسته‌بندی",
      value: product.processingNote
        ? "بسته‌بندی بهداشتی و محافظ رطوبت و نور"
        : "کیسه پارچه‌ای و پاکت زیپ‌دار بهداشتی",
    },
    {
      label: "روش فرآوری",
      value:
        product.processingNote ??
        "بوجاری و سورتینگ لیزری تمام‌اتوماتیک",
    },
    {
      label: "ضمانت",
      value: "تضمین کیفیت و بازگشت وجه الماس اخوان",
    },
  ];
  const specsRows =
    customAttributes.length > 0
      ? [
          ...customAttributes.map((row) => ({ label: row.key, value: row.value })),
          { label: "اوزان بسته‌بندی موجود", value: packTitles.join("، ") },
        ]
      : IS_LIVE_API
        ? [
            {
              label: "دسته‌بندی محصول",
              value: categoryLabel,
            },
            { label: "درجه کیفیت", value: qualityLabel },
            {
              label: "اوزان بسته‌بندی موجود",
              value: packTitles.join("، "),
            },
          ]
        : derivedSpecsRows;

  // Description tab: admin long text (paragraphs preserved) wins; live
  // products never get the hardcoded rice paragraph/picture appended.
  const descriptionParagraphs = (product.longDescription?.trim()
    ? product.longDescription
    : product.description
  )
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const descriptionImage = product.descriptionImage || product.image;

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canSubmitReview || reviewSubmitting) return;
    const comment = commentText.trim();
    if (!comment) return;
    setReviewError("");
    if (IS_LIVE_API) {
      // Await the server: a 403 (not a verified buyer) must surface, not
      // fake a local success.
      setReviewSubmitting(true);
      try {
        await apiRequest("/api/v1/reviews", {
          method: "POST",
          body: { productId: product.id, rating: ratingValue, comment },
        });
      } catch (err) {
        setReviewError(err instanceof Error ? err.message : "ثبت نظر ناموفق بود.");
        setReviewSubmitting(false);
        return;
      }
      setReviewSubmitting(false);
      setCommentText("");
      setRatingValue(5);
      setReviewSubmitted(true);
      setLiveEligibility({ canReview: false, reason: "ALREADY_REVIEWED" });
      return;
    }
    submitPendingReview({
      productId: product.id,
      productName: product.title,
      customerMobile: user.mobile,
      authorName: user.fullName,
      rating: ratingValue,
      comment,
    });

    setCommentText("");
    setRatingValue(5);
    setReviewSubmitted(true);
  };

  const tabs: { key: ProductDetailTabKey; label: string; count?: number }[] = [
    { key: "description", label: "توضیحات محصول" },
    { key: "specs", label: "ویژگی‌ها" },
    { key: "reviews", label: "نظرات کاربران", count: reviewCount },
    ...(showFaqTab
      ? [{ key: "faq" as const, label: "سوالات متداول", count: productFaqs.length }]
      : []),
  ];

  return (
    <section
      className={cn(
        "overflow-hidden rounded-[26px] border border-border-subtle bg-white shadow-card",
        className,
      )}
    >
      {/* Tab Navigation Bar */}
      <div
        role="tablist"
        aria-label="اطلاعات تکمیلی محصول"
        className="flex items-center gap-5 sm:gap-10 overflow-x-auto border-b border-border-subtle px-5 sm:px-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((tab) => {
          const isActive = effectiveTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.key)}
              className={cn(
                "relative flex items-center gap-1.5 whitespace-nowrap py-4 text-xs sm:text-sm transition-colors cursor-pointer",
                isActive
                  ? "font-bold text-brand-dark"
                  : "text-text-muted hover:text-text-primary",
              )}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="rounded-full bg-surface-light px-2 py-0.5 text-[11px] font-bold text-brand-primary tabular-nums">
                  {toPersianDigits(tab.count)}
                </span>
              )}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-brand-primary"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="p-5 sm:p-7">
        {effectiveTab === "description" && (
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="flex flex-col gap-3.5 lg:col-span-7">
              <h2 className="text-base sm:text-lg font-bold text-brand-dark">
                معرفی {product.title}
              </h2>

              {descriptionParagraphs.length > 0 ? (
                descriptionParagraphs.map((paragraph, index) => (
                  <p
                    key={index}
                    className="whitespace-pre-line text-xs sm:text-sm text-text-muted leading-loose"
                  >
                    {paragraph}
                  </p>
                ))
              ) : (
                <p className="text-xs sm:text-sm text-text-muted leading-loose">
                  توضیحی برای این محصول ثبت نشده است.
                </p>
              )}

              {!IS_LIVE_API && !product.longDescription && (
                <p className="text-xs sm:text-sm text-text-muted leading-loose">
                  {isRice
                    ? "این برنج با عطر فوق‌العاده و دانه‌های بلند، پس از پخت قد کشیده و ظاهر بسیار زیبایی دارد و برای مصرف روزانه خانواده و مجالس رسمی انتخابی مطمئن است."
                    : "این محصول با کیفیت اصیل و فرآوری بهداشتی عرضه می‌شود و انتخابی مطمئن برای سفره‌های روزانه، دورهمی‌ها و هدیه‌های خاص شماست."}
                </p>
              )}

              {product.highlights.length > 0 && customAttributes.length === 0 && (
                <ul className="mt-1 flex flex-col gap-2.5">
                  {product.highlights.map((highlight) => (
                    <li
                      key={highlight}
                      className="flex items-center gap-2 text-xs sm:text-sm font-bold text-text-primary"
                    >
                      <CheckIcon className="h-4 w-4 text-brand-primary shrink-0" />
                      <span>{highlight}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="lg:col-span-5">
              <div className="relative aspect-[1259/768] w-full overflow-hidden rounded-[20px] bg-surface-light shadow-xs">
                <Image
                  src={
                    !IS_LIVE_API && !product.descriptionImage && isRice
                      ? "/صفحه محصول تکیپ (1).jpeg"
                      : descriptionImage
                  }
                  alt={`جزئیات ${product.title}`}
                  fill
                  sizes="(max-width: 1024px) 100vw, 480px"
                  className={
                    product.descriptionImage
                      ? "object-cover"
                      : "object-contain p-6 mix-blend-multiply"
                  }
                />
              </div>
            </div>
          </div>
        )}

        {effectiveTab === "specs" && (
          <div className="overflow-hidden rounded-2xl border border-border-subtle">
            {specsRows.map((row, index) => (
              <div
                key={`${row.label}-${index}`}
                className={cn(
                  "grid grid-cols-1 gap-1 px-4 py-3 text-xs sm:grid-cols-[200px_1fr] sm:gap-4 sm:px-5 sm:text-sm",
                  index % 2 === 0 ? "bg-background/60" : "bg-white",
                )}
              >
                <span className="font-bold text-brand-dark">{row.label}</span>
                <span className="text-text-primary">{row.value}</span>
              </div>
            ))}
          </div>
        )}

        {effectiveTab === "reviews" && (
          <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
            <div className="flex flex-col gap-3.5 lg:col-span-7">
              {approvedReviews.length === 0 ? (
                <p className="rounded-2xl border border-border-subtle bg-background/55 px-4 py-8 text-center text-xs text-text-muted">
                  هنوز نظر تأییدشده‌ای برای این محصول ثبت نشده است.
                </p>
              ) : (
                approvedReviews.map((review) => (
                  <article
                    key={review.id}
                    className="rounded-2xl border border-border-subtle bg-background/55 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-bold text-brand-dark">
                          {review.authorName}
                        </span>
                        <span className="rounded-full bg-brand-light px-2 py-0.5 text-[10px] font-bold text-brand-dark">
                          خریدار محصول
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5 text-amber-400">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <StarIcon
                            key={idx}
                            filled={idx < review.rating}
                            className="h-3.5 w-3.5"
                          />
                        ))}
                      </div>
                    </div>
                    <p className="mt-2 text-xs sm:text-sm text-text-primary/85 leading-relaxed">
                      {review.comment}
                    </p>
                    {review.adminReply && (
                      <div className="mt-3 rounded-xl border border-brand-primary/15 bg-brand-light/50 px-3.5 py-2.5 text-xs text-brand-dark">
                        <strong className="font-bold">پاسخ الماس اخوان:</strong>{" "}
                        {review.adminReply}
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>

            <div className="flex flex-col gap-3.5 rounded-2xl border border-brand-primary/12 bg-surface-light/65 p-4 sm:p-5 lg:col-span-5 self-start">
              <h3 className="text-sm sm:text-base font-bold text-brand-dark">
                ثبت نظر جدید
              </h3>

              {!canSubmitReview ? (
                <div className="flex flex-col gap-3 text-xs leading-6 text-text-muted">
                  <p className="rounded-xl bg-warning-soft px-3.5 py-2.5 font-bold text-warning-text">
                    {IS_LIVE_API && user && !liveEligibility
                      ? "در حال بررسی امکان ثبت نظر…"
                      : reviewBlockReason}
                  </p>
                  {!user && (
                    <Link
                      href="/login"
                      className="inline-flex h-9 items-center justify-center rounded-full bg-brand-primary px-4 text-xs font-bold text-white hover:bg-brand-dark"
                    >
                      ورود به حساب کاربری
                    </Link>
                  )}
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} className="flex flex-col gap-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-text-primary">
                      امتیاز شما:
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`امتیاز ${star} از ۵`}
                          onClick={() => setRatingValue(star)}
                          className="cursor-pointer p-0.5 text-amber-400 transition-transform hover:scale-110"
                        >
                          <StarIcon filled={star <= ratingValue} className="h-5 w-5" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    required
                    value={commentText}
                    onChange={(e) => {
                      setCommentText(e.target.value);
                      if (reviewSubmitted) setReviewSubmitted(false);
                    }}
                    placeholder="تجربه خود از عطر و پخت این محصول را بنویسید..."
                    className="rounded-xl border border-border-subtle bg-white p-3.5 text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:border-brand-primary focus:outline-none resize-none"
                  />

                  {reviewError && (
                    <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-xs font-bold text-red-700">
                      {reviewError}
                    </p>
                  )}
                  <Button type="submit" variant="primary" size="sm" fullWidth disabled={reviewSubmitting}>
                    {reviewSubmitting ? "در حال ثبت…" : "ثبت دیدگاه"}
                  </Button>

                  {reviewSubmitted && (
                    <p className="rounded-xl bg-brand-light px-3 py-2 text-center text-xs font-bold text-brand-dark">
                      نظر شما پس از تأیید نمایش داده می‌شود.
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>
        )}

        {effectiveTab === "faq" && (
          <div className="flex flex-col gap-3">
            {productFaqs.map((item, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={item.question}
                  className="overflow-hidden rounded-2xl border border-border-subtle bg-background/50"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-start text-xs sm:text-sm font-bold text-brand-dark cursor-pointer hover:bg-surface-light/60"
                  >
                    <span>{item.question}</span>
                    <ChevronLeftIcon
                      className={cn(
                        "h-4 w-4 shrink-0 text-brand-primary transition-transform duration-200",
                        isOpen ? "-rotate-90" : "rotate-0",
                      )}
                    />
                  </button>

                  {isOpen && (
                    <p className="whitespace-pre-line border-t border-border-subtle bg-white px-4 py-3.5 text-xs sm:text-sm text-text-muted leading-relaxed">
                      {item.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
