import 'reflect-metadata';
import { describe, expect, it, beforeEach } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import { FakePrisma } from './fake-prisma';
import { CoreService } from '../src/modules/core/core.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { CommerceService, buildPaymentCallbackRedirectUrl } from '../src/modules/commerce/commerce.service';
import { CustomerController } from '../src/modules/commerce/customer.controller';
import { AdminService } from '../src/modules/admin/admin.service';
import { PosService } from '../src/modules/pos/pos.service';
import { PaymentService } from '../src/modules/core/adapters';
import { JobsService } from '../src/modules/core/jobs';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { SmsService } from '../src/modules/core/adapters';
import type { AuthUser } from '../src/common/auth';

const adminActor: AuthUser = {
  id: 'admin-1', mobile: '09120000001', email: 'admin@almasakhavan.ir',
  fullName: 'مدیر کل', type: 'ADMIN', roleKey: 'SUPER_ADMIN', permissions: ['*'],
};

function setup() {
  const fake = new FakePrisma();
  const prisma = fake as unknown as PrismaService;
  const sentSms: Array<{ mobile: string; key: string; vars: Record<string, string | number> }> = [];
  const sms = {
    sendTemplate: async (mobile: string, key: string, vars: Record<string, string | number>) => {
      sentSms.push({ mobile, key, vars });
      return true;
    },
    sendRaw: async () => true,
  } as unknown as SmsService;
  const core = new CoreService(prisma);
  const jwt = new JwtService({ secret: 'test-secret-at-least-16-chars' });
  const auth = new AuthService(prisma, jwt, sms);
  const jobs = new JobsService(prisma, sms, core);
  const commerce = new CommerceService(prisma, core, new PaymentService(prisma), sms, jobs, auth);
  const admin = new AdminService(prisma, core);
  const pos = new PosService(prisma, core, sms);

  fake.seed('role', [{ id: 'role-customer', key: 'CUSTOMER', nameFa: 'مشتری' }]);
  fake.seed('category', [{ id: 'cat-1', name: 'طارم', slug: 'tarom', status: 'ACTIVE', sortOrder: 0 }]);
  fake.seed('product', [{
    id: 'prod-1', name: 'برنج طارم هاشمی', slug: 'tarom-hashemi', description: '', categoryId: 'cat-1',
    status: 'ACTIVE', qualityGrade: 'GRADE_1', badges: [], ratingAvg: 0, reviewCount: 0,
    saleUnit: 'bag', manageStock: true, salesCount: 0,
  }]);
  fake.seed('productVariant', [{
    id: 'var-1', productId: 'prod-1', weightKg: 5, sku: 'tarom-5kg', price: 1000000n,
    compareAtPrice: 1200000n, stock: 10, reservedStock: 0, lowStockThreshold: 2, active: true, isDefault: true,
  }]);
  fake.seed('shippingMethod', [{
    id: 'ship-1', name: 'پست پیشتاز', baseCost: 80000n, freeShippingThreshold: 2000000n,
    deliveryTimeText: '۳ تا ۵ روز', sortOrder: 0, active: true,
  }]);
  fake.seed('coupon', [{
    id: 'coupon-1', title: '۱۰٪', code: 'WELCOME10', type: 'PERCENT', value: 10n,
    maxUses: 100, usedCount: 0, minOrderAmount: 0n, maxDiscount: null,
    startsAt: null, endsAt: null, oncePerCustomer: true, status: 'ACTIVE',
  }]);
  fake.seed('sequenceCounter', [
    { id: 'seq-order', key: 'order', value: 10000 },
    { id: 'seq-ticket', key: 'ticket', value: 200 },
    { id: 'seq-invoice', key: 'sales-invoice', value: 1000 },
    { id: 'seq-purchase', key: 'purchase', value: 200 },
    { id: 'seq-payment', key: 'payment-doc', value: 300 },
  ]);
  return { fake, prisma, core, auth, commerce, admin, pos, sentSms, jobs };
}

const address = {
  province: 'مرکزی', city: 'اراک', fullAddress: 'خیابان امام، پلاک ۱',
  postalCode: '3812345678', receiverName: 'مشتری نمونه', receiverMobile: '09123456789',
};

describe('OTP login + refresh rotation (e2e-style, mocked Prisma)', () => {
  it('registers, verifies OTP, rotates refresh, detects reuse', async () => {
    const { auth, sentSms, fake } = setup();
    await auth.requestOtp('09123456789', 'REGISTER');
    const code = String(sentSms.at(-1)?.vars.code);
    expect(code).toMatch(/^\d{6}$/);
    // wrong code is rejected and counts an attempt
    await expect(auth.verifyOtp('09123456789', '000000', 'REGISTER')).rejects.toMatchObject({ code: 'OTP_INVALID' });
    await auth.verifyOtp('09123456789', code, 'REGISTER');
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    expect(fake.rows('party')).toHaveLength(1); // unified Party created
    const tokens = await auth.issueTokens(user);
    expect(tokens.accessToken).toBeTruthy();
    const rotated = await auth.refresh(tokens.refreshToken);
    expect(rotated.refreshToken).not.toBe(tokens.refreshToken);
    // Immediate reuse = concurrent tab presenting the just-rotated cookie:
    // grace window issues a fresh pair instead of logging everyone out.
    const grace = await auth.refresh(tokens.refreshToken);
    expect(grace.refreshToken).toBeTruthy();
    // Aged reuse (revoked minutes ago) is still theft: family revoked.
    for (const row of fake.rows('refreshToken') as Array<{ revokedAt: Date | null }>) {
      if (row.revokedAt) row.revokedAt = new Date(Date.now() - 5 * 60_000);
    }
    await expect(auth.refresh(tokens.refreshToken)).rejects.toMatchObject({ code: 'REFRESH_REUSE_DETECTED' });
    await expect(auth.refresh(rotated.refreshToken)).rejects.toBeTruthy();
    await expect(auth.refresh(grace.refreshToken)).rejects.toBeTruthy();
  });

  it('admin login requires password + SMS code', async () => {
    const { auth, fake, sentSms } = setup();
    const passwordHash = await AuthService.hashPassword('Admin@12345');
    fake.seed('user', [{
      id: 'admin-1', mobile: '09120000001', email: 'admin@almasakhavan.ir', fullName: 'مدیر کل',
      passwordHash, type: 'ADMIN', status: 'ACTIVE', roleId: null, failedLogins: 0, lockedUntil: null,
    }]);
    await expect(auth.adminLoginStep1('admin@almasakhavan.ir', 'wrong-password')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    const step1 = await auth.adminLoginStep1('admin@almasakhavan.ir', 'Admin@12345');
    expect(step1.step).toBe('OTP');
    const code = String(sentSms.at(-1)?.vars.code);
    const tokens = await auth.adminLoginStep2('admin@almasakhavan.ir', code, {});
    expect(tokens.user.type).toBe('ADMIN');
  });
});

describe('cart -> checkout -> payment callback', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => { ctx = setup(); });

  it('recomputes totals, reserves then deducts stock, callback is idempotent', async () => {
    const { commerce, fake, auth } = ctx;
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    await commerce.addCartItem({ userId: user.id }, 'var-1', 2);
    await commerce.applyCoupon({ userId: user.id }, 'WELCOME10');
    const result = await commerce.checkout({
      userId: user.id, shippingMethodId: 'ship-1', address, idempotencyKey: 'checkout-1',
    });
    // subtotal 2,000,000 - 10% = 1,800,000 (< 2,000,000 threshold) + 80,000 shipping
    expect(result.order.total).toBe(1880000);
    expect(result.order.number).toBe('#10001');
    expect(result.payment?.authority).toMatch(/^SANDBOX-/);
    const variantAfterReserve = fake.rows('productVariant')[0];
    expect(variantAfterReserve?.reservedStock).toBe(2);
    expect(variantAfterReserve?.stock).toBe(10);

    // idempotent checkout replay returns same order
    const replay = await commerce.checkout({
      userId: user.id, shippingMethodId: 'ship-1', address, idempotencyKey: 'checkout-1',
    });
    expect(replay.order.id).toBe(result.order.id);
    expect(fake.rows('order')).toHaveLength(1);

    const callback = await commerce.paymentCallback({
      paymentId: result.payment?.paymentId, authority: result.payment?.authority, status: 'OK',
    });
    expect(callback).toMatchObject({ ok: true, status: 'PAID' });
    const variantAfterPay = fake.rows('productVariant')[0];
    expect(variantAfterPay?.stock).toBe(8);
    expect(variantAfterPay?.reservedStock).toBe(0);
    expect(fake.rows('stockMovement').some((m) => m.reason === 'ONLINE_ORDER' && m.delta === -2)).toBe(true);
    expect(fake.rows('orderStatusHistory').map((h) => h.toStatus)).toContain('PAID');

    // second callback: already verified, no double stock deduction
    const again = await commerce.paymentCallback({
      paymentId: result.payment?.paymentId, authority: result.payment?.authority, status: 'OK',
    });
    expect(again.alreadyVerified).toBe(true);
    expect(fake.rows('productVariant')[0]?.stock).toBe(8);

    // coupon is once-per-customer
    await commerce.addCartItem({ userId: user.id }, 'var-1', 1);
    await expect(commerce.applyCoupon({ userId: user.id }, 'WELCOME10'))
      .rejects.toMatchObject({ code: 'COUPON_ONCE_PER_CUSTOMER' });
  });

  it('rejects checkout when stock is insufficient and when totals mismatch', async () => {
    const { commerce, auth } = ctx;
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    await expect(commerce.addCartItem({ userId: user.id }, 'var-1', 99))
      .rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK' });
    await commerce.addCartItem({ userId: user.id }, 'var-1', 1);
    await expect(commerce.checkout({
      userId: user.id, shippingMethodId: 'ship-1', address, expectedTotal: 1,
    })).rejects.toMatchObject({ code: 'PRICE_MISMATCH' });
  });

  it('guest cart merges on login and order tracking does not leak', async () => {
    const { commerce, auth } = ctx;
    const guestCart = await commerce.addCartItem({ guestToken: 'guest-abc' }, 'var-1', 3);
    expect(guestCart.items[0]?.quantity).toBe(3);
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    const merged = await commerce.mergeGuestCart(user.id, 'guest-abc');
    expect(merged.items[0]?.quantity).toBe(3);
    // Merging twice must not double quantities...
    const mergedAgain = await commerce.mergeGuestCart(user.id, 'guest-abc');
    expect(mergedAgain.items[0]?.quantity).toBe(3);
    // ...and after logout the same guest token must see an EMPTY cart,
    // while the customer's cart keeps the items (cart follows account).
    const guestAfter = await commerce.presentCart(
      (await commerce.getOrCreateCart({ guestToken: 'guest-abc' })).id,
    );
    expect(guestAfter.items).toHaveLength(0);
    const userCart = await commerce.presentCart(
      (await commerce.getOrCreateCart({ userId: user.id })).id,
    );
    expect(userCart.items[0]?.quantity).toBe(3);
    const result = await commerce.checkout({ userId: user.id, shippingMethodId: 'ship-1', address });
    const tracked = await commerce.trackOrder(result.order.number, '09123456789');
    expect(tracked.number).toBe(result.order.number);
    await expect(commerce.trackOrder(result.order.number, '09120000000')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('reservation expiry releases stock and cancels unpaid order', async () => {
    const { commerce, auth, fake, jobs } = ctx;
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    await commerce.addCartItem({ userId: user.id }, 'var-1', 2);
    await commerce.checkout({ userId: user.id, shippingMethodId: 'ship-1', address });
    expect(fake.rows('productVariant')[0]?.reservedStock).toBe(2);
    for (const r of fake.rows('stockReservation')) r.expiresAt = new Date(Date.now() - 1000);
    await jobs.expireReservations();
    expect(fake.rows('productVariant')[0]?.reservedStock).toBe(0);
    expect(fake.rows('order')[0]?.status).toBe('CANCELED');
  });

  it('admin cancelling a paid order returns stock; reviews need verified buyer', async () => {
    const { commerce, auth, fake, admin } = ctx;
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    await expect(commerce.createReview(user.id, 'prod-1', { rating: 5, body: 'عالی بود' }))
      .rejects.toMatchObject({ code: 'REVIEW_NOT_VERIFIED_BUYER' });
    await commerce.addCartItem({ userId: user.id }, 'var-1', 1);
    const result = await commerce.checkout({ userId: user.id, shippingMethodId: 'ship-1', address });
    await commerce.paymentCallback({ paymentId: result.payment?.paymentId, authority: result.payment?.authority, status: 'OK' });
    expect(fake.rows('productVariant')[0]?.stock).toBe(9);
    // Paid alone is not a verified buyer — delivery is required.
    await expect(commerce.createReview(user.id, 'prod-1', { rating: 5, body: 'عالی بود' }))
      .rejects.toMatchObject({ code: 'REVIEW_NOT_VERIFIED_BUYER' });
    await admin.updateOrderStatus(result.order.id, 'PROCESSING', undefined, adminActor);
    await admin.updateOrderStatus(result.order.id, 'SHIPPED', undefined, adminActor);
    await admin.updateOrderStatus(result.order.id, 'DELIVERED', undefined, adminActor);
    const review = await commerce.createReview(user.id, 'prod-1', { rating: 5, body: 'عالی بود' });
    expect(review.status).toBe('PENDING');
    await commerce.moderateReview(review.id, 'APPROVED', adminActor.id);
    expect(fake.rows('product')[0]?.ratingAvg).toBe(5);
    await admin.updateOrderStatus(result.order.id, 'PROCESSING', undefined, adminActor);
    await admin.updateOrderStatus(result.order.id, 'CANCELED', 'لغو توسط مدیر', adminActor);
    expect(fake.rows('productVariant')[0]?.stock).toBe(10);
  });
});


describe('checkout items replace-semantics + payment callback redirect (bugfix)', () => {
  it('replaceCartItems does not double synced cart, preserves coupon, exact checkout total', async () => {
    const { commerce, auth } = setup();
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    // frontend syncs cart first, applies coupon, then sends items[] at checkout
    await commerce.addCartItem({ userId: user.id }, 'var-1', 1);
    await commerce.applyCoupon({ userId: user.id }, 'WELCOME10');
    const replaced = await commerce.replaceCartItems(user.id, [{ variantId: 'var-1', quantity: 1 }]);
    expect(replaced.items).toHaveLength(1);
    expect(replaced.items[0]?.quantity).toBe(1); // not 2
    expect(replaced.coupon?.code).toBe('WELCOME10'); // couponId not wiped
    const result = await commerce.checkout({ userId: user.id, shippingMethodId: 'ship-1', address });
    expect(result.order.items?.[0]?.quantity ?? 1).toBe(1);
    // 1,000,000 - 10% coupon + 80,000 shipping
    expect(result.order.total).toBe(980000);
  });

  it('replaceCartItems removes stale items and validates before wiping the cart', async () => {
    const { commerce, auth } = setup();
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    await commerce.addCartItem({ userId: user.id }, 'var-1', 3);
    await expect(commerce.replaceCartItems(user.id, [{ variantId: 'var-1', quantity: 99 }]))
      .rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK' });
    await expect(commerce.replaceCartItems(user.id, [{ variantId: 'missing', quantity: 1 }]))
      .rejects.toMatchObject({ code: 'NOT_FOUND' });
    const cart = await commerce.getOrCreateCart({ userId: user.id });
    const presented = await commerce.presentCart(cart.id);
    expect(presented.items[0]?.quantity).toBe(3); // untouched after failed replaces
    const replaced = await commerce.replaceCartItems(user.id, [{ variant_id: 'var-1', quantity: 2 }]);
    expect(replaced.items[0]?.quantity).toBe(2);
  });

  it('buildPaymentCallbackRedirectUrl formats order/code/status and trims trailing slash', () => {
    expect(buildPaymentCallbackRedirectUrl('http://localhost:3000/', { status: 'paid', orderCode: '#10002', refId: 'R1' }))
      .toBe('http://localhost:3000/checkout/success?order=%2310002&code=%2310002&status=paid&refId=R1');
    expect(buildPaymentCallbackRedirectUrl('http://localhost:3000', { status: 'failed' }))
      .toBe('http://localhost:3000/checkout/success?status=failed');
    expect(buildPaymentCallbackRedirectUrl('https://shop.example', { status: 'canceled', orderCode: '#10003' }))
      .toBe('https://shop.example/checkout/success?order=%2310003&code=%2310003&status=canceled');
  });

  it('callback controller 302-redirects paid/canceled/failed/unknown without JSON', async () => {
    const makeRes = () => {
      const res = {
        statusCode: 0, headers: {} as Record<string, string>, sent: false,
        status(c: number) { this.statusCode = c; return this; },
        header(k: string, v: string) { this.headers[k] = v; return this; },
        send() { this.sent = true; },
      };
      return res;
    };
    const run = async (impl: () => Promise<unknown>, query: Record<string, string>) => {
      const controller = new CustomerController(
        { paymentCallback: impl } as never, {} as never, {} as never, {} as never,
      );
      const res = makeRes();
      await controller.paymentCallback(query, res as never);
      expect(res.statusCode).toBe(302);
      expect(res.sent).toBe(true);
      return new URL(res.headers.location as string);
    };
    const paid = await run(async () => ({ ok: true, alreadyVerified: true, orderCode: '#10002', refId: 'R1' }), { Authority: 'A', Status: 'OK' });
    expect(paid.pathname).toBe('/checkout/success');
    expect(paid.searchParams.get('order')).toBe('#10002');
    expect(paid.searchParams.get('code')).toBe('#10002');
    expect(paid.searchParams.get('status')).toBe('paid');
    const canceled = await run(async () => ({ ok: false, orderCode: '#10002' }), { Authority: 'A', Status: 'NOK' });
    expect(canceled.searchParams.get('status')).toBe('canceled');
    expect(canceled.searchParams.get('order')).toBe('#10002');
    const failed = await run(async () => ({ ok: false, orderCode: '#10002' }), { Authority: 'A', Status: 'OK' });
    expect(failed.searchParams.get('status')).toBe('failed');
    const unknown = await run(async () => { throw new Error('not found'); }, { Authority: 'nope', Status: 'OK' });
    expect(unknown.searchParams.get('status')).toBe('failed');
    expect(unknown.searchParams.get('order')).toBeNull();
  });
});

describe('POS sale -> ledger -> cheque clearing/bounce, purchase -> stock', () => {
  it('full ledger lifecycle with reversals', async () => {
    const { pos, fake, core } = setup();
    fake.seed('party', [
      { id: 'party-customer', type: 'CUSTOMER', name: 'رستوران نمونه', mobile: '09120000010', openingBalance: 0n, openingBalanceType: 'NONE', isActive: true },
      { id: 'party-supplier', type: 'SUPPLIER', name: 'شالیکوبی شمال', mobile: '09110000001', openingBalance: 0n, openingBalanceType: 'NONE', isActive: true },
    ]);
    // POS sale on credit: debit party, deduct stock
    const invoice = await pos.createSalesInvoice({
      partyId: 'party-customer', paymentMethod: 'CREDIT', paidAmount: 0,
      items: [{ variantId: 'var-1', quantity: 2, unitPrice: 1000000 }],
    }, adminActor);
    expect(invoice.number).toBe('F-1001');
    expect(invoice.status).toBe('UNPAID');
    expect(await core.partyBalance('party-customer')).toBe(2000000n);
    expect(fake.rows('productVariant')[0]?.stock).toBe(8);

    // Received cheque for the invoice; clearing credits party and settles invoice
    fake.seed('cheque', [{
      id: 'cheque-1', number: '123456', direction: 'RECEIVED', ownerPartyId: 'party-customer',
      amount: 2000000n, bank: 'ملی', dueDate: new Date(Date.now() + 86400_000), status: 'PENDING',
      reminderEnabled: true, reminderDaysBefore: 3, reminderSentAt: null, relatedInvoiceId: invoice.id,
    }]);
    await pos.transitionCheque('cheque-1', 'CLEARED', adminActor);
    expect(await core.partyBalance('party-customer')).toBe(0n);
    expect(fake.rows('salesInvoice')[0]?.status).toBe('SETTLED');

    // Bounce reverses the clearing entry and un-settles
    await pos.transitionCheque('cheque-1', 'BOUNCED', adminActor);
    expect(await core.partyBalance('party-customer')).toBe(2000000n);
    expect(fake.rows('salesInvoice')[0]?.status).toBe('UNPAID');

    // Cash receipt settles again
    const settled = await pos.settleInvoice(invoice.id, 2000000, 'CASH', adminActor);
    expect(settled.invoice.status).toBe('SETTLED');
    expect(await core.partyBalance('party-customer')).toBe(0n);

    // Purchase from supplier increases stock and credits supplier (we owe them)
    const purchase = await pos.createPurchase({
      supplierId: 'party-supplier', receiptStatus: 'RECEIVED', updateInventory: true, paidAmount: 0,
      items: [{ variantId: 'var-1', quantity: 20, unitPrice: 800000 }],
    }, adminActor);
    expect(purchase.number).toBe('P-201');
    expect(fake.rows('productVariant')[0]?.stock).toBe(28);
    expect(await core.partyBalance('party-supplier')).toBe(-16000000n);

    // Payment to supplier debits them back toward zero
    await pos.createPaymentDoc({
      direction: 'PAYMENT_TO_SUPPLIER', partyId: 'party-supplier', amount: 16000000,
      method: 'TRANSFER', purchaseId: purchase.id,
    }, adminActor);
    expect(await core.partyBalance('party-supplier')).toBe(0n);
  });

  it('cancelling a sales invoice reverses ledger and returns stock', async () => {
    const { pos, fake, core } = setup();
    fake.seed('party', [{
      id: 'party-customer', type: 'CUSTOMER', name: 'مشتری حضوری', mobile: '09120000010',
      openingBalance: 0n, openingBalanceType: 'NONE', isActive: true,
    }]);
    const invoice = await pos.createSalesInvoice({
      partyId: 'party-customer', paymentMethod: 'CREDIT', paidAmount: 0,
      items: [{ variantId: 'var-1', quantity: 1, unitPrice: 1000000 }],
    }, adminActor);
    expect(await core.partyBalance('party-customer')).toBe(1000000n);
    await pos.cancelSalesInvoice(invoice.id, adminActor);
    expect(await core.partyBalance('party-customer')).toBe(0n);
    expect(fake.rows('productVariant')[0]?.stock).toBe(10);
  });

  it('wholesale lead converts to party once', async () => {
    const { pos, fake } = setup();
    fake.seed('wholesaleLead', [{
      id: 'lead-1', name: 'احمدی', shopOrCompany: 'فروشگاه احمدی', mobile: '09120000030',
      city: 'اراک', status: 'NEW', convertedPartyId: null,
    }]);
    const first = await pos.convertLead('lead-1', adminActor);
    const second = await pos.convertLead('lead-1', adminActor);
    expect(first.party?.id).toBe(second.party?.id);
    expect(fake.rows('party')).toHaveLength(1);
  });
});
