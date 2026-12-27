import type { Metadata } from "next";
import { Suspense } from "react";
import { SITE_URL } from "@/app/layout";
import { BlogListingContent } from "@/components/blog/blog-listing-content";
import { Footer } from "@/components/layout/footer";
import { BlogListingPageSkeleton } from "@/components/skeletons/page-skeletons";
import { BLOG_POSTS } from "@/data/blog";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveBlogPostsServer } from "@/lib/blog-live";
import { LOGO_MARK_SRC } from "@/config/brand";

export const metadata: Metadata = {
  title: "وبلاگ | دانش، نکات و تازه‌های دنیای برنج",
  description:
    "مقالات تخصصی خرید، نگهداری، پخت مجلسی و خواص تغذیه‌ای برنج اصیل ایرانی در وبلاگ الماس اخوان.",
  keywords: [
    "وبلاگ برنج ایرانی",
    "تشخیص برنج اصل",
    "نگهداری برنج",
    "پخت برنج مجلسی",
    "الماس اخوان",
  ],
  alternates: {
    canonical: "/blog",
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: "/blog",
    siteName: "الماس اخوان",
    title: "وبلاگ الماس اخوان | دانش، نکات و تازه‌های دنیای برنج",
    description:
      "مقالات تخصصی خرید، نگهداری، پخت مجلسی و خواص تغذیه‌ای برنج اصیل ایرانی.",
    images: [
      {
        url: "/وبلاگ.jpeg",
        width: 1968,
        height: 512,
        alt: "وبلاگ برنج الماس اخوان",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "وبلاگ الماس اخوان | دانش، نکات و تازه‌های دنیای برنج",
    description:
      "مقالات تخصصی خرید، نگهداری و پخت برنج اصیل ایرانی در وبلاگ الماس اخوان.",
    images: ["/وبلاگ.jpeg"],
  },
};

function BlogListingFallback() {
  return <BlogListingPageSkeleton />;
}

export default async function BlogPage() {
  // Live mode: SSR + JSON-LD use real API articles only (empty on backend
  // failure) so sample slugs never appear in server HTML. Mock keeps fixtures.
  const posts = IS_LIVE_API
    ? ((await fetchLiveBlogPostsServer()) ?? [])
    : BLOG_POSTS;
  const blogJsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "وبلاگ الماس اخوان",
    description:
      "دانشنامه تخصصی خرید، نگهداری و پخت برنج اصیل ایرانی الماس اخوان",
    url: `${SITE_URL}/blog`,
    inLanguage: "fa-IR",
    publisher: {
      "@type": "Organization",
      name: "الماس اخوان",
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}${LOGO_MARK_SRC}`,
      },
    },
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      description: post.metaDescription,
      url: `${SITE_URL}/blog/${post.slug}`,
      datePublished: post.publishedAtISO,
      dateModified: post.updatedAtISO,
      author: {
        "@type": "Organization",
        name: post.author,
      },
      image: `${SITE_URL}${post.image}`,
    })),
  };

  return (
    <div className="flex flex-1 flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogJsonLd).replace(/</g, "\\u003c") }}
      />
      <Suspense fallback={<BlogListingFallback />}>
        <BlogListingContent initialPosts={posts} />
      </Suspense>
      <Footer />
    </div>
  );
}
