"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BlogCard } from "@/components/blog/blog-card";
import { BlogSidebar } from "@/components/blog/blog-sidebar";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  GridIcon,
} from "@/components/icons";
import { Header } from "@/components/layout/header";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { useCart } from "@/context/cart-context";
import {
  BLOG_CATEGORIES,
  BLOG_POSTS,
  BLOG_SORT_OPTIONS,
  getBlogCategoryLabel,
  type BlogCategorySlug,
  type BlogSortOption,
} from "@/data/blog";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";
import type { BlogPost } from "@/data/blog";
import { fetchLiveBlogPosts } from "@/lib/live-mutations";
import { toPersianDigits } from "@/lib/format";

const POSTS_PER_PAGE = 4;

function isValidBlogCategory(value: string | null): value is BlogCategorySlug {
  return (
    value === "buying-guide" ||
    value === "storage" ||
    value === "cooking" ||
    value === "news" ||
    value === "health"
  );
}

/**
 * Responsive blog listing with top banner, sorting, category filtering, search, and pagination.
 */
export function BlogListingContent({
  initialPosts,
}: {
  initialPosts?: BlogPost[];
}) {
  const searchParams = useSearchParams();
  const paramsKey = searchParams.toString();

  return (
    <BlogListingInner
      key={paramsKey}
      initialCategory={searchParams.get("category")}
      initialQuery={searchParams.get("q") ?? ""}
      initialPosts={initialPosts}
    />
  );
}

function BlogListingInner({
  initialCategory,
  initialQuery,
  initialPosts,
}: {
  initialCategory: string | null;
  initialQuery: string;
  initialPosts?: BlogPost[];
}) {
  const { totalCount } = useCart();
  const [selectedCategory, setSelectedCategory] =
    useState<BlogCategorySlug | null>(
      isValidBlogCategory(initialCategory) ? initialCategory : null,
    );
  const [sortBy, setSortBy] = useState<BlogSortOption>("newest");
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [currentPage, setCurrentPage] = useState(1);
  const [livePosts, setLivePosts] = useState<BlogPost[] | null>(
    IS_LIVE_API ? (initialPosts ?? []) : null,
  );
  useEffect(() => {
    if (!IS_LIVE_API) return;
    let cancelled = false;
    fetchLiveBlogPosts()
      .then((posts) => {
        if (!cancelled) setLivePosts(posts);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  // Live mode never falls back to sample fixtures (SSR or client);
  // mock mode keeps them.
  const sourcePosts = useMemo(
    () => (IS_LIVE_API ? (livePosts ?? []) : BLOG_POSTS),
    [livePosts],
  );
  const listAnchorRef = useRef<HTMLDivElement | null>(null);

  const filteredPosts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const matches = sourcePosts.filter((post) => {
      if (selectedCategory && post.category !== selectedCategory) {
        return false;
      }

      if (query) {
        const haystack =
          `${post.title} ${post.excerpt} ${post.keywords.join(" ")}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    const sorted = [...matches];
    switch (sortBy) {
      case "newest":
        sorted.sort((a, b) => b.publishedAtISO.localeCompare(a.publishedAtISO));
        break;
      case "popular":
        sorted.sort((a, b) => b.views - a.views);
        break;
      case "shortest":
        sorted.sort((a, b) => a.readingMinutes - b.readingMinutes);
        break;
    }

    return sorted;
  }, [selectedCategory, searchQuery, sortBy, sourcePosts]);

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / POSTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedPosts = filteredPosts.slice(
    (safePage - 1) * POSTS_PER_PAGE,
    safePage * POSTS_PER_PAGE,
  );

  const handleSelectCategory = (category: BlogCategorySlug | null) => {
    setSelectedCategory(category);
    setCurrentPage(1);
  };

  const handleResetAll = () => {
    setSelectedCategory(null);
    setSearchQuery("");
    setSortBy("newest");
    setCurrentPage(1);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    listAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <Header
        activePath="/blog"
        cartCount={totalCount}
        sticky
        onSearchSubmit={(query) => {
          setSearchQuery(query);
          setCurrentPage(1);
        }}
      />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 sm:gap-8 px-4 pt-[92px] pb-14 sm:px-6 sm:pt-[110px] sm:pb-20 lg:px-10">
        {/* Breadcrumb */}
        <Breadcrumb
          items={[
            { label: "صفحه اصلی", href: "/" },
            { label: "وبلاگ" },
          ]}
          currentHref="/blog"
        />

        {/* Top Blog Hero Banner */}
        <section aria-label="بنر وبلاگ الماس اخوان">
          <h1 className="sr-only">
            وبلاگ الماس اخوان — دانش، نکات و تازه‌های دنیای برنج ایرانی
          </h1>
          <div className="relative aspect-[1968/512] w-full overflow-hidden rounded-[18px] sm:rounded-[26px] lg:rounded-[30px] bg-[#F2F7E6] shadow-card">
            <Image
              src="/وبلاگ.jpeg"
              alt="وبلاگ الماس اخوان - دانش، نکات و تازه‌های دنیای برنج"
              fill
              sizes="(max-width: 1280px) 100vw, 1200px"
              preload
              className="object-cover"
            />
          </div>
        </section>

        {/* Two-Column Blog Layout (RTL: Articles on Right, Sidebar on Left) */}
        <div
          ref={listAnchorRef}
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px] scroll-mt-24"
        >
          {/* Main Articles Column */}
          <div className="flex min-w-0 flex-col gap-5">
            {/* Sort & Show All Bar */}
            <div className="rounded-[24px] sm:rounded-full border border-border-subtle bg-white px-4 py-2.5 sm:px-5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <span className="text-xs sm:text-sm font-bold text-text-primary whitespace-nowrap shrink-0">
                    مرتب‌سازی بر اساس:
                  </span>

                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    {BLOG_SORT_OPTIONS.map((option) => {
                      const isActive = sortBy === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => {
                            setSortBy(option.value);
                            setCurrentPage(1);
                          }}
                          className={cn(
                            "rounded-full px-3.5 py-1.5 text-xs sm:text-[13px] whitespace-nowrap transition-colors cursor-pointer",
                            isActive
                              ? "bg-brand-dark font-bold text-white"
                              : "text-text-primary hover:bg-surface-light hover:text-brand-dark",
                          )}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-text-primary transition-colors hover:text-brand-primary cursor-pointer shrink-0"
                >
                  <GridIcon className="h-4 w-4 text-brand-primary" />
                  <span>نمایش همه</span>
                </button>
              </div>
            </div>

            {/* Mobile Category Quick Pills */}
            <div className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => handleSelectCategory(null)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer",
                  selectedCategory === null
                    ? "bg-brand-primary text-white"
                    : "bg-white border border-border-subtle text-text-primary",
                )}
              >
                همه مطالب
              </button>
              {BLOG_CATEGORIES.map((category) => {
                const isActive = selectedCategory === category.slug;
                return (
                  <button
                    key={category.slug}
                    type="button"
                    onClick={() =>
                      handleSelectCategory(isActive ? null : category.slug)
                    }
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer",
                      isActive
                        ? "bg-brand-primary text-white"
                        : "bg-white border border-border-subtle text-text-primary",
                    )}
                  >
                    {category.label}
                  </button>
                );
              })}
            </div>

            {/* Active Filter Chips */}
            {(selectedCategory || searchQuery.trim()) && (
              <div className="flex flex-wrap items-center gap-2">
                {selectedCategory && (
                  <button
                    type="button"
                    onClick={() => handleSelectCategory(null)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-brand-primary/20 bg-surface-light px-3 py-1 text-xs font-bold text-brand-dark cursor-pointer hover:bg-brand-light"
                  >
                    <span>دسته: {getBlogCategoryLabel(selectedCategory)}</span>
                    <CloseIcon className="h-3.5 w-3.5" />
                  </button>
                )}

                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="inline-flex items-center gap-1.5 rounded-full border border-brand-primary/20 bg-surface-light px-3 py-1 text-xs font-bold text-brand-dark cursor-pointer hover:bg-brand-light"
                  >
                    <span>جستجو: {searchQuery}</span>
                    <CloseIcon className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Articles Grid */}
            {paginatedPosts.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                {paginatedPosts.map((post, index) => (
                  <BlogCard
                    key={post.slug}
                    post={post}
                    preloadImage={safePage === 1 && index < 2}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 rounded-[24px] border border-border-subtle bg-white px-6 py-14 text-center shadow-card">
                <p className="text-base font-bold text-brand-dark">
                  مقاله‌ای مطابق فیلترهای انتخاب‌شده پیدا نشد.
                </p>
                <Button variant="outline" size="sm" onClick={handleResetAll}>
                  نمایش همه مقالات
                </Button>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <nav
                aria-label="صفحه‌بندی وبلاگ"
                className="mt-2 flex items-center justify-center gap-2"
              >
                <button
                  type="button"
                  disabled={safePage <= 1}
                  aria-label="صفحه قبلی"
                  onClick={() => handlePageChange(safePage - 1)}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-border-subtle bg-white text-text-primary shadow-xs transition-colors hover:bg-surface-light disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRightIcon className="h-4 w-4" />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (page) => {
                    const isActive = page === safePage;
                    return (
                      <button
                        key={page}
                        type="button"
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => handlePageChange(page)}
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition-colors tabular-nums cursor-pointer",
                          isActive
                            ? "bg-brand-primary text-white shadow-xs"
                            : "border border-border-subtle bg-white text-text-primary hover:bg-surface-light",
                        )}
                      >
                        {toPersianDigits(page)}
                      </button>
                    );
                  },
                )}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  aria-label="صفحه بعدی"
                  onClick={() => handlePageChange(safePage + 1)}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-border-subtle bg-white text-text-primary shadow-xs transition-colors hover:bg-surface-light disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeftIcon className="h-4 w-4" />
                </button>
              </nav>
            )}
          </div>

          {/* Left Sidebar */}
          <BlogSidebar
            posts={sourcePosts}
            selectedCategory={selectedCategory}
            onSelectCategory={handleSelectCategory}
            className="lg:sticky lg:top-24"
          />
        </div>
      </main>
    </>
  );
}
