"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { toPersianDigits } from "@/lib/admin/format";
import { cn } from "@/lib/cn";

export interface AdminPaginationProps {
  page: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  formatSummary?: (from: number, to: number, total: number) => string;
  className?: string;
}

function buildPageRange(current: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);

  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push("ellipsis");
  pages.push(totalPages);

  return pages;
}

/**
 * Shared RTL pagination bar:
 * "نمایش ۱ تا ۵ از N مورد" + "قبلی ۱ ۲ ۳ بعدی"
 */
export function AdminPagination({
  page,
  totalItems,
  pageSize,
  onPageChange,
  formatSummary,
  className,
}: AdminPaginationProps) {
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const from = totalItems === 0 ? 0 : (safePage - 1) * safePageSize + 1;
  const to = totalItems === 0 ? 0 : Math.min(totalItems, safePage * safePageSize);
  const range = buildPageRange(safePage, totalPages);

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-between gap-3 border-t border-border-subtle px-5 py-3.5 sm:flex-row sm:px-6",
        className,
      )}
    >
      <p className="text-xs text-text-muted tabular-nums">
        {totalItems === 0
          ? "موردی برای نمایش وجود ندارد"
          : formatSummary
            ? formatSummary(from, to, totalItems)
            : `نمایش ${toPersianDigits(from)} تا ${toPersianDigits(to)} از ${toPersianDigits(totalItems)} مورد`}
      </p>

      <nav aria-label="صفحه‌بندی جدول" className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          className="inline-flex h-9 items-center gap-1 rounded-full border border-border-subtle bg-white px-3 text-xs font-bold text-text-primary transition-colors hover:bg-surface-light hover:text-brand-dark disabled:pointer-events-none disabled:bg-disabled-bg disabled:text-disabled-text cursor-pointer"
        >
          <ChevronRightIcon className="h-3.5 w-3.5" />
          قبلی
        </button>

        {range.map((item, index) =>
          item === "ellipsis" ? (
            <span
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className="px-1.5 text-xs text-text-muted"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === safePage ? "page" : undefined}
              className={cn(
                "flex h-9 min-w-9 items-center justify-center rounded-full px-2.5 text-xs font-bold tabular-nums transition-colors cursor-pointer",
                item === safePage
                  ? "bg-brand-primary text-white"
                  : "border border-transparent text-text-primary hover:bg-surface-light hover:text-brand-dark",
              )}
            >
              {toPersianDigits(item)}
            </button>
          ),
        )}

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          className="inline-flex h-9 items-center gap-1 rounded-full border border-border-subtle bg-white px-3 text-xs font-bold text-text-primary transition-colors hover:bg-surface-light hover:text-brand-dark disabled:pointer-events-none disabled:bg-disabled-bg disabled:text-disabled-text cursor-pointer"
        >
          بعدی
          <ChevronLeftIcon className="h-3.5 w-3.5" />
        </button>
      </nav>
    </div>
  );
}
