"use client";

import { useMemo, useState, type ReactNode } from "react";
import { CloseIcon, SearchIcon } from "@/components/icons";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { AdminPagination } from "@/components/admin/ui/pagination";
import { AdminTableSkeleton } from "@/components/admin/ui/skeletons";
import { AdminStatCard, type AdminStatCardProps } from "@/components/admin/ui/stat-card";
import { AdminEmptyState, AdminErrorState } from "@/components/admin/ui/states";
import type { BreadcrumbItem } from "@/components/ui/breadcrumb";
import { queryMockList } from "@/lib/admin/mock-service";
import { cn } from "@/lib/cn";

export interface AdminTableColumn<T> {
  key: string;
  header: string;
  cell: (item: T) => ReactNode;
  className?: string;
  headerClassName?: string;
}

export interface AdminStatusOption {
  value: string;
  label: string;
}

export interface AdminListPageProps<T> {
  title: string;
  subtitle?: string;
  breadcrumbItems?: BreadcrumbItem[];
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
  stats: AdminStatCardProps[];
  listTitle: string;
  listSubtitle?: string;
  items: readonly T[];
  columns: AdminTableColumn<T>[];
  getRowKey: (item: T) => string;
  /** Used by the built-in search input. */
  getSearchText: (item: T) => string;
  /** Used by the built-in status filter dropdown ("همه وضعیت‌ها"). */
  getStatus?: (item: T) => string;
  statusOptions?: AdminStatusOption[];
  searchPlaceholder?: string;
  /** Renders the "عملیات" column for each row. */
  renderActions?: (item: T) => ReactNode;
  /** Optional extra controls placed beside search & status filter. */
  extraFilters?: ReactNode;
  pageSize?: number;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  className?: string;
}

/**
 * Reusable Stage 1 List Page pattern:
 * Page Header → 4 Stat Cards → Search/Filter Card + Responsive Table + Pagination.
 * Search, status filter, and pagination work directly on mock arrays out of the box.
 */
export function AdminListPage<T>({
  title,
  subtitle,
  breadcrumbItems,
  primaryAction,
  secondaryAction,
  stats,
  listTitle,
  listSubtitle,
  items,
  columns,
  getRowKey,
  getSearchText,
  getStatus,
  statusOptions,
  searchPlaceholder = "جستجو در فهرست...",
  renderActions,
  extraFilters,
  pageSize = 5,
  loading = false,
  error = null,
  onRetry,
  emptyTitle = "موردی یافت نشد",
  emptyDescription,
  emptyAction,
  className,
}: AdminListPageProps<T>) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const result = useMemo(
    () =>
      queryMockList(
        items,
        { search, status, page, pageSize },
        { getSearchText, getStatus },
      ),
    [items, search, status, page, pageSize, getSearchText, getStatus],
  );

  const hasFilters = search.trim().length > 0 || status !== "all";
  const showStatusFilter = Boolean(getStatus && statusOptions && statusOptions.length > 0);
  const totalColumnCount = columns.length + (renderActions ? 1 : 0);

  return (
    <div className={cn("flex flex-col gap-5 sm:gap-6", className)}>
      <AdminPageHeader
        title={title}
        subtitle={subtitle}
        breadcrumbItems={breadcrumbItems}
        action={primaryAction}
        secondaryAction={secondaryAction}
      />

      {stats.length > 0 && (
        <section
          aria-label="شاخص‌های آماری"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4"
        >
          {stats.slice(0, 4).map((stat, index) => (
            <AdminStatCard key={`${stat.title}-${index}`} {...stat} />
          ))}
        </section>
      )}

      <section className="overflow-hidden rounded-[24px] border border-border-subtle bg-surface-card shadow-card">
        <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between sm:p-6">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-brand-dark sm:text-base">{listTitle}</h2>
            {listSubtitle && (
              <p className="mt-0.5 text-xs leading-5 text-text-muted">{listSubtitle}</p>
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

            {showStatusFilter && (
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                aria-label="فیلتر وضعیت"
                className="h-10 min-w-[148px] cursor-pointer rounded-2xl border border-border-subtle bg-background/70 px-3 text-xs font-bold text-text-primary transition-colors focus:border-brand-primary focus:bg-white focus:outline-none sm:text-[13px]"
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
          <AdminTableSkeleton rows={pageSize} columns={Math.max(3, totalColumnCount)} />
        ) : error ? (
          <AdminErrorState description={error} onRetry={onRetry} />
        ) : result.items.length === 0 ? (
          <AdminEmptyState
            title={emptyTitle}
            description={emptyDescription}
            action={emptyAction}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-start text-xs sm:text-[13px]">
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
                    {renderActions && (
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
                          className={cn("px-4 py-3.5 align-middle sm:px-5", column.className)}
                        >
                          {column.cell(item)}
                        </td>
                      ))}
                      {renderActions && (
                        <td className="px-4 py-3.5 text-end align-middle sm:px-5">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {renderActions(item)}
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
            />
          </>
        )}
      </section>
    </div>
  );
}
