"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { FolderIcon, LeafIcon, MailIcon } from "@/components/icons";
import {
  BLOG_CATEGORIES,
  BLOG_POSTS,
  type BlogCategorySlug,
  type BlogPost,
} from "@/data/blog";
import { cn } from "@/lib/cn";
import { toPersianDigits } from "@/lib/format";
import { IS_LIVE_API } from "@/config/env";
import { fireLive, liveSubmitNewsletter } from "@/lib/live-mutations";

export interface BlogSidebarProps {
  /** Posts used for category counts; defaults to mock fixtures. */
  posts?: BlogPost[];
  selectedCategory: BlogCategorySlug | null;
  onSelectCategory: (category: BlogCategorySlug | null) => void;
  className?: string;
}

function NewsletterIllustration() {
  return (
    <svg
      viewBox="0 0 120 84"
      className="mx-auto h-16 w-24"
      aria-hidden="true"
    >
      <path
        d="M26 52c-10-4-16-14-14-24 10 2 18 10 18 21"
        fill="#D7F0BA"
      />
      <path
        d="M94 52c10-4 16-14 14-24-10 2-18 10-18 21"
        fill="#D7F0BA"
      />
      <path
        d="M28 32 60 14l32 18v34a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6V32Z"
        fill="#26750F"
      />
      <rect x="38" y="18" width="44" height="34" rx="4" fill="#FFFFFF" />
      <path
        d="M45 27h30M45 34h24M45 41h18"
        stroke="#A4B7A8"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="m28 34 32 21 32-21v32a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6V34Z"
        fill="#338D18"
      />
      <path
        d="m28 66 24-16M92 66 68 50"
        stroke="#174615"
        strokeWidth="1.5"
        opacity="0.35"
      />
    </svg>
  );
}

/**
 * Blog sidebar containing category navigation, newsletter form, and featured cooking guide card.
 */
export function BlogSidebar({
  posts = BLOG_POSTS,
  selectedCategory,
  onSelectCategory,
  className,
}: BlogSidebarProps) {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    if (IS_LIVE_API) {
      fireLive("newsletter", liveSubmitNewsletter({ email: email.trim() }));
    }
    setSubscribed(true);
    setEmail("");
  };

  return (
    <aside className={cn("flex flex-col gap-5", className)}>
      {/* Category Widget */}
      <div className="rounded-[24px] border border-brand-primary/10 bg-[#EEF4E5] p-4 sm:p-5">
        <div className="flex items-center justify-between border-b border-brand-primary/12 pb-3">
          <h2 className="text-base font-bold text-brand-dark">دسته‌بندی مطالب</h2>
          <FolderIcon className="h-5 w-5 text-brand-primary" />
        </div>

        <nav aria-label="دسته‌بندی مقالات وبلاگ" className="mt-3 flex flex-col gap-1.5">
          {BLOG_CATEGORIES.map((category) => {
            const isActive = selectedCategory === category.slug;
            const postCount = posts.filter(
              (post) => post.category === category.slug,
            ).length;

            return (
              <button
                key={category.slug}
                type="button"
                onClick={() =>
                  onSelectCategory(isActive ? null : category.slug)
                }
                className={cn(
                  "flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-xs sm:text-[13px] transition-colors cursor-pointer text-start",
                  isActive
                    ? "bg-white font-bold text-brand-dark shadow-xs"
                    : "text-text-primary hover:bg-white/65 hover:text-brand-dark",
                )}
              >
                <span className="flex items-center gap-2">
                  <LeafIcon className="h-4 w-4 text-brand-primary shrink-0" />
                  <span>{category.label}</span>
                </span>
                <span className="text-[11px] text-text-muted tabular-nums">
                  {toPersianDigits(postCount)}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Newsletter Widget */}
      <div className="rounded-[24px] border border-border-subtle bg-white p-5 text-center shadow-card">
        <NewsletterIllustration />

        <h2 className="mt-2 text-base font-bold text-brand-dark">
          عضویت در خبرنامه
        </h2>
        <p className="mt-1.5 text-xs text-text-muted leading-relaxed">
          برای دریافت جدیدترین مطالب و پیشنهادهای ویژه، ایمیل خود را وارد کنید.
        </p>

        <form onSubmit={handleSubscribe} className="mt-4 flex flex-col gap-2.5">
          <div className="flex h-10 items-center gap-2 rounded-full border border-border-subtle bg-background px-3.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (subscribed) setSubscribed(false);
              }}
              placeholder="آدرس ایمیل شما..."
              aria-label="ایمیل برای عضویت در خبرنامه وبلاگ"
              className="w-full bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
            />
            <MailIcon className="h-4 w-4 text-text-muted shrink-0" />
          </div>

          <button
            type="submit"
            className="h-10 w-full rounded-full bg-brand-primary text-xs font-bold text-white transition-colors hover:bg-brand-dark cursor-pointer"
          >
            عضویت
          </button>

          {subscribed && (
            <p className="text-xs font-bold text-brand-primary">
              ایمیل شما با موفقیت در خبرنامه ثبت شد.
            </p>
          )}
        </form>
      </div>

      {/* Featured Article Card */}
      <Link
        href={IS_LIVE_API ? (posts[0] ? `/blog/${posts[0].slug}` : "/blog") : "/blog/party-rice-cooking-tricks"}
        className="group relative block aspect-[4/3.6] overflow-hidden rounded-[24px] bg-brand-dark shadow-card"
      >
        <Image
          src="/صفحه محصول تکیپ (1).jpeg"
          alt="راهنمای پخت برنج خوش‌عطر و خوش‌طعم"
          fill
          sizes="300px"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#174615]/95 via-[#174615]/45 to-black/10"
        />
        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2.5 p-5 text-center text-white">
          <p className="text-sm sm:text-base font-bold leading-snug">
            راهنمای پخت
            <br />
            برنج خوش‌عطر و خوش‌طعم
          </p>
          <span className="inline-flex h-8 items-center justify-center rounded-full bg-white px-5 text-xs font-bold text-brand-dark transition-colors group-hover:bg-brand-light">
            مشاهده مقاله
          </span>
        </div>
      </Link>
    </aside>
  );
}
