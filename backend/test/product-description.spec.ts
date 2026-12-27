import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { FakePrisma } from './fake-prisma';
import { CoreService } from '../src/modules/core/core.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { presentProduct } from '../src/modules/catalog/catalog.service';
import { variantLabel } from '../src/common/domain';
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

describe('variant title/grams (round 5: both pills showed ۱ کیلوگرم)', () => {
  it('create stores distinct titles, grams, prices and stock per variant', async () => {
    const { fake, admin } = setup();
    const created = await admin.createProduct({
      name: 'محصول تست', slug: 'test', categoryId: 'rice', status: 'ACTIVE',
      description: 'توضیح تست',
      variants: [
        { title: '۱ کیلوگرم', weightGrams: 1000, sku: 'TRM-1KG', price: 1, stock: 10 },
        { title: '۵ کیلوگرم', weightGrams: 5000, sku: 'TRM-5KG', price: 5, stock: 50 },
      ],
    }, actor) as { id: string };

    const rows = fake.rows('productVariant')
      .filter((r) => r.productId === created.id)
      .sort((a, b) => Number(a.weightGrams) - Number(b.weightGrams));
    expect(rows.map((r) => [r.title, r.weightGrams, r.weightKg, Number(r.price), r.stock])).toEqual([
      ['۱ کیلوگرم', 1000, 1, 1, 10],
      ['۵ کیلوگرم', 5000, 5, 5, 50],
    ]);
  });

  it('weightLabel alias and grams derive weightKg; title wins over grams', async () => {
    const { fake, admin } = setup();
    const created = await admin.createProduct({
      name: 'زعفران', slug: 'saffron', categoryId: 'rice',
      variants: [{ weightLabel: '۱ مثقال', weightValue: 5, sku: 'SFR-1M', price: 100, stock: 3 }],
    }, actor) as { id: string };
    const row = fake.rows('productVariant').find((r) => r.productId === created.id);
    expect(row?.title).toBe('۱ مثقال');
    expect(row?.weightGrams).toBe(5);
    // Even if grams were left at 1000, the stored title is the label.
    expect(variantLabel({ title: '۵ کیلوگرم', weightGrams: 1000, weightKg: 1 })).toBe('۵ کیلوگرم');
    expect(variantLabel({ title: null, weightGrams: 500, weightKg: 1 })).toBe('۵۰۰ گرم');
    expect(variantLabel({ title: null, weightGrams: null, weightKg: 5 })).toBe('۵ کیلوگرم');
  });

  it('update can retitle a variant without losing it when only weight changes', async () => {
    const { fake, admin } = setup();
    const created = await admin.createProduct({
      name: 'محصول تست', slug: 'test', categoryId: 'rice',
      variants: [{ title: '۱ کیلوگرم', weightGrams: 1000, sku: 'TRM-1KG', price: 1, stock: 10 }],
    }, actor) as { id: string };
    const variantId = fake.rows('productVariant')[0]?.id as string;

    await admin.updateProduct(created.id, {
      variants: [{ id: variantId, title: '۵ کیلوگرم', weightGrams: 5000, sku: 'TRM-5KG', price: 5 }],
    }, actor);
    let row = fake.rows('productVariant').find((r) => r.id === variantId);
    expect([row?.title, row?.weightGrams, row?.weightKg]).toEqual(['۵ کیلوگرم', 5000, 5]);

    await admin.updateProduct(created.id, {
      variants: [{ id: variantId, weightGrams: 10000, sku: 'TRM-5KG', price: 9 }],
    }, actor);
    row = fake.rows('productVariant').find((r) => r.id === variantId);
    expect(row?.title).toBe('۵ کیلوگرم');
    expect(row?.weightGrams).toBe(10000);
  });
});

describe('customizable description (round 5)', () => {
  it('create + update round-trip long text, picture and ویژگی‌ها rows', async () => {
    const { fake, admin } = setup();
    const created = await admin.createProduct({
      name: 'محصول تست', slug: 'test', categoryId: 'rice', status: 'ACTIVE',
      description: 'توضیح کوتاه',
      longDescription: 'پاراگراف اول\n\nپاراگراف دوم',
      descriptionImage: 'http://localhost:9000/almas-akhavan/products/desc.png',
      specs: [
        { key: 'نوع برنج', value: 'طارم هاشمی' },
        { key: 'منطقه کشت', value: 'گیلان' },
        { key: '', value: '' },
      ],
      variants: [{ title: '۱ کیلوگرم', weightGrams: 1000, sku: 'TRM-1KG', price: 1, stock: 10 }],
    }, actor) as { id: string };

    const product = fake.rows('product').find((r) => r.id === created.id);
    expect(product?.longDescription).toBe('پاراگراف اول\n\nپاراگراف دوم');
    expect(product?.descriptionImage).toContain('desc.png');
    expect(fake.rows('productSpec').filter((r) => r.productId === created.id)
      .map((r) => [r.key, r.value, r.sortOrder])).toEqual([
      ['نوع برنج', 'طارم هاشمی', 0],
      ['منطقه کشت', 'گیلان', 1],
    ]);

    // Update replaces attributes wholesale and can clear the picture.
    await admin.updateProduct(created.id, {
      longDescription: 'متن تازه',
      descriptionImage: null,
      attributes: [{ key: 'ضمانت', value: 'بازگشت وجه' }],
    }, actor);
    const after = fake.rows('product').find((r) => r.id === created.id);
    expect(after?.longDescription).toBe('متن تازه');
    expect(after?.descriptionImage).toBeNull();
    expect(fake.rows('productSpec').filter((r) => r.productId === created.id)
      .map((r) => r.key)).toEqual(['ضمانت']);
  });

  it('rejects bad description image urls and half-filled spec rows', async () => {
    const { admin } = setup();
    await expect(admin.createProduct({
      name: 'x', slug: 'x1', categoryId: 'rice',
      descriptionImage: 'javascript:alert(1)',
      variants: [{ weightKg: 1, sku: 'X-1KG', price: 1, stock: 1 }],
    }, actor)).rejects.toThrow(/نشانی تصویر/);
    await expect(admin.createProduct({
      name: 'x', slug: 'x2', categoryId: 'rice',
      specs: [{ key: 'نوع', value: '' }],
      variants: [{ weightKg: 1, sku: 'X-2KG', price: 1, stock: 1 }],
    }, actor)).rejects.toThrow(/عنوان و مقدار/);
  });

  it('presentProduct exposes title labels, long description and attributes', () => {
    const presented = presentProduct({
      id: 'p1', name: 'محصول تست', slug: 'test', description: 'کوتاه',
      longDescription: 'متن کامل', descriptionImage: 'http://localhost:9000/d.png',
      categoryId: 'cat-1', category: { id: 'cat-1', name: 'برنج', slug: 'rice' },
      status: 'ACTIVE', qualityGrade: 'GRADE_1', badges: [],
      ratingAvg: 0, reviewCount: 0, saleUnit: 'کیسه', manageStock: true, salesCount: 0,
      createdAt: new Date(), updatedAt: new Date(),
      variants: [
        { id: 'v1', productId: 'p1', title: '۱ کیلوگرم', weightGrams: 1000, weightKg: 1, sku: 'TRM-1KG', price: 1n, compareAtPrice: null, stock: 10, reservedStock: 0, lowStockThreshold: 10, active: true, isDefault: true },
        { id: 'v2', productId: 'p1', title: '۵ کیلوگرم', weightGrams: 1000, weightKg: 1, sku: 'TRM-5KG', price: 5n, compareAtPrice: null, stock: 50, reservedStock: 0, lowStockThreshold: 10, active: true, isDefault: false },
      ],
      images: [],
      specs: [{ id: 's1', productId: 'p1', key: 'نوع برنج', value: 'طارم', sortOrder: 0 }],
      faqs: [], reviews: [],
    } as never);
    expect(presented.variants.map((v) => [v.weightLabel, v.price, v.availableStock])).toEqual([
      ['۱ کیلوگرم', 1, 10],
      ['۵ کیلوگرم', 5, 50],
    ]);
    expect(presented.longDescription).toBe('متن کامل');
    expect(presented.descriptionImage).toContain('d.png');
    expect(presented.attributes).toEqual([{ key: 'نوع برنج', value: 'طارم', sortOrder: 0 }]);
  });
});
