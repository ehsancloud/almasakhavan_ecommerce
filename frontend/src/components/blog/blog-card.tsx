import { SafeImage as Image } from "@/components/ui/safe-image";
import Link from "next/link";
import { ArrowLeftIcon, CalendarIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBlogCategoryLabel, type BlogPost } from "@/data/blog";
import { cn } from "@/lib/cn";
import { toPersianDigits } from "@/lib/format";

export interface BlogCardProps {
  post: BlogPost;
  preloadImage?: boolean;
  className?: string;
}

/**
 * Semantic article card displaying cover image, category badge, title, excerpt, reading time, and link.
 */
export function BlogCard({
  post,
  preloadImage = false,
  className,
}: BlogCardProps) {
  const isCutout = post.image.endsWith(".png");

  return (
    <article
      className={cn(
        "group flex flex-col overflow-hidden rounded-[24px] border border-border-subtle bg-white p-2.5 sm:p-3 shadow-card transition-shadow duration-300 hover:shadow-card-hover",
        className,
      )}
    >
      <Link
        href={`/blog/${post.slug}`}
        className="relative aspect-[16/10] w-full overflow-hidden rounded-[18px] bg-[#EEF3E4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
      >
        <Image
          src={post.image}
          alt={post.imageAlt}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 440px"
          preload={preloadImage}
          className={cn(
            "transition-transform duration-500 ease-out group-hover:scale-[1.03]",
            isCutout ? "object-contain p-3" : "object-cover",
          )}
        />
        <span className="absolute top-2.5 start-2.5 z-10">
          <Badge variant="surface" size="xs" className="bg-white/92 backdrop-blur-xs">
            {getBlogCategoryLabel(post.category)}
          </Badge>
        </span>
      </Link>

      <div className="flex flex-1 flex-col justify-between px-2 pt-3.5 pb-1.5">
        <div>
          <h2 className="text-base sm:text-[17px] font-bold text-text-primary leading-snug line-clamp-1">
            <Link
              href={`/blog/${post.slug}`}
              className="transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:underline"
            >
              {post.title}
            </Link>
          </h2>

          <p className="mt-1.5 text-xs text-text-muted leading-relaxed line-clamp-2">
            {post.excerpt}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5 text-[11px] text-text-muted min-w-0">
            <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
            <time dateTime={post.publishedAtISO} className="truncate">
              {post.publishedAtPersian}
            </time>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">
              {toPersianDigits(post.readingMinutes)} دقیقه مطالعه
            </span>
          </div>

          <Button
            href={`/blog/${post.slug}`}
            variant="outline"
            size="xs"
            className="shrink-0 px-3.5"
            endIcon={<ArrowLeftIcon className="h-3.5 w-3.5" />}
          >
            مطالعه بیشتر
          </Button>
        </div>
      </div>
    </article>
  );
}
