import Link from "next/link";
import { BlogCard } from "@/components/blog/blog-card";
import { ArrowLeftIcon } from "@/components/icons";
import { HorizontalScrollTrack } from "@/components/ui/horizontal-scroll-track";
import { SectionHeading } from "@/components/ui/section-heading";
import { BLOG_POSTS, type BlogPost } from "@/data/blog";
import { cn } from "@/lib/cn";

export interface BlogScrollerSectionProps {
  title?: string;
  actionLabel?: string;
  actionHref?: string;
  /** Posts to show; defaults to the static fixture list (mock mode). */
  posts?: BlogPost[];
  className?: string;
}

/**
 * Homepage blog scroller: horizontal snap-scroll row of BlogCards with a
 * «وبلاگ» heading linking to /blog. In live mode the homepage passes real
 * posts fetched server-side via `fetchLiveBlogPostsServer` (same source as
 * the /blog listing); mock mode falls back to `BLOG_POSTS`.
 */
export function BlogScrollerSection({
  title = "وبلاگ",
  actionLabel = "مشاهده همه مقالات",
  actionHref = "/blog",
  posts = BLOG_POSTS,
  className,
}: BlogScrollerSectionProps) {
  if (posts.length === 0) return null;

  return (
    <section
      aria-label={title}
      className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-10", className)}
    >
      <SectionHeading title={title} actionLabel={actionLabel} actionHref={actionHref} />

      <div className="mt-3 flex justify-end lg:hidden">
        <Link
          href={actionHref}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-text-primary transition-colors hover:text-brand-primary sm:text-sm"
        >
          <span>{actionLabel}</span>
          <ArrowLeftIcon className="h-3.5 w-3.5" />
        </Link>
      </div>

      <HorizontalScrollTrack
        className="mt-4 sm:mt-6"
        desktopControls="overflow"
        mobileControls
        trackClassName="-mx-4 px-4 sm:mx-0 sm:px-0 gap-3.5 lg:gap-5"
      >
        {posts.slice(0, 8).map((post) => (
          <BlogCard
            key={post.slug}
            post={post}
            className="w-[280px] shrink-0 snap-start sm:w-[320px] lg:w-[calc((100%-60px)/4.18)]"
          />
        ))}
      </HorizontalScrollTrack>
    </section>
  );
}
