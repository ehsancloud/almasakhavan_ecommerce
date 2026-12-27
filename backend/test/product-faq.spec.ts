import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { FakePrisma } from './fake-prisma';
import { CoreService } from '../src/modules/core/core.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { presentProduct } from '../src/modules/catalog/catalog.service';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { AuthUser } from '../src/common/auth';

const actor: AuthUser = {
  id: 'admin-1', mobile: '09120000001', email: null,
  fullName: 'مدیر', type: 'ADMIN', roleKey: 'SUPER_ADMIN', permissions: ['products.write'],
};

function setup() {
  const fake = new FakePrisma();
  const prisma = fake as unknown as PrismaService;
  const admin = new AdminService(prisma, new CoreService(prisma));
  fake.seed('category', [{ id: 'cat-1', name: 'برنج', slug: 'rice' }]);
  return { fake, admin };
}

const variant = { title: '۱ کیلوگرم', weightGrams: 1000, sku: 'TRM-1KG', price: 1, stock: 10 };

describe('per-product FAQ manual by admin (round 7)', () => {
  it('create stores trimmed Q/A rows in admin order, skipping blank rows', async () => {
    const { fake, admin } = setup();
    const created = await admin.createProduct({
      name: 'محصول تست', slug: 'test', categoryId: 'rice', status: 'ACTIVE',
      faqs: [
        { question: '  شرایط نگهداری چیست؟ ', answer: ' جای خشک و خنک. ' },
        { question: '', answer: '' },
        { question: 'ارسال چقدر طول می‌کشد؟', answer: '۲۴ تا ۴۸ ساعت کاری.' },
      ],
      variants: [variant],
    }, actor) as { id: string; faqs: Array<{ question: string; sortOrder: number }> };

    expect(fake.rows('productFaq').filter((r) => r.productId === created.id)
      .sort((a, b) => Number(a.sortOrder) - Number(b.sortOrder))
      .map((r) => [r.question, r.answer, r.sortOrder])).toEqual([
      ['شرایط نگهداری چیست؟', 'جای خشک و خنک.', 0],
      ['ارسال چقدر طول می‌کشد؟', '۲۴ تا ۴۸ ساعت کاری.', 1],
    ]);
    // Create response (admin read-back) carries them ordered too.
    expect(created.faqs.map((row) => row.question)).toEqual([
      'شرایط نگهداری چیست؟', 'ارسال چقدر طول می‌کشد؟',
    ]);
  });

  it('update replaces wholesale, empty array clears, omitted field preserves', async () => {
    const { fake, admin } = setup();
    const created = await admin.createProduct({
      name: 'محصول تست', slug: 'test', categoryId: 'rice',
      faqs: [{ question: 'سوال اول؟', answer: 'پاسخ اول.' }],
      variants: [variant],
    }, actor) as { id: string };

    // Reorder/replace in one save.
    await admin.updateProduct(created.id, {
      faqs: [
        { question: 'سوال دوم؟', answer: 'پاسخ دوم.' },
        { question: 'سوال اول؟', answer: 'پاسخ اول ویرایش‌شده.' },
      ],
    }, actor);
    expect(fake.rows('productFaq').filter((r) => r.productId === created.id)
      .sort((a, b) => Number(a.sortOrder) - Number(b.sortOrder))
      .map((r) => r.question)).toEqual(['سوال دوم؟', 'سوال اول؟']);

    // Omitting faqs (e.g. a price-only PATCH) must not wipe them.
    await admin.updateProduct(created.id, { description: 'توضیح تازه' }, actor);
    expect(fake.rows('productFaq').filter((r) => r.productId === created.id)).toHaveLength(2);

    // Explicit empty array clears the tab.
    await admin.updateProduct(created.id, { faqs: [] }, actor);
    expect(fake.rows('productFaq').filter((r) => r.productId === created.id)).toHaveLength(0);
  });

  it('rejects half-filled, over-long and too many rows on create and update', async () => {
    const { admin } = setup();
    await expect(admin.createProduct({
      name: 'x', slug: 'x1', categoryId: 'rice',
      faqs: [{ question: 'فقط پرسش؟', answer: '' }],
      variants: [{ ...variant, sku: 'X-1KG' }],
    }, actor)).rejects.toThrow(/پرسش و پاسخ/);
    await expect(admin.createProduct({
      name: 'x', slug: 'x2', categoryId: 'rice',
      faqs: [{ question: 'پ'.repeat(301), answer: 'پاسخ' }],
      variants: [{ ...variant, sku: 'X-2KG' }],
    }, actor)).rejects.toThrow(/بیش از حد طولانی/);
    await expect(admin.createProduct({
      name: 'x', slug: 'x3', categoryId: 'rice',
      faqs: Array.from({ length: 21 }, (_, i) => ({ question: `سوال ${i}؟`, answer: 'پاسخ' })),
      variants: [{ ...variant, sku: 'X-3KG' }],
    }, actor)).rejects.toThrow(/حداکثر ۲۰/);

    const created = await admin.createProduct({
      name: 'محصول تست', slug: 'test', categoryId: 'rice', variants: [variant],
    }, actor) as { id: string };
    await expect(admin.updateProduct(created.id, {
      faqs: [{ question: '', answer: 'فقط پاسخ' }],
    }, actor)).rejects.toThrow(/پرسش و پاسخ/);
    await expect(admin.updateProduct(created.id, {
      faqs: 'not-an-array',
    }, actor)).rejects.toThrow(/معتبر نیست/);
  });

  it('presentProduct exposes faqs sorted by admin order (empty stays empty)', () => {
    const base = {
      id: 'p1', name: 'محصول تست', slug: 'test', description: 'کوتاه',
      longDescription: '', descriptionImage: null,
      categoryId: 'cat-1', category: { id: 'cat-1', name: 'برنج', slug: 'rice' },
      status: 'ACTIVE', qualityGrade: 'GRADE_1', badges: [],
      ratingAvg: 0, reviewCount: 0, saleUnit: 'کیسه', manageStock: true, salesCount: 0,
      createdAt: new Date(), updatedAt: new Date(),
      variants: [], images: [], specs: [], reviews: [],
    };
    const presented = presentProduct({
      ...base,
      faqs: [
        { id: 'f2', productId: 'p1', question: 'دوم؟', answer: 'پاسخ دوم', sortOrder: 1 },
        { id: 'f1', productId: 'p1', question: 'اول؟', answer: 'پاسخ اول', sortOrder: 0 },
      ],
    } as never);
    expect(presented.faqs.map((row) => [row.question, row.sortOrder])).toEqual([
      ['اول؟', 0], ['دوم؟', 1],
    ]);

    const empty = presentProduct({ ...base, faqs: [] } as never);
    expect(empty.faqs).toEqual([]);
  });
});
