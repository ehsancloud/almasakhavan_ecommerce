"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BlogCard } from "@/components/blog/blog-card";
import {
  ArrowLeftIcon,
  BookOpenIcon,
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  LeafIcon,
  ShareIcon,
  SproutIcon,
} from "@/components/icons";
import { Header } from "@/components/layout/header";
import { Badge } from "@/components/ui/badge";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import { SectionHeading } from "@/components/ui/section-heading";
import { useCart } from "@/context/cart-context";
import {
  BLOG_POSTS,
  getBlogCategoryLabel,
  type BlogPost,
} from "@/data/blog";
import { CATALOG_PRODUCTS } from "@/data/products";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveBlogPost, fetchLiveBlogPosts } from "@/lib/live-mutations";
import { fetchLiveProducts } from "@/lib/live-api";
import type { CatalogProduct } from "@/data/products";
import { toPersianDigits } from "@/lib/format";

export interface BlogPostContentProps {
  post: BlogPost;
  /** Related articles from the API (live mode); fixture-derived when absent in mock. */
  relatedPosts?: BlogPost[];
}

/**
 * Full SEO-friendly blog article view with Table of Contents, FAQs, related products, and prev/next navigation.
 */
export function BlogPostContent({
  post: initialPost,
  relatedPosts: relatedPostsProp,
}: BlogPostContentProps) {
  const [livePost, setLivePost] = useState<BlogPost | null>(null);
  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveBlogPost(initialPost.slug)
      .then((found) => {
        if (!cancelled && found) setLivePost(found);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialPost.slug]);
  const post = livePost ?? initialPost;
  const [liveRelated, setLiveRelated] = useState<BlogPost[] | null>(null);
  const [liveRelatedProducts, setLiveRelatedProducts] = useState<
    CatalogProduct[] | null
  >(null);
  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    if (!relatedPostsProp) {
      fetchLiveBlogPosts()
        .then((posts) => {
          if (cancelled) return;
          setLiveRelated(
            [
              ...posts.filter(
                (item) =>
                  item.slug !== initialPost.slug &&
                  item.category === initialPost.category,
              ),
              ...posts.filter(
                (item) =>
                  item.slug !== initialPost.slug &&
                  item.category !== initialPost.category,
              ),
            ].slice(0, 2),
          );
        })
        .catch(() => {
          if (!cancelled) setLiveRelated([]);
        });
    }
    fetchLiveProducts()
      .then((products) => {
        if (!cancelled) setLiveRelatedProducts(products.slice(0, 3));
      })
      .catch(() => {
        if (!cancelled) setLiveRelatedProducts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [initialPost.slug, initialPost.category, relatedPostsProp]);
  const { totalCount } = useCart();
  const [copied, setCopied] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const categoryLabel = getBlogCategoryLabel(post.category);
  // Prev/next and related come from the fixture list only in mock mode;
  // live mode uses API articles so sample posts never flash or link out.
  const currentIndex = IS_LIVE_API
    ? -1
    : BLOG_POSTS.findIndex((item) => item.slug === post.slug);
  const prevPost = currentIndex > 0 ? BLOG_POSTS[currentIndex - 1] : null;
  const nextPost =
    currentIndex >= 0 && currentIndex < BLOG_POSTS.length - 1
      ? BLOG_POSTS[currentIndex + 1]
      : null;

  const relatedPosts = IS_LIVE_API
    ? (relatedPostsProp ?? liveRelated ?? [])
    : [
        ...BLOG_POSTS.filter(
          (item) => item.slug !== post.slug && item.category === post.category,
        ),
        ...BLOG_POSTS.filter(
          (item) => item.slug !== post.slug && item.category !== post.category,
        ),
      ].slice(0, 2);

  const relatedProducts = IS_LIVE_API
    ? (liveRelatedProducts ?? [])
    : post.relatedProductIds
        .map((id) => CATALOG_PRODUCTS.find((p) => p.id === id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const isCutout = post.image.endsWith(".png");

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failures on restricted environments
    }
  };

  return (
    <>
      <Header activePath="/blog" cartCount={totalCount} sticky />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-7 sm:gap-9 px-4 pt-[88px] pb-14 sm:px-6 sm:pt-[108px] sm:pb-20 lg:px-10">
        {/* Breadcrumb */}
        <Breadcrumb
          items={[
            { label: "صفحه اصلی", href: "/" },
            { label: "وبلاگ", href: "/blog" },
            {
              label: categoryLabel,
              href: `/blog?category=${post.category}`,
            },
            { label: post.title },
          ]}
          currentHref={`/blog/${post.slug}`}
        />

        {/* Two-Column Reading Area */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-8">
          {/* Main Semantic Article */}
          <article className="flex min-w-0 flex-col gap-6 rounded-[26px] border border-border-subtle bg-white p-5 sm:p-7 lg:p-9 shadow-card">
            <header className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Link href={`/blog?category=${post.category}`}>
                  <Badge variant="green" size="md" icon={<LeafIcon className="h-3.5 w-3.5" />}>
                    {categoryLabel}
                  </Badge>
                </Link>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-background px-3.5 py-1.5 text-xs font-bold text-text-primary transition-colors hover:bg-surface-light cursor-pointer"
                >
                  {copied ? (
                    <>
                      <CheckIcon className="h-3.5 w-3.5 text-brand-primary" />
                      <span className="text-brand-primary">لینک کپی شد</span>
                    </>
                  ) : (
                    <>
                      <ShareIcon className="h-3.5 w-3.5 text-brand-primary" />
                      <span>اشتراک‌گذاری</span>
                    </>
                  )}
                </button>
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold text-brand-dark leading-snug">
                {post.title}
              </h1>

              <p className="text-sm sm:text-base text-text-muted leading-relaxed">
                {post.metaDescription}
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-border-subtle py-3 text-xs text-text-muted">
                <span className="font-bold text-text-primary">{post.author}</span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon className="h-4 w-4 text-brand-primary" />
                  <time dateTime={post.publishedAtISO}>
                    انتشار: {post.publishedAtPersian}
                  </time>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ClockIcon className="h-4 w-4 text-brand-primary" />
                  <span>{toPersianDigits(post.readingMinutes)} دقیقه مطالعه</span>
                </span>
              </div>

              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[22px] bg-[#EEF3E4]">
                <Image
                  src={post.image}
                  alt={post.imageAlt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 820px"
                  preload
                  className={cn(isCutout ? "object-contain p-4" : "object-cover")}
                />
              </div>
            </header>

            {/* Mobile Table of Contents */}
            <div className="rounded-2xl border border-brand-primary/10 bg-surface-light/70 p-4 lg:hidden">
              <p className="flex items-center gap-2 text-sm font-bold text-brand-dark">
                <BookOpenIcon className="h-4 w-4 text-brand-primary" />
                <span>در این مقاله می‌خوانید:</span>
              </p>
              <ul className="mt-2.5 flex flex-col gap-1.5 text-xs">
                {post.sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="text-brand-primary hover:underline"
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Article Sections */}
            <div className="flex flex-col gap-7">
              {post.sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="flex flex-col gap-3 scroll-mt-24"
                >
                  <h2 className="text-lg sm:text-xl font-bold text-brand-dark leading-snug">
                    {section.heading}
                  </h2>

                  {section.paragraphs.map((paragraph, idx) => (
                    <p
                      key={idx}
                      className="text-sm sm:text-[15px] text-text-primary/90 leading-loose"
                    >
                      {paragraph}
                    </p>
                  ))}

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="mt-1 flex flex-col gap-2 rounded-2xl bg-background/75 p-4 border border-border-subtle">
                      {section.bullets.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-2 text-xs sm:text-sm font-bold text-brand-dark leading-relaxed"
                        >
                          <CheckIcon className="mt-1 h-4 w-4 text-brand-primary shrink-0" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.tip && (
                    <aside className="rounded-2xl border-s-4 border-brand-primary bg-surface-light p-4 text-xs sm:text-sm text-brand-dark leading-relaxed">
                      <span className="font-bold">نکته طلایی الماس اخوان: </span>
                      {section.tip}
                    </aside>
                  )}
                </section>
              ))}
            </div>

            {/* In-article FAQs */}
            {post.faqs.length > 0 && (
              <section id="article-faq" className="flex flex-col gap-3 pt-2 scroll-mt-24">
                <h2 className="text-lg sm:text-xl font-bold text-brand-dark">
                  سوالات متداول درباره این مقاله
                </h2>
                <div className="flex flex-col gap-2.5">
                  {post.faqs.map((faq, index) => {
                    const isOpen = openFaqIndex === index;
                    return (
                      <div
                        key={faq.question}
                        className="overflow-hidden rounded-2xl border border-border-subtle bg-background/50"
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start text-xs sm:text-sm font-bold text-brand-dark cursor-pointer hover:bg-surface-light/60"
                        >
                          <span>{faq.question}</span>
                          <ChevronLeftIcon
                            className={cn(
                              "h-4 w-4 shrink-0 text-brand-primary transition-transform duration-200",
                              isOpen ? "-rotate-90" : "rotate-0",
                            )}
                          />
                        </button>
                        {isOpen && (
                          <p className="border-t border-border-subtle bg-white px-4 py-3 text-xs sm:text-sm text-text-muted leading-relaxed">
                            {faq.answer}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* SEO Keyword Tags */}
            <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-5">
              <span className="text-xs font-bold text-text-muted">برچسب‌ها:</span>
              {post.keywords.map((keyword) => (
                <Link
                  key={keyword}
                  href={`/blog?q=${encodeURIComponent(keyword)}`}
                  className="rounded-full border border-border-subtle bg-background px-3 py-1 text-xs text-text-primary transition-colors hover:bg-surface-light hover:text-brand-dark"
                >
                  #{keyword}
                </Link>
              ))}
            </div>

            {/* Prev / Next Article Navigation */}
            <nav
              aria-label="جابه‌جایی بین مقالات"
              className="grid grid-cols-1 gap-3 border-t border-border-subtle pt-5 sm:grid-cols-2"
            >
              {prevPost ? (
                <Link
                  href={`/blog/${prevPost.slug}`}
                  className="group flex items-center gap-3 rounded-2xl border border-border-subtle bg-background/60 p-3.5 transition-colors hover:bg-surface-light"
                >
                  <ChevronRightIcon className="h-5 w-5 text-brand-primary shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[11px] text-text-muted">مقاله قبلی</span>
                    <p className="truncate text-xs sm:text-sm font-bold text-brand-dark group-hover:text-brand-primary">
                      {prevPost.title}
                    </p>
                  </div>
                </Link>
              ) : (
                <div className="hidden sm:block" />
              )}

              {nextPost && (
                <Link
                  href={`/blog/${nextPost.slug}`}
                  className="group flex items-center justify-end gap-3 rounded-2xl border border-border-subtle bg-background/60 p-3.5 text-end transition-colors hover:bg-surface-light"
                >
                  <div className="min-w-0">
                    <span className="text-[11px] text-text-muted">مقاله بعدی</span>
                    <p className="truncate text-xs sm:text-sm font-bold text-brand-dark group-hover:text-brand-primary">
                      {nextPost.title}
                    </p>
                  </div>
                  <ChevronLeftIcon className="h-5 w-5 text-brand-primary shrink-0" />
                </Link>
              )}
            </nav>
          </article>

          {/* Sticky Reading Sidebar */}
          <aside className="flex flex-col gap-5 lg:sticky lg:top-24">
            {/* Table of Contents */}
            <div className="hidden lg:flex flex-col gap-3 rounded-[24px] border border-brand-primary/10 bg-[#EEF4E5] p-5">
              <div className="flex items-center justify-between border-b border-brand-primary/12 pb-3">
                <h2 className="text-sm font-bold text-brand-dark">فهرست مطالب</h2>
                <BookOpenIcon className="h-4 w-4 text-brand-primary" />
              </div>

              <ul className="flex flex-col gap-2 text-xs">
                {post.sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block rounded-xl px-2.5 py-1.5 text-text-primary transition-colors hover:bg-white hover:text-brand-dark leading-relaxed"
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
                {post.faqs.length > 0 && (
                  <li>
                    <a
                      href="#article-faq"
                      className="block rounded-xl px-2.5 py-1.5 text-text-primary transition-colors hover:bg-white hover:text-brand-dark"
                    >
                      سوالات متداول
                    </a>
                  </li>
                )}
              </ul>
            </div>

            {/* Related Store Products */}
            {relatedProducts.length > 0 && (
              <div className="flex flex-col gap-3 rounded-[24px] border border-border-subtle bg-white p-4 sm:p-5 shadow-card">
                <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
                  <h2 className="text-sm font-bold text-brand-dark">
                    محصولات پیشنهادی
                  </h2>
                  <SproutIcon className="h-4 w-4 text-brand-primary" />
                </div>

                <div className="flex flex-col gap-3">
                  {relatedProducts.map((product) => (
                    <Link
                      key={product.id}
                      href={product.href}
                      className="group flex items-center gap-3 rounded-2xl border border-transparent bg-background/70 p-2 transition-colors hover:border-brand-primary/20 hover:bg-surface-light"
                    >
                      <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EEF3E4]">
                        <Image
                          src={product.image}
                          alt={product.title}
                          fill
                          sizes="64px"
                          className="object-contain p-1 mix-blend-multiply"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-text-primary group-hover:text-brand-primary">
                          {product.title}
                        </p>
                        <Price amount={product.price} size="sm" className="mt-1" />
                      </div>
                    </Link>
                  ))}
                </div>

                <Button
                  href="/products"
                  variant="primary"
                  size="sm"
                  fullWidth
                  className="mt-1"
                  endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
                >
                  مشاهده همه محصولات
                </Button>
              </div>
            )}
          </aside>
        </div>

        {/* Related Blog Articles */}
        {relatedPosts.length > 0 && (
          <section className="flex flex-col gap-6 pt-2">
            <SectionHeading title="مقالات مرتبط" />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
              {relatedPosts.map((item) => (
                <BlogCard key={item.slug} post={item} />
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
