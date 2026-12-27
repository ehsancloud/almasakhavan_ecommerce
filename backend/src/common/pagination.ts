import { z } from 'zod';
import { normalizeDigits, normalizeText } from './normalize';

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().optional().transform((v) => (v ? normalizeText(v) : undefined)),
  status: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  sort: z.string().optional(), // e.g. createdAt:desc | price:asc | -createdAt
});
export type ListQuery = z.infer<typeof listQuerySchema>;

export function parseListQuery(raw: Record<string, unknown>): ListQuery {
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) cleaned[k] = typeof v === 'string' ? normalizeDigits(v) : v;
  // Companion-frontend aliases: per_page, date_from/date_to, sort=-created_at
  if (cleaned.limit === undefined && cleaned.per_page !== undefined) cleaned.limit = cleaned.per_page;
  if (cleaned.from === undefined && cleaned.date_from !== undefined) cleaned.from = cleaned.date_from;
  if (cleaned.to === undefined && cleaned.date_to !== undefined) cleaned.to = cleaned.date_to;
  if (typeof cleaned.sort === 'string') {
    cleaned.sort = cleaned.sort.replace('created_at', 'createdAt').replace('updated_at', 'updatedAt');
  }
  return listQuerySchema.parse(cleaned);
}

export function pageMeta(page: number, limit: number, total: number) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  // Spec fields + snake_case duplicates the companion frontend paginator reads.
  return { page, limit, total, totalPages, per_page: limit, total_pages: totalPages };
}

export function dateRangeWhere(q: ListQuery, field = 'createdAt'): Record<string, unknown> {
  const range: Record<string, Date> = {};
  if (q.from) { const d = new Date(q.from); if (!Number.isNaN(d.getTime())) range.gte = d; }
  if (q.to) { const d = new Date(q.to); if (!Number.isNaN(d.getTime())) range.lte = d; }
  return Object.keys(range).length ? { [field]: range } : {};
}

export function orderByFromSort(sort: string | undefined, allowed: string[], fallback = 'createdAt'): Record<string, 'asc' | 'desc'> {
  if (!sort) return { [fallback]: 'desc' };
  let field = sort;
  let dir: 'asc' | 'desc' = 'asc';
  if (sort.includes(':')) {
    const [f, d] = sort.split(':');
    field = f ?? fallback;
    dir = d === 'desc' ? 'desc' : 'asc';
  } else if (sort.startsWith('-')) {
    field = sort.slice(1);
    dir = 'desc';
  }
  if (!allowed.includes(field)) field = fallback;
  return { [field]: dir };
}
