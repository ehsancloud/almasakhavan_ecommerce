import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { presentProduct } from '../src/modules/catalog/catalog.service';

// Round 6: product cards always show the cheapest variant. presentProduct
// price/originalPrice/discount/weight must all come from that one variant,
// regardless of variant order or which variant is marked default.
function product(variants: Array<Record<string, unknown>>) {
  return {
    id: 'p1', name: 'محصول تست', slug: 'test', description: '',
    longDescription: '', descriptionImage: null, categoryId: 'cat-rice',
    category: { id: 'cat-rice', name: 'برنج', slug: 'rice' },
    status: 'ACTIVE', qualityGrade: 'GRADE_1', badges: [],
    ratingAvg: 0, reviewCount: 0, saleUnit: 'کیسه', manageStock: true,
    salesCount: 0, createdAt: new Date(), updatedAt: new Date(),
    images: [], specs: [], faqs: [], reviews: [],
    variants: variants.map((v, i) => ({
      id: `v${i}`, productId: 'p1', weightKg: 1, weightGrams: 1000,
      title: null, sku: `SKU-${i}`, price: 0, compareAtPrice: null,
      stock: 10, reservedStock: 0, lowStockThreshold: 10,
      active: true, isDefault: false, ...v,
    })),
  } as never;
}

describe('presentProduct cheapest-variant card pricing (round 6)', () => {
  it('5kg/5 default-first still prices the card as 1kg/1', () => {
    const presented = presentProduct(product([
      { title: '۵ کیلوگرم', weightKg: 5, weightGrams: 5000, price: 5, compareAtPrice: 50, stock: 50, isDefault: true },
      { title: '۱ کیلوگرم', weightKg: 1, weightGrams: 1000, price: 1, compareAtPrice: 10, stock: 10 },
    ]));
    expect(presented.price).toBe(1);
    expect(presented.originalPrice).toBe(10);
    expect(presented.discountPercent).toBe(90);
    expect(presented.weight).toBe(1000);
    expect(presented.cheapestVariantLabel).toBe('۱ کیلوگرم');
  });

  it('cheapest out of stock → cheapest in-stock wins', () => {
    const presented = presentProduct(product([
      { title: '۱ کیلوگرم', price: 1, stock: 0 },
      { title: '۵ کیلوگرم', weightKg: 5, weightGrams: 5000, price: 5, compareAtPrice: 50, stock: 50 },
    ]));
    expect(presented.price).toBe(5);
    expect(presented.originalPrice).toBe(50);
    expect(presented.cheapestVariantLabel).toBe('۵ کیلوگرم');
  });

  it('all out of stock → cheapest overall; inactive variants ignored', () => {
    const presented = presentProduct(product([
      { title: '۱ کیلوگرم', price: 1, stock: 0, active: false },
      { title: '۵ کیلوگرم', weightKg: 5, weightGrams: 5000, price: 5, stock: 0 },
      { title: '۱۰ کیلوگرم', weightKg: 10, weightGrams: 10000, price: 9, stock: 0 },
    ]));
    expect(presented.price).toBe(5);
    expect(presented.cheapestVariantLabel).toBe('۵ کیلوگرم');
  });
});
