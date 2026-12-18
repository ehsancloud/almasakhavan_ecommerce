import type { PaginatedResult } from "@/lib/admin/types";

export interface MockListQueryParams {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
}

/**
 * Pure client-side list query adapter mirroring the shape of a future paginated API endpoint.
 * Handles search, status filtering (`"all"` disables filtering), and bounded pagination.
 */
export function queryMockList<T>(
  source: readonly T[],
  params: MockListQueryParams,
  options: {
    getSearchText: (item: T) => string;
    getStatus?: (item: T) => string;
  },
): PaginatedResult<T> {
  const query = (params.search ?? "").trim().toLowerCase();
  const statusFilter = params.status ?? "all";
  const pageSize = Math.max(1, params.pageSize ?? 5);

  const filtered = source.filter((item) => {
    if (statusFilter !== "all" && options.getStatus) {
      if (options.getStatus(item) !== statusFilter) return false;
    }

    if (query) {
      const haystack = options.getSearchText(item).toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, params.page ?? 1), totalPages);
  const startIndex = (safePage - 1) * pageSize;

  return {
    items: filtered.slice(startIndex, startIndex + pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}
