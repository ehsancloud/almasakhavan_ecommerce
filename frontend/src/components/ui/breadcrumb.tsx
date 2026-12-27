import Link from "next/link";
import { ChevronLeftIcon } from "@/components/icons";
import { SITE_URL } from "@/data/site";
import { cn } from "@/lib/cn";

export interface BreadcrumbItem {
  /** Visible label (also used as the structured-data name). */
  label: string;
  /** Optional target; omit on the current (last) page. */
  href?: string;
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  /** "pill" = bordered surface strip (content pages), "plain" = bare text trail (panel pages). */
  variant?: "pill" | "plain";
  className?: string;
  /** Emit schema.org BreadcrumbList JSON-LD (set false when a page already outputs it). */
  includeJsonLd?: boolean;
  /** Canonical URL of the current page, used only in the structured data. */
  currentHref?: string;
}

function absoluteUrl(href: string): string {
  if (/^https?:\/\//.test(href)) return href;
  return `${SITE_URL}${href.startsWith("/") ? href : `/${href}`}`;
}

/**
 * Reusable RTL breadcrumb trail: clickable parent levels, a non-clickable current page,
 * mobile truncation of long names, and schema.org BreadcrumbList structured data.
 */
export function Breadcrumb({
  items,
  variant = "pill",
  className,
  includeJsonLd = true,
  currentHref,
}: BreadcrumbProps) {
  if (items.length === 0) return null;

  const isPill = variant === "pill";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => {
      const position = index + 1;
      const isLast = index === items.length - 1;
      const resolvedHref = item.href ?? (isLast ? currentHref : undefined);
      return {
        "@type": "ListItem",
        position,
        name: item.label,
        ...(resolvedHref ? { item: absoluteUrl(resolvedHref) } : {}),
      };
    }),
  };

  return (
    <>
      <nav
        aria-label="مسیر صفحه"
        className={cn(
          "min-w-0 max-w-full text-xs text-text-muted",
          isPill &&
            "rounded-2xl border border-brand-primary/10 bg-[#EEF4E5] px-3.5 py-2.5 sm:px-4",
          className,
        )}
      >
        <ol className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;

            return (
              <li
                key={`${item.label}-${index}`}
                className="flex min-w-0 items-center gap-1.5"
              >
                {isLast || !item.href ? (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    className={cn(
                      "truncate font-bold text-brand-dark",
                      isLast ? "max-w-[52vw] sm:max-w-[360px]" : "max-w-[40vw] sm:max-w-none",
                    )}
                  >
                    {item.label}
                  </span>
                ) : (
                  <Link
                    href={item.href}
                    className="block max-w-[32vw] truncate transition-colors hover:text-brand-primary sm:max-w-none"
                  >
                    {item.label}
                  </Link>
                )}
                {!isLast && (
                  <ChevronLeftIcon
                    aria-hidden="true"
                    className="h-3 w-3 shrink-0 opacity-60"
                  />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {includeJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      )}
    </>
  );
}