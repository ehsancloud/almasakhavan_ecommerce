import { describe, expect, it } from 'vitest';
import {
  computeTotals, validateCoupon, applyStockDelta, partyBalance, reversalEntry,
  canTransitionCheque, chequeReminderDue, recalcRating, sanitizeBlogHtml,
  renderSmsTemplate, validateSmsTemplate, discountPercent, stockState, growthPercent,
} from '../src/common/domain';
import {
  normalizeDigits, normalizeText, normalizeMobile, isValidNationalCode, isValidPostalCode, slugify,
} from '../src/common/normalize';
import { groupByJalali, jalaliKey, toJalaliDate } from '../src/common/jalali';
import { parseListQuery, pageMeta } from '../src/common/pagination';
import { sniffImageType } from '../src/modules/core/storage';
import { encryptSecret, decryptSecret } from '../src/modules/core/adapters';

describe('normalization', () => {
  it('converts Persian/Arabic digits', () => {
    expect(normalizeDigits('۰۹۱۲٣٤')).toBe('091234');
  });
  it('normalizes Arabic ي/ك', () => {
    expect(normalizeText('برنج  يزدى كرمان')).toBe('برنج یزدی کرمان');
  });
  it('normalizes mobiles to 09XXXXXXXXX', () => {
    expect(normalizeMobile('+989123456789')).toBe('09123456789');
    expect(normalizeMobile('00989123456789')).toBe('09123456789');
    expect(normalizeMobile('9123456789')).toBe('09123456789');
    expect(normalizeMobile('۰۹۱۲۳۴۵۶۷۸۹')).toBe('09123456789');
    expect(normalizeMobile('123')).toBeNull();
    expect(normalizeMobile('08123456789')).toBeNull();
  });
  it('validates national code checksum', () => {
    expect(isValidNationalCode('0499370899')).toBe(true);
    expect(isValidNationalCode('0499370898')).toBe(false);
    expect(isValidNationalCode('1111111111')).toBe(false);
    expect(isValidNationalCode('123')).toBe(false);
  });
  it('validates postal code', () => {
    expect(isValidPostalCode('3812345678')).toBe(true);
    expect(isValidPostalCode('381234567')).toBe(false);
  });
  it('slugifies Persian titles', () => {
    expect(slugify('برنج طارم هاشمی')).toBe('brnj-tarm-hashmy');
    expect(slugify('Hello World!')).toBe('hello-world');
  });
});

describe('money / totals / coupon (rule 2 & 3)', () => {
  const lines = [{ unitPrice: 1000000n, quantity: 2 }, { unitPrice: 500000n, quantity: 1 }];
  it('subtotal -> coupon -> shipping -> payable', () => {
    const totals = computeTotals(lines, {
      coupon: { type: 'PERCENT', value: 10n, minOrderAmount: 0n, usedCount: 0, oncePerCustomer: false, status: 'ACTIVE' },
      shippingBaseCost: 80000n,
    });
    expect(totals).toEqual({ subtotal: 2500000n, discountTotal: 250000n, shippingCost: 80000n, total: 2330000n });
  });
  it('free shipping above threshold and by coupon', () => {
    expect(computeTotals(lines, { shippingBaseCost: 80000n, freeShippingThreshold: 2000000n }).shippingCost).toBe(0n);
    expect(computeTotals(lines, {
      coupon: { type: 'FREE_SHIPPING', value: 0n, minOrderAmount: 0n, usedCount: 0, oncePerCustomer: false, status: 'ACTIVE' },
      shippingBaseCost: 80000n,
    }).shippingCost).toBe(0n);
  });
  it('caps percent discount and fixed discount at subtotal', () => {
    const capped = computeTotals(lines, {
      coupon: { type: 'PERCENT', value: 50n, maxDiscount: 100000n, minOrderAmount: 0n, usedCount: 0, oncePerCustomer: false, status: 'ACTIVE' },
    });
    expect(capped.discountTotal).toBe(100000n);
    const fixed = computeTotals(lines, {
      coupon: { type: 'FIXED', value: 99999999n, minOrderAmount: 0n, usedCount: 0, oncePerCustomer: false, status: 'ACTIVE' },
    });
    expect(fixed.discountTotal).toBe(2500000n);
    expect(fixed.total).toBe(0n);
  });
  it('coupon validation edges', () => {
    const base = { type: 'PERCENT' as const, value: 10n, minOrderAmount: 100000n, usedCount: 0, oncePerCustomer: false, status: 'ACTIVE' };
    expect(validateCoupon(base, { subtotal: 500000n }).ok).toBe(true);
    expect(validateCoupon(null, { subtotal: 1n })).toMatchObject({ ok: false, code: 'COUPON_NOT_FOUND' });
    expect(validateCoupon({ ...base, status: 'DISABLED' }, { subtotal: 500000n })).toMatchObject({ code: 'COUPON_INACTIVE' });
    expect(validateCoupon({ ...base, endsAt: new Date('2020-01-01') }, { subtotal: 500000n })).toMatchObject({ code: 'COUPON_EXPIRED' });
    expect(validateCoupon({ ...base, startsAt: new Date('2999-01-01') }, { subtotal: 500000n })).toMatchObject({ code: 'COUPON_NOT_STARTED' });
    expect(validateCoupon({ ...base, maxUses: 3, usedCount: 3 }, { subtotal: 500000n })).toMatchObject({ code: 'COUPON_USAGE_LIMIT' });
    expect(validateCoupon(base, { subtotal: 50000n })).toMatchObject({ code: 'COUPON_MIN_ORDER' });
    expect(validateCoupon({ ...base, oncePerCustomer: true }, { subtotal: 500000n, alreadyRedeemedByCustomer: true }))
      .toMatchObject({ code: 'COUPON_ONCE_PER_CUSTOMER' });
  });
  it('discount percent + stock state', () => {
    expect(discountPercent(800n, 1000n)).toBe(20);
    expect(discountPercent(1000n, null)).toBe(0);
    expect(stockState(10, 2, 5)).toBe('IN_STOCK');
    expect(stockState(6, 2, 5)).toBe('LOW_STOCK');
    expect(stockState(2, 2, 5)).toBe('OUT_OF_STOCK');
  });
});

describe('stock (rule 1)', () => {
  it('never goes negative', () => {
    expect(applyStockDelta(10, -3)).toBe(7);
    expect(() => applyStockDelta(2, -3)).toThrow();
  });
});

describe('ledger + cheques (rules 6 & 7)', () => {
  it('balance derived from opening + entries', () => {
    expect(partyBalance(100n, 'DEBTOR', [{ debit: 50n, credit: 30n }])).toBe(120n);
    expect(partyBalance(100n, 'CREDITOR', [{ debit: 150n, credit: 0n }])).toBe(50n);
    expect(partyBalance(0n, 'NONE', [])).toBe(0n);
  });
  it('reversal swaps debit/credit', () => {
    expect(reversalEntry({ debit: 10n, credit: 0n })).toEqual({ debit: 0n, credit: 10n });
  });
  it('cheque transitions', () => {
    expect(canTransitionCheque('PENDING', 'CLEARED')).toBe(true);
    expect(canTransitionCheque('CLEARED', 'BOUNCED')).toBe(true);
    expect(canTransitionCheque('CANCELED', 'CLEARED')).toBe(false);
    expect(canTransitionCheque('CLEARED', 'PENDING')).toBe(false);
  });
  it('reminder due N days before, once', () => {
    const now = new Date('2026-03-17T10:00:00Z');
    const base = { reminderEnabled: true, reminderDaysBefore: 3, status: 'PENDING', reminderSentAt: null };
    expect(chequeReminderDue({ ...base, dueDate: new Date('2026-03-20T00:00:00Z') }, now)).toBe(true);
    expect(chequeReminderDue({ ...base, dueDate: new Date('2026-03-25T00:00:00Z') }, now)).toBe(false);
    expect(chequeReminderDue({ ...base, dueDate: new Date('2026-03-20T00:00:00Z'), reminderSentAt: now }, now)).toBe(false);
    expect(chequeReminderDue({ ...base, dueDate: new Date('2026-03-20T00:00:00Z'), status: 'CLEARED' }, now)).toBe(false);
  });
});

describe('reviews / blog / sms templates (rule 8)', () => {
  it('rating counts only approved reviews', () => {
    expect(recalcRating([
      { rating: 5, status: 'APPROVED' }, { rating: 3, status: 'APPROVED' }, { rating: 1, status: 'PENDING' },
    ])).toEqual({ ratingAvg: 4, reviewCount: 2 });
    expect(recalcRating([])).toEqual({ ratingAvg: 0, reviewCount: 0 });
  });
  it('sanitizes blog HTML allowlist', () => {
    const clean = sanitizeBlogHtml('<p onclick="x()">سلام</p><script>alert(1)</script><a href="javascript:evil()">لینک</a>');
    expect(clean).not.toContain('script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('سلام');
  });
  it('sms template variables whitelist + OTP must contain code', () => {
    expect(renderSmsTemplate('کد: {code}', { code: '123456' })).toBe('کد: 123456');
    expect(validateSmsTemplate('otp', 'بدون کد')).not.toBeNull();
    expect(validateSmsTemplate('otp', 'کد {code} {hack}')).not.toBeNull();
    expect(validateSmsTemplate('otp', 'کد {code}')).toBeNull();
  });
});

describe('jalali + pagination + misc', () => {
  it('converts and groups by Jalali month', () => {
    expect(toJalaliDate(new Date('2026-03-21T00:00:00Z'))).toEqual({ jy: 1405, jm: 1, jd: 1 });
    const grouped = groupByJalali([
      { date: new Date('2026-03-21T00:00:00Z'), v: 100 },
      { date: new Date('2026-04-01T00:00:00Z'), v: 50 },
      { date: new Date('2026-05-01T00:00:00Z'), v: 70 },
    ], 'month', (r) => r.v);
    expect(grouped[0]).toEqual({ period: '1405/01', total: 150, count: 2 });
    expect(jalaliKey(new Date('2026-03-21T00:00:00Z'), 'day')).toBe('1405/01/01');
  });
  it('list query caps limit at 100 and accepts frontend aliases', () => {
    expect(parseListQuery({ page: '2', per_page: '5', date_from: '2026-01-01' }))
      .toMatchObject({ page: 2, limit: 5, from: '2026-01-01' });
    expect(() => parseListQuery({ limit: '101' })).toThrow();
    expect(pageMeta(1, 20, 45)).toMatchObject({ totalPages: 3, per_page: 20, total_pages: 3 });
  });
  it('growth percent', () => {
    expect(growthPercent(150, 100)).toBe(50);
    expect(growthPercent(10, 0)).toBe(100);
    expect(growthPercent(0, 0)).toBe(0);
  });
  it('sniffs image magic bytes', () => {
    expect(sniffImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(sniffImageType(Buffer.from('not an image'))).toBeNull();
  });
  it('encrypts payment secrets at rest (AES-256-GCM)', () => {
    process.env.PAYMENT_SECRET_KEY = 'a'.repeat(64);
    const enc = encryptSecret('merchant-123');
    expect(enc).not.toContain('merchant-123');
    expect(decryptSecret(enc)).toBe('merchant-123');
  });
});
