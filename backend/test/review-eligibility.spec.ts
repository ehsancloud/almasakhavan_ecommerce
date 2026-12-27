import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { FakePrisma } from './fake-prisma';
import { CoreService } from '../src/modules/core/core.service';
import { CommerceService } from '../src/modules/commerce/commerce.service';
import { PaymentService } from '../src/modules/core/adapters';
import type { PrismaService } from '../src/prisma/prisma.service';

function setup() {
  const fake = new FakePrisma();
  const prisma = fake as unknown as PrismaService;
  const core = new CoreService(prisma);
  const sms = { sendTemplate: async () => true, sendRaw: async () => true } as never;
  const commerce = new CommerceService(prisma, core, new PaymentService(prisma), sms, {} as never, {} as never);
  fake.seed('product', [
    { id: 'prod-1', name: 'برنج', slug: 'rice-1', status: 'ACTIVE', ratingAvg: 0, reviewCount: 0 },
    { id: 'prod-2', name: 'چای', slug: 'tea-1', status: 'ACTIVE', ratingAvg: 0, reviewCount: 0 },
  ]);
  fake.seed('user', [{ id: 'user-1', mobile: '09123456789', type: 'CUSTOMER', status: 'ACTIVE' }]);
  return { fake, commerce };
}

function seedOrder(fake: FakePrisma, status: string, productId = 'prod-1', userId = 'user-1') {
  const id = `order-${fake.rows('order').length + 1}`;
  fake.seed('order', [{ id, userId, status }]);
  fake.seed('orderItem', [{ id: `item-${id}`, orderId: id, productId }]);
  return id;
}

describe('verified-purchase reviews', () => {
  it('rejects a fresh account with no purchase', async () => {
    const { commerce } = setup();
    await expect(commerce.reviewEligibility('user-1', 'rice-1'))
      .resolves.toMatchObject({ canReview: false, reason: 'NOT_PURCHASED' });
    await expect(commerce.createReview('user-1', 'rice-1', { rating: 5, body: 'عالی بود' }))
      .rejects.toMatchObject({ code: 'REVIEW_NOT_VERIFIED_BUYER' });
  });

  it('rejects paid/shipped but not yet delivered', async () => {
    const { fake, commerce } = setup();
    seedOrder(fake, 'PAID');
    seedOrder(fake, 'SHIPPED');
    await expect(commerce.createReview('user-1', 'prod-1', { rating: 5, body: 'عالی بود' }))
      .rejects.toMatchObject({ code: 'REVIEW_NOT_VERIFIED_BUYER' });
  });

  it('allows delivered and completed (pickup) orders, by slug too', async () => {
    const { fake, commerce } = setup();
    seedOrder(fake, 'DELIVERED');
    await expect(commerce.reviewEligibility('user-1', 'rice-1'))
      .resolves.toMatchObject({ canReview: true, reason: 'VERIFIED_BUYER' });
    const review = await commerce.createReview('user-1', 'rice-1', { rating: 5, body: 'عالی بود' });
    expect(review.status).toBe('PENDING');
    expect(review.productId).toBe('prod-1');
  });

  it('rejects purchase of a different product and duplicate reviews', async () => {
    const { fake, commerce } = setup();
    seedOrder(fake, 'COMPLETED', 'prod-2');
    await expect(commerce.createReview('user-1', 'prod-1', { rating: 5, body: 'عالی بود' }))
      .rejects.toMatchObject({ code: 'REVIEW_NOT_VERIFIED_BUYER' });
    seedOrder(fake, 'COMPLETED', 'prod-1');
    await commerce.createReview('user-1', 'prod-1', { rating: 4, body: 'خوب بود' });
    await expect(commerce.reviewEligibility('user-1', 'prod-1'))
      .resolves.toMatchObject({ canReview: false, reason: 'ALREADY_REVIEWED' });
    await expect(commerce.createReview('user-1', 'prod-1', { rating: 4, body: 'دوباره' }))
      .rejects.toMatchObject({ code: 'REVIEW_ALREADY_EXISTS' });
  });

  it('guest eligibility says not logged in', async () => {
    const { commerce } = setup();
    await expect(commerce.reviewEligibility(null, 'prod-1'))
      .resolves.toMatchObject({ canReview: false, reason: 'NOT_LOGGED_IN' });
  });
});
