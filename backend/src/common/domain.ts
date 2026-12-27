import sanitizeHtml from 'sanitize-html';

// ---- Money (Toman integers) ----
export const money = (v: bigint | number): number => Number(v);
export function assertMoneyInteger(v: number): number {
  if (!Number.isInteger(v) || v < 0) throw new Error('مبلغ باید عدد صحیح نامنفی (تومان) باشد');
  return v;
}
export function discountPercent(price: bigint, compareAt: bigint | null | undefined): number {
  if (!compareAt || compareAt <= price || compareAt === 0n) return 0;
  return Math.round((Number(compareAt - price) / Number(compareAt)) * 100);
}
/** Display label for a variant: admin title wins, else derive from grams. */
export function variantLabel(v: { title?: string | null; weightGrams?: number | null; weightKg?: number | null }): string {
  const title = v.title?.trim();
  if (title) return title;
  const grams = v.weightGrams ?? (v.weightKg ? v.weightKg * 1000 : 0);
  if (grams >= 1000 && grams % 1000 === 0) return `${(grams / 1000).toLocaleString('fa-IR')} کیلوگرم`;
  if (grams > 0) return `${grams.toLocaleString('fa-IR')} گرم`;
  return '';
}

export type StockState = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
export function stockState(stock: number, reserved: number, threshold: number): StockState {
  const available = stock - reserved;
  if (available <= 0) return 'OUT_OF_STOCK';
  if (available <= threshold) return 'LOW_STOCK';
  return 'IN_STOCK';
}

// ---- Totals: subtotal -> coupon -> shipping (free threshold / FREE_SHIPPING) -> payable ----
export interface CartLine { unitPrice: bigint; quantity: number }
export interface CouponLike {
  type: 'PERCENT' | 'FIXED' | 'FREE_SHIPPING';
  value: bigint;
  maxDiscount?: bigint | null;
  minOrderAmount: bigint;
  maxUses?: number | null;
  usedCount: number;
  startsAt?: Date | null;
  endsAt?: Date | null;
  oncePerCustomer: boolean;
  status: string;
}
export interface Totals { subtotal: bigint; discountTotal: bigint; shippingCost: bigint; total: bigint }

export function computeTotals(
  lines: CartLine[],
  opts: {
    coupon?: CouponLike | null;
    shippingBaseCost?: bigint;
    freeShippingThreshold?: bigint | null;
  } = {},
): Totals {
  const subtotal = lines.reduce((acc, l) => acc + l.unitPrice * BigInt(l.quantity), 0n);
  let discountTotal = 0n;
  let freeShipping = false;
  const coupon = opts.coupon ?? null;
  if (coupon) {
    if (coupon.type === 'PERCENT') {
      const pct = coupon.value > 100n ? 100n : coupon.value;
      discountTotal = (subtotal * pct) / 100n;
      if (coupon.maxDiscount != null && discountTotal > coupon.maxDiscount) discountTotal = coupon.maxDiscount;
    } else if (coupon.type === 'FIXED') {
      discountTotal = coupon.value > subtotal ? subtotal : coupon.value;
    } else if (coupon.type === 'FREE_SHIPPING') {
      freeShipping = true;
    }
  }
  if (discountTotal > subtotal) discountTotal = subtotal;
  let shippingCost = opts.shippingBaseCost ?? 0n;
  const afterDiscount = subtotal - discountTotal;
  if (freeShipping) shippingCost = 0n;
  else if (opts.freeShippingThreshold != null && afterDiscount >= opts.freeShippingThreshold) shippingCost = 0n;
  if (lines.length === 0) shippingCost = 0n;
  return { subtotal, discountTotal, shippingCost, total: afterDiscount + shippingCost };
}

export type CouponErrorCode =
  | 'COUPON_NOT_FOUND' | 'COUPON_INACTIVE' | 'COUPON_NOT_STARTED' | 'COUPON_EXPIRED'
  | 'COUPON_USAGE_LIMIT' | 'COUPON_MIN_ORDER' | 'COUPON_ONCE_PER_CUSTOMER';

export function validateCoupon(
  coupon: CouponLike | null | undefined,
  ctx: { subtotal: bigint; now?: Date; alreadyRedeemedByCustomer?: boolean },
): { ok: true } | { ok: false; code: CouponErrorCode; message: string } {
  const now = ctx.now ?? new Date();
  if (!coupon) return { ok: false, code: 'COUPON_NOT_FOUND', message: 'کد تخفیف یافت نشد' };
  if (coupon.status !== 'ACTIVE') return { ok: false, code: 'COUPON_INACTIVE', message: 'کد تخفیف فعال نیست' };
  if (coupon.startsAt && now < coupon.startsAt) return { ok: false, code: 'COUPON_NOT_STARTED', message: 'کد تخفیف هنوز فعال نشده است' };
  if (coupon.endsAt && now > coupon.endsAt) return { ok: false, code: 'COUPON_EXPIRED', message: 'کد تخفیف منقضی شده است' };
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses)
    return { ok: false, code: 'COUPON_USAGE_LIMIT', message: 'ظرفیت استفاده از کد تخفیف تکمیل شده است' };
  if (ctx.subtotal < coupon.minOrderAmount)
    return { ok: false, code: 'COUPON_MIN_ORDER', message: 'حداقل مبلغ سفارش برای این کد تخفیف رعایت نشده است' };
  if (coupon.oncePerCustomer && ctx.alreadyRedeemedByCustomer)
    return { ok: false, code: 'COUPON_ONCE_PER_CUSTOMER', message: 'این کد تخفیف قبلاً توسط شما استفاده شده است' };
  return { ok: true };
}

// ---- Stock ----
export function applyStockDelta(current: number, delta: number): number {
  const next = current + delta;
  if (next < 0) throw new Error('موجودی انبار نمی‌تواند منفی شود');
  return next;
}
export function reservationExpired(expiresAt: Date, now = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}

// ---- Ledger ----
export interface LedgerLike { debit: bigint; credit: bigint }
export function partyBalance(
  openingBalance: bigint,
  openingType: 'DEBTOR' | 'CREDITOR' | 'NONE',
  entries: LedgerLike[],
): bigint {
  // Positive = party owes us (debtor). Opening DEBTOR adds, CREDITOR subtracts.
  let balance = openingType === 'DEBTOR' ? openingBalance : openingType === 'CREDITOR' ? -openingBalance : 0n;
  for (const e of entries) balance += e.debit - e.credit;
  return balance;
}
export function reversalEntry(entry: LedgerLike): LedgerLike {
  return { debit: entry.credit, credit: entry.debit };
}

// ---- Cheques ----
export type ChequeStatusLike = 'PENDING' | 'CLEARED' | 'UNPAID' | 'BOUNCED' | 'CANCELED';
const CHEQUE_TRANSITIONS: Record<ChequeStatusLike, ChequeStatusLike[]> = {
  PENDING: ['CLEARED', 'UNPAID', 'BOUNCED', 'CANCELED'],
  CLEARED: ['BOUNCED'], // bounced after clearing reverses the entry
  UNPAID: ['CLEARED', 'BOUNCED', 'CANCELED'],
  BOUNCED: ['CLEARED', 'CANCELED'],
  CANCELED: [],
};
export function canTransitionCheque(from: ChequeStatusLike, to: ChequeStatusLike): boolean {
  return (CHEQUE_TRANSITIONS[from] ?? []).includes(to);
}
export function chequeReminderDue(
  cheque: { dueDate: Date; reminderEnabled: boolean; reminderDaysBefore: number; reminderSentAt?: Date | null; status: string },
  now = new Date(),
  defaultDays = 3,
): boolean {
  if (!cheque.reminderEnabled || cheque.reminderSentAt || cheque.status !== 'PENDING') return false;
  const days = cheque.reminderDaysBefore ?? defaultDays;
  const startOfToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const dueDay = Date.UTC(cheque.dueDate.getUTCFullYear(), cheque.dueDate.getUTCMonth(), cheque.dueDate.getUTCDate());
  const diffDays = Math.round((dueDay - startOfToday) / 86_400_000);
  return diffDays >= 0 && diffDays <= days;
}

// ---- Reviews / rating ----
export function recalcRating(reviews: Array<{ rating: number; status: string }>): { ratingAvg: number; reviewCount: number } {
  const approved = reviews.filter((r) => r.status === 'APPROVED');
  if (approved.length === 0) return { ratingAvg: 0, reviewCount: 0 };
  const avg = approved.reduce((a, r) => a + r.rating, 0) / approved.length;
  return { ratingAvg: Math.round(avg * 10) / 10, reviewCount: approved.length };
}

// ---- Blog HTML sanitization (allowlist) ----
export function sanitizeBlogHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'strong', 'em', 'u', 's', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'a', 'img', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span', 'div'],
    allowedAttributes: { a: ['href', 'title', 'rel', 'target'], img: ['src', 'alt', 'title'], '*': ['class'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: { a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }) },
  });
}
export function readingMinutes(html: string): number {
  const words = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

// ---- SMS templates ----
export const SMS_VARIABLES = ['code', 'orderNumber', 'dueDate', 'amount', 'name', 'storeName'] as const;
export function renderSmsTemplate(body: string, vars: Record<string, string | number>): string {
  return body.replace(/\{(\w+)\}/g, (m, key: string) =>
    (SMS_VARIABLES as readonly string[]).includes(key) && vars[key] !== undefined ? String(vars[key]) : m,
  );
}
export function validateSmsTemplate(key: string, body: string): string | null {
  const used = [...body.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  const bad = used.filter((v) => !(SMS_VARIABLES as readonly string[]).includes(v ?? ''));
  if (bad.length) return `متغیر غیرمجاز در قالب پیامک: ${bad.join(', ')}`;
  if ((key === 'otp' || key === 'admin-otp') && !body.includes('{code}')) return 'قالب کد ورود باید شامل {code} باشد';
  return null;
}

// ---- Order status flow ----
export const ORDER_FLOW = ['PENDING_REVIEW', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED'] as const;
export function orderTimeline(status: string): Array<{ key: string; done: boolean }> {
  const idx = (ORDER_FLOW as readonly string[]).indexOf(status);
  return ORDER_FLOW.map((key, i) => ({ key, done: idx >= 0 && i <= idx }));
}
export function growthPercent(current: number, previous: number): number {
  if (previous === 0) return current === 0 ? 0 : 100;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}
