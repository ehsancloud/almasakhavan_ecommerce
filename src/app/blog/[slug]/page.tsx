import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SITE_URL } from "@/app/layout";
import { BlogPostContent } from "@/components/blog/blog-post-content";
import { DynamicBlogPostLoader } from "@/components/blog/dynamic-blog-post-loader";
import { IS_LIVE_API } from "@/config/env";
import { Footer } from "@/components/layout/footer";
import { BlogPostPageSkeleton } from "@/components/skeletons/page-skeletons";
import {
  BLOG_POSTS,
  getBlogCategoryLabel,
  getBlogPostBySlug,
} from "@/data/blog";

export async function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({
  params,
}: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);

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
  const post = getBlogPostBySlug(slug);

  if (!post) {
    if (IS_LIVE_API) return <DynamicBlogPostLoader slug={slug} />;
    notFound();
  }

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
        url: `${SITE_URL}/Logo.png`,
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

function BlogPostFallback() {
  return <BlogPostPageSkeleton />;
}

export default function BlogPostPage({ params }: PageProps<"/blog/[slug]">) {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense fallback={<BlogPostFallback />}>
        <BlogPostLoader params={params} />
      </Suspense>
      <Footer />
    </div>
  );
}
