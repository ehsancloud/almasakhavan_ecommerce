import 'reflect-metadata';
import { describe, expect, it, beforeEach } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import { FakePrisma } from './fake-prisma';
import { CoreService } from '../src/modules/core/core.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { CommerceService } from '../src/modules/commerce/commerce.service';
import { WalletService, buildWalletCallbackRedirectUrl } from '../src/modules/commerce/wallet.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { PaymentService } from '../src/modules/core/adapters';
import { JobsService } from '../src/modules/core/jobs';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { SmsService } from '../src/modules/core/adapters';
import type { AuthUser } from '../src/common/auth';

const adminActor: AuthUser = {
  id: 'admin-1', mobile: '09120000001', email: 'admin@almasakhavan.ir',
  fullName: 'مدیر کل', type: 'ADMIN', roleKey: 'SUPER_ADMIN', permissions: ['*'],
};
const address = {
  province: 'مرکزی', city: 'اراک', fullAddress: 'خیابان امام، پلاک ۱',
  postalCode: '3812345678', receiverName: 'مشتری نمونه', receiverMobile: '09123456789',
};

function setup() {
  const fake = new FakePrisma();
  const prisma = fake as unknown as PrismaService;
  const sms = { sendTemplate: async () => true, sendRaw: async () => true } as unknown as SmsService;
  const core = new CoreService(prisma);
  const jwt = new JwtService({ secret: 'test-secret-at-least-16-chars' });
  const auth = new AuthService(prisma, jwt, sms);
  const jobs = new JobsService(prisma, sms, core);
  const payments = new PaymentService(prisma);
  const wallet = new WalletService(prisma, payments);
  const commerce = new CommerceService(prisma, core, payments, sms, jobs, auth, wallet);
  const admin = new AdminService(prisma, core, wallet);
  fake.seed('category', [{ id: 'cat-1', name: 'طارم', slug: 'tarom', status: 'ACTIVE', sortOrder: 0 }]);
  fake.seed('product', [{
    id: 'prod-1', name: 'برنج طارم', slug: 'tarom', description: '', categoryId: 'cat-1',
    status: 'ACTIVE', qualityGrade: 'GRADE_1', badges: [], ratingAvg: 0, reviewCount: 0,
    saleUnit: 'bag', manageStock: true, salesCount: 0,
  }]);
  fake.seed('productVariant', [{
    id: 'var-1', productId: 'prod-1', weightKg: 5, sku: 'tarom-5kg', price: 100000n,
    compareAtPrice: null, stock: 10, reservedStock: 0, lowStockThreshold: 2, active: true, isDefault: true,
  }]);
  fake.seed('shippingMethod', [{
    id: 'ship-1', name: 'پست', baseCost: 10000n, freeShippingThreshold: null,
    deliveryTimeText: '۳ روز', sortOrder: 0, active: true,
  }]);
  fake.seed('sequenceCounter', [{ id: 'seq-order', key: 'order', value: 10000 }]);
  return { fake, prisma, auth, wallet, commerce, admin };
}

/** Ledger invariant: completed entries sum to the balance and balanceAfter chains. */
function expectLedgerConsistent(fake: FakePrisma, userId: string) {
  const walletRow = fake.rows('wallet').find((w) => w.userId === userId);
  // Insertion order = ledger order (createdAt can tie within one ms;
  // sorting ties by random id breaks the balanceAfter chain check).
  const completed = fake.rows('walletTransaction')
    .filter((t) => t.userId === userId && t.status === 'COMPLETED');
  let running = 0n;
  for (const t of completed) {
    running += t.amount as bigint;
    expect(t.balanceAfter).toBe(running);
  }
  expect(walletRow?.balance).toBe(running);
  expect(running >= 0n).toBe(true);
}

describe('wallet deposit (sandbox gateway)', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => { ctx = setup(); });

  it('credits only on verified callback, exactly once (idempotent)', async () => {
    const { wallet, auth, fake } = ctx;
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    expect((await wallet.getWallet(user.id)).balance).toBe(0);

    const deposit = await wallet.startDeposit(user.id, 500_000, 'dep-1');
    expect(deposit.redirectUrl).toContain('/account/wallet/deposit/callback');
    // not credited before the callback
    expect((await wallet.getWallet(user.id)).balance).toBe(0);
    expect(fake.rows('walletTransaction')[0]?.status).toBe('PENDING');

    // idempotent start returns the same pending deposit
    const again = await wallet.startDeposit(user.id, 500_000, 'dep-1');
    expect(again.paymentId).toBe(deposit.paymentId);
    expect(fake.rows('walletTransaction')).toHaveLength(1);

    const cb = await wallet.depositCallback({ paymentId: deposit.paymentId, authority: deposit.authority ?? undefined, status: 'OK' });
    expect(cb).toMatchObject({ ok: true, alreadyVerified: false, amount: 500_000, balance: 500_000 });

    const cb2 = await wallet.depositCallback({ paymentId: deposit.paymentId, authority: deposit.authority ?? undefined, status: 'OK' });
    expect(cb2).toMatchObject({ ok: true, alreadyVerified: true, balance: 500_000 });
    expect((await wallet.getWallet(user.id)).balance).toBe(500_000);
    expectLedgerConsistent(fake, user.id);
  });

  it('canceled/failed deposit never credits; amount bounds enforced', async () => {
    const { wallet, auth, fake } = ctx;
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    await expect(wallet.startDeposit(user.id, 10)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(wallet.startDeposit(user.id, 999_999_999)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    const deposit = await wallet.startDeposit(user.id, 200_000);
    const cb = await wallet.depositCallback({ paymentId: deposit.paymentId, status: 'NOK' });
    expect(cb.ok).toBe(false);
    expect((await wallet.getWallet(user.id)).balance).toBe(0);
    expect(fake.rows('walletTransaction')[0]?.status).toBe('FAILED');
    expectLedgerConsistent(fake, user.id);
  });

  it('callback redirect lands on the account wallet page', () => {
    expect(buildWalletCallbackRedirectUrl('http://localhost:3000/', 'paid'))
      .toBe('http://localhost:3000/account/wallet?deposit=paid');
  });
});

describe('wallet checkout payment', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => { ctx = setup(); });

  async function fundedUser(amount: number) {
    const user = await ctx.auth.ensureCustomer('09123456789', 'مشتری نمونه');
    const deposit = await ctx.wallet.startDeposit(user.id, amount);
    await ctx.wallet.depositCallback({ paymentId: deposit.paymentId, status: 'OK' });
    return user;
  }

  it('debits atomically, order born PAID, stock deducted, ledger consistent', async () => {
    const { commerce, wallet, fake } = ctx;
    const user = await fundedUser(500_000);
    await commerce.addCartItem({ userId: user.id }, 'var-1', 2); // 200,000 + 10,000 shipping
    const result = await commerce.checkout({
      userId: user.id, shippingMethodId: 'ship-1', address,
      paymentMethod: 'WALLET', idempotencyKey: 'wallet-order-1',
    });
    expect(result.order.total).toBe(210_000);
    expect(result.order.status).toBe('PAID');
    expect(result.order.paymentStatus).toBe('PAID');
    expect(result.order.paymentMethod).toBe('WALLET');
    expect(result.payment).toMatchObject({ method: 'WALLET', status: 'PAID', redirectUrl: null });
    expect((await wallet.getWallet(user.id)).balance).toBe(290_000);
    expect(fake.rows('productVariant')[0]?.stock).toBe(8);
    expect(fake.rows('productVariant')[0]?.reservedStock).toBe(0);
    const payment = fake.rows('payment')[0];
    expect(payment).toMatchObject({ gateway: 'WALLET', status: 'PAID', amount: 210000n });
    const debit = fake.rows('walletTransaction').find((t) => t.type === 'PAYMENT');
    expect(debit).toMatchObject({ amount: -210000n, balanceAfter: 290000n, refType: 'ORDER' });
    expectLedgerConsistent(fake, user.id);

    // idempotent replay: no second debit
    const replay = await commerce.checkout({
      userId: user.id, shippingMethodId: 'ship-1', address,
      paymentMethod: 'WALLET', idempotencyKey: 'wallet-order-1',
    });
    expect(replay.order.id).toBe(result.order.id);
    expect((await wallet.getWallet(user.id)).balance).toBe(290_000);
    expectLedgerConsistent(fake, user.id);
  });

  it('insufficient balance is a clean error with no debit', async () => {
    const { commerce, wallet, fake } = ctx;
    const user = await fundedUser(50_000);
    await commerce.addCartItem({ userId: user.id }, 'var-1', 1); // 110,000 total
    await expect(commerce.checkout({
      userId: user.id, shippingMethodId: 'ship-1', address, paymentMethod: 'WALLET',
    })).rejects.toMatchObject({ code: 'WALLET_INSUFFICIENT_BALANCE' });
    expect((await wallet.getWallet(user.id)).balance).toBe(50_000);
    expect(fake.rows('walletTransaction').filter((t) => t.type === 'PAYMENT')).toHaveLength(0);
    expect(fake.rows('order')).toHaveLength(0); // pre-check fires before any order row
    expectLedgerConsistent(fake, user.id);
  });

  it('admin cancel refunds wallet-paid order once and restores stock', async () => {
    const { commerce, wallet, admin, fake } = ctx;
    const user = await fundedUser(500_000);
    await commerce.addCartItem({ userId: user.id }, 'var-1', 1);
    const result = await commerce.checkout({
      userId: user.id, shippingMethodId: 'ship-1', address, paymentMethod: 'WALLET',
    });
    expect((await wallet.getWallet(user.id)).balance).toBe(390_000);
    await admin.updateOrderStatus(result.order.id, 'CANCELED', 'لغو', adminActor);
    expect((await wallet.getWallet(user.id)).balance).toBe(500_000);
    expect(fake.rows('productVariant')[0]?.stock).toBe(10);
    expect(fake.rows('order')[0]?.paymentStatus).toBe('REFUNDED');
    expect(fake.rows('payment')[0]?.status).toBe('REFUNDED');
    // second cancel/refund attempt does not double-credit
    await admin.updateOrderStatus(result.order.id, 'REFUNDED', 'دوباره', adminActor);
    expect((await wallet.getWallet(user.id)).balance).toBe(500_000);
    expect(fake.rows('walletTransaction').filter((t) => t.type === 'REFUND')).toHaveLength(1);
    expectLedgerConsistent(fake, user.id);
  });

  it('admin adjustment is ledgered and cannot go negative; admin view shows balance', async () => {
    const { wallet, auth, fake } = ctx;
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    const adj = await wallet.adminAdjust(user.id, 75_000, 'جبران خسارت', adminActor.id);
    expect(adj.balance).toBe(75_000);
    await expect(wallet.adminAdjust(user.id, -100_000, undefined, adminActor.id))
      .rejects.toMatchObject({ code: 'WALLET_INSUFFICIENT_BALANCE' });
    const view = await wallet.adminGetWallet(user.id);
    expect(view.balance).toBe(75_000);
    expect(view.transactions[0]).toMatchObject({ type: 'ADJUSTMENT', amount: 75_000 });
    expectLedgerConsistent(fake, user.id);
  });
});

describe('coupon gaps fixed', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => { ctx = setup(); });

  it('preview rejects expired coupon instead of silently discounting', async () => {
    const { commerce, fake } = ctx;
    fake.seed('coupon', [{
      id: 'c-exp', title: 'منقضی', code: 'OLD10', type: 'PERCENT', value: 10n,
      maxUses: null, usedCount: 0, minOrderAmount: 0n, maxDiscount: null,
      startsAt: null, endsAt: new Date(Date.now() - 86400_000), oncePerCustomer: false, status: 'ACTIVE',
    }]);
    await expect(commerce.preview([{ variantId: 'var-1', quantity: 1 }], 'ship-1', 'OLD10'))
      .rejects.toMatchObject({ code: 'COUPON_EXPIRED' });
    await expect(commerce.validateCouponCode('OLD10', 100_000))
      .rejects.toMatchObject({ code: 'COUPON_EXPIRED' });
  });

  it('cart totals drop the discount when min-order stops being met; coupon removable', async () => {
    const { commerce, auth, fake } = ctx;
    fake.seed('coupon', [{
      id: 'c-min', title: 'حداقل', code: 'MIN200', type: 'FIXED', value: 20000n,
      maxUses: null, usedCount: 0, minOrderAmount: 200000n, maxDiscount: null,
      startsAt: null, endsAt: null, oncePerCustomer: false, status: 'ACTIVE',
    }]);
    const user = await auth.ensureCustomer('09123456789', 'مشتری نمونه');
    await commerce.addCartItem({ userId: user.id }, 'var-1', 2); // 200,000
    const applied = await commerce.applyCoupon({ userId: user.id }, 'MIN200');
    expect(applied.discountTotal).toBe(20_000);
    expect(applied.couponValid).toBe(true);
    const itemId = applied.items[0]?.id as string;
    const shrunk = await commerce.updateCartItem({ userId: user.id }, itemId, 1); // 100,000 < min
    expect(shrunk.couponValid).toBe(false);
    expect(shrunk.discountTotal).toBe(0);
    expect(shrunk.couponMessage).toContain('حداقل مبلغ');
    const removed = await commerce.removeCoupon({ userId: user.id });
    expect(removed.coupon).toBeNull();
  });

  it('free-shipping coupon validates with Persian message and zero shipping in preview', async () => {
    const { commerce, fake } = ctx;
    fake.seed('coupon', [{
      id: 'c-ship', title: 'ارسال رایگان', code: 'FREESHIP', type: 'FREE_SHIPPING', value: 0n,
      maxUses: 1, usedCount: 0, minOrderAmount: 0n, maxDiscount: null,
      startsAt: null, endsAt: null, oncePerCustomer: false, status: 'ACTIVE',
    }]);
    const validated = await commerce.validateCouponCode('FREESHIP', 100_000);
    expect(validated).toMatchObject({ valid: true, freeShipping: true });
    expect(validated.message).toContain('ارسال رایگان');
    const preview = await commerce.preview([{ variantId: 'var-1', quantity: 1 }], 'ship-1', 'FREESHIP');
    expect(preview.shippingCost).toBe(0);
    expect(preview.total).toBe(100_000);
  });
});
