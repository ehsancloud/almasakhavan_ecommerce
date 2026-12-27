import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SITE_URL } from "@/app/layout";
import { BlogPostContent } from "@/components/blog/blog-post-content";
import { DynamicBlogPostLoader } from "@/components/blog/dynamic-blog-post-loader";
import { IS_LIVE_API } from "@/config/env";
import { fetchLiveBlogPostServer } from "@/lib/blog-live";
import { Footer } from "@/components/layout/footer";
import { getBlogCategoryLabel, getBlogPostBySlug } from "@/data/blog";
import { LOGO_MARK_SRC } from "@/config/brand";

// No generateStaticParams: with cacheComponents/PPR a prerendered shell
// would stream a 200 before notFound() for unknown live slugs.

export async function generateMetadata({
  params,
}: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  // Live mode: metadata comes from the API article (fixture slugs/titles
  // must not leak into live <title>/OG for real posts).
  const post = IS_LIVE_API
    ? await fetchLiveBlogPostServer(slug).then((result) =>
        result.status === "ok" ? result.post : null,
      )
    : getBlogPostBySlug(slug);

  if (!post) {
    return {
      title: "مقاله یافت نشد",
    };
  }

  return {
    title: post.seoTitle,
    description: post.metaDescription,
    keywords: post.keywords,
    authors: [{ name: post.author }],
    alternates: {
      canonical: `/blog/${post.slug}`,
    },
    openGraph: {
      type: "article",
      locale: "fa_IR",
      url: `/blog/${post.slug}`,
      siteName: "الماس اخوان",
      title: post.seoTitle,
      description: post.metaDescription,
      publishedTime: post.publishedAtISO,
      modifiedTime: post.updatedAtISO,
      authors: [post.author],
      section: getBlogCategoryLabel(post.category),
      tags: post.keywords,
      images: [
        {
          url: post.image,
          alt: post.imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: post.seoTitle,
      description: post.metaDescription,
      images: [post.image],
    },
  };
}

async function BlogPostLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (IS_LIVE_API) {
    const result = await fetchLiveBlogPostServer(slug);
    if (result.status === "not-found") notFound();
    if (result.status === "error") {
      // Backend unreachable from the server: let the browser retry.
      return <DynamicBlogPostLoader slug={slug} />;
    }
    return (
      <BlogPostContent post={result.post} relatedPosts={result.related} />
    );
  }

  const post = getBlogPostBySlug(slug);
  if (!post) notFound();

  const categoryLabel = getBlogCategoryLabel(post.category);
  const canonicalUrl = `${SITE_URL}/blog/${post.slug}`;

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.metaDescription,
    image: `${SITE_URL}${post.image}`,
    datePublished: post.publishedAtISO,
    dateModified: post.updatedAtISO,
    inLanguage: "fa-IR",
    keywords: post.keywords.join(", "),
    articleSection: categoryLabel,
    author: {
      "@type": "Organization",
      name: post.author,
    },
    publisher: {
      "@type": "Organization",
      name: "الماس اخوان",
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}${LOGO_MARK_SRC}`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
  };

  const faqJsonLd =
    post.faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: post.faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: faq.answer,
            },
          })),
        }
      : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd).replace(/</g, "\\u003c") }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }}
        />
      )}

      <BlogPostContent post={post} />
    </>
  );
}

export default async function BlogPostPage({
  params,
}: PageProps<"/blog/[slug]">) {
  // Render per-request (cacheComponents) and await outside Suspense so
  // an unknown live slug returns a real 404 instead of a PPR 200 shell.
  await connection();
  const content = await BlogPostLoader({ params });
  return (
    <div className="flex flex-1 flex-col">
      {content}
      <Footer />
    </div>
  );
}
