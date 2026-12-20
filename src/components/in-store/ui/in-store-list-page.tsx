"use client";

import { useMemo, useState, type ReactNode } from "react";
import { CloseIcon, EditIcon, SearchIcon } from "@/components/icons";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { AdminPagination } from "@/components/admin/ui/pagination";
import { AdminTableSkeleton } from "@/components/admin/ui/skeletons";
import { AdminEmptyState, AdminErrorState } from "@/components/admin/ui/states";
import {
  InStoreStatCard,
  type InStoreStatCardProps,
} from "@/components/in-store/ui/in-store-stat-card";
import type { BreadcrumbItem } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { queryMockList } from "@/lib/admin/mock-service";
import {
  IN_STORE_DATE_RANGE_OPTIONS,
  matchesDateRange,
} from "@/lib/in-store/date-filter";
import { toPersianDigits } from "@/lib/in-store/format";
import type { InStoreDateRangeKey } from "@/lib/in-store/types";
import { cn } from "@/lib/cn";
import { IS_LIVE_API } from "@/config/env";

export interface InStoreTableColumn<T> {
  key: string;
  header: string;
  cell: (item: T) => ReactNode;
  className?: string;
  headerClassName?: string;
}

export interface InStoreStatusOption {
  value: string;
  label: string;
}

export interface InStoreListPageProps<T> {
  title: string;
  subtitle?: string;
  breadcrumbItems?: BreadcrumbItem[];
  primaryAction?: ReactNode;
  stats: InStoreStatCardProps[];
  listTitle: string;
  listSubtitle?: string;
  items: readonly T[];
  columns: InStoreTableColumn<T>[];
  getRowKey: (item: T) => string;
  getSearchText: (item: T) => string;
  /** Returns ISO date string for the "بازه زمانی" filter. */
  getDate?: (item: T) => string;
  /** Returns status value for the "همه وضعیت‌ها" filter. */
  getStatus?: (item: T) => string;
  statusOptions?: InStoreStatusOption[];
  searchPlaceholder?: string;
  /** Convenience edit href (renders a standard pencil "ویرایش" button in the actions column). */
  getEditHref?: (item: T) => string;
  /** Custom action renderer when more than a single edit button is needed. */
  renderActions?: (item: T) => ReactNode;
  extraFilters?: ReactNode;
  pageSize?: number;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

/**
 * Reusable list-page template for `/in-store`:
 * Page Header → 3-4 Stat Cards → Card with search + date-range + status filter + table + pagination.
 */
export function InStoreListPage<T>({
  title,
  subtitle,
  breadcrumbItems,
  primaryAction,
  stats,
  listTitle,
  listSubtitle = "برای مشاهده جزئیات یا اصلاح هر مورد، از عملیات ردیف استفاده کنید.",
  items,
  columns,
  getRowKey,
  getSearchText,
  getDate,
  getStatus,
  statusOptions,
  searchPlaceholder = "جستجو در فهرست...",
  getEditHref,
  renderActions,
  extraFilters,
  pageSize = 5,
  loading = false,
  error = null,
  onRetry,
  emptyTitle = "موردی یافت نشد",
  emptyDescription = "عبارت جستجو یا فیلترهای انتخابی را تغییر دهید.",
  className,
}: InStoreListPageProps<T>) {
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState<InStoreDateRangeKey>("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const dateFiltered = useMemo(() => {
    if (!getDate || dateRange === "all") return items;
    return items.filter((item) => matchesDateRange(getDate(item), dateRange));
  }, [items, getDate, dateRange]);

  const result = useMemo(
    () =>
      queryMockList(
        dateFiltered,
        { search, status, page, pageSize },
        { getSearchText, getStatus },
      ),
    [dateFiltered, search, status, page, pageSize, getSearchText, getStatus],
  );

  const hasFilters =
    search.trim().length > 0 || dateRange !== "all" || status !== "all";
  const showActions = Boolean(renderActions || getEditHref);
  const showStatusFilter = Boolean(
    getStatus && statusOptions && statusOptions.length > 0,
  );
  const statsGridClass =
    stats.length === 3
      ? "grid grid-cols-1 gap-3.5 sm:grid-cols-3 xl:gap-4"
      : "grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4";

  return (
    <div className={cn("flex flex-col gap-5 sm:gap-6", className)}>
      <AdminPageHeader
        title={title}
        subtitle={subtitle}
        breadcrumbItems={breadcrumbItems}
        action={primaryAction}
      />

      {stats.length > 0 && (
        <section aria-label="خلاصه آماری" className={statsGridClass}>
          {stats.slice(0, 4).map((stat, index) => (
            <InStoreStatCard key={`${stat.title}-${index}`} {...stat} />
          ))}
        </section>
      )}

      <section className="overflow-hidden rounded-[24px] border border-border-subtle bg-surface-card shadow-card">
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-brand-dark sm:text-base">
              {listTitle}
            </h2>
            {listSubtitle && (
              <p className="mt-0.5 text-xs leading-5 text-text-muted">
                {listSubtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex h-10 w-full items-center gap-2 rounded-2xl border border-border-subtle bg-background/70 px-3 transition-colors focus-within:border-brand-primary focus-within:bg-white sm:w-64">
              <SearchIcon className="h-4 w-4 shrink-0 text-text-muted" />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full min-w-0 bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none sm:text-[13px]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  aria-label="پاک کردن جستجو"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-surface-light hover:text-brand-dark cursor-pointer"
                >
                  <CloseIcon className="h-3 w-3" />
                </button>
              )}
            </div>

            {getDate && (
              <select
                value={dateRange}
                onChange={(event) => {
                  setDateRange(event.target.value as InStoreDateRangeKey);
                  setPage(1);
                }}
                aria-label="فیلتر بازه زمانی"
                className="h-10 min-w-[144px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary transition-colors focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
              >
                {IN_STORE_DATE_RANGE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}

            {showStatusFilter && (
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                aria-label="فیلتر وضعیت"
                className="h-10 min-w-[144px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary transition-colors focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
              >
                <option value="all">همه وضعیت‌ها</option>
                {statusOptions?.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}

            {extraFilters}

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDateRange("all");
                  setStatus("all");
                  setPage(1);
                }}
                className="h-10 rounded-2xl border border-border-subtle px-3 text-xs font-bold text-rose-text transition-colors hover:bg-rose-soft cursor-pointer"
              >
                پاک کردن فیلترها
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <AdminTableSkeleton
            rows={pageSize}
            columns={Math.max(3, columns.length + (showActions ? 1 : 0))}
          />
        ) : error ? (
          <AdminErrorState description={error} onRetry={onRetry} />
        ) : result.items.length === 0 ? (
          <AdminEmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] text-start text-xs sm:text-[13px]">
                <thead>
                  <tr className="border-y border-border-subtle bg-background/60 text-[11px] text-text-muted sm:text-xs">
                    {columns.map((column) => (
                      <th
                        key={column.key}
                        scope="col"
                        className={cn(
                          "whitespace-nowrap px-4 py-3 text-start font-bold sm:px-5",
                          column.headerClassName,
                        )}
                      >
                        {column.header}
                      </th>
                    ))}
                    {showActions && (
                      <th
                        scope="col"
                        className="whitespace-nowrap px-4 py-3 text-end font-bold sm:px-5"
                      >
                        عملیات
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {result.items.map((item) => (
                    <tr
                      key={getRowKey(item)}
                      className="transition-colors hover:bg-background/70"
                    >
                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className={cn(
                            "px-4 py-3.5 align-middle sm:px-5",
                            column.className,
                          )}
                        >
                          {column.cell(item)}
                        </td>
                      ))}
                      {showActions && (
                        <td className="px-4 py-3.5 text-end align-middle sm:px-5">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {renderActions
                              ? renderActions(item)
                              : getEditHref && (
                                  <Button
                                    href={getEditHref(item)}
                                    variant="surface"
                                    size="xs"
                                    startIcon={<EditIcon className="h-3.5 w-3.5" />}
                                  >
                                    ویرایش
                                  </Button>
                                )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <AdminPagination
              page={result.page}
              totalItems={result.total}
              pageSize={result.pageSize}
              onPageChange={setPage}
              formatSummary={(from, to, total) =>
                IS_LIVE_API
                  ? `نمایش ${toPersianDigits(from)} تا ${toPersianDigits(to)} از ${toPersianDigits(total)} مورد`
                  : `نمایش ${toPersianDigits(from)} تا ${toPersianDigits(to)} از داده‌های نمونه`
              }
            />
          </>
        )}
      </section>
    </div>
  );
}
