"use client";

import { useEffect, useState } from "react";
import { BlogPostContent } from "@/components/blog/blog-post-content";
import type { BlogPost } from "@/data/blog";
import { fetchLiveBlogPost } from "@/lib/live-mutations";

/** Live-mode loader for blog slugs that are not in the static fixture list. */
export function DynamicBlogPostLoader({ slug }: { slug: string }) {
  const [post, setPost] = useState<BlogPost | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchLiveBlogPost(slug)
      .then((found) => {
        if (cancelled) return;
        if (found) setPost(found);
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (post) return <BlogPostContent post={post} />;
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-24 text-center">
      <p className="text-sm font-bold text-brand-dark">
        {failed ? "مقاله مورد نظر پیدا نشد." : "در حال بارگذاری مقاله…"}
      </p>
    </main>
  );
}
