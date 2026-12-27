import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { FakePrisma } from './fake-prisma';
import { CoreService } from '../src/modules/core/core.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { presentProduct } from '../src/modules/catalog/catalog.service';
import { MAX_PRODUCT_IMAGES, normalizeCreateImages, validateProductImageUrl } from '../src/modules/admin/product-images';
import { storageKeyFromUrl, type StorageService } from '../src/modules/core/storage';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { AuthUser } from '../src/common/auth';

const actor: AuthUser = {
  id: 'admin-1', mobile: '09120000001', email: null,
  fullName: 'مدیر', type: 'ADMIN', roleKey: 'SUPER_ADMIN', permissions: ['products.write'],
};

function setup() {
  const fake = new FakePrisma();
  const prisma = fake as unknown as PrismaService;
  const deletedKeys: string[] = [];
  const storage = {
    keyFromUrl: (url: string | null | undefined) => storageKeyFromUrl(url, {
      STORAGE_DRIVER: 'local', S3_BUCKET: 'almas-akhavan', S3_REGION: 'us-east-1',
    }),
    delete: async (key: string) => { deletedKeys.push(key); },
  } as unknown as StorageService;
  const admin = new AdminService(prisma, new CoreService(prisma), undefined, storage);
  fake.seed('category', [{ id: 'cat-1', name: 'برنج', slug: 'rice' }]);
  fake.seed('product', [{
    id: 'prod-1', name: 'برنج طارم', slug: 'tarem', description: '', categoryId: 'cat-1',
    status: 'ACTIVE', qualityGrade: 'GRADE_1', badges: [], ratingAvg: 0, reviewCount: 0,
    saleUnit: 'bag', manageStock: true, salesCount: 0,
  }]);
  const gallery = () => fake.rows('productImage')
    .filter((r) => r.productId === 'prod-1')
    .sort((a, b) => Number(a.sortOrder) - Number(b.sortOrder));
  const seedImages = (urls: string[]) => fake.seed('productImage', urls.map((url, i) => ({
    id: `img-${i + 1}`, productId: 'prod-1', url, thumbUrl: null, alt: null, sortOrder: i,
    createdAt: new Date(2026, 0, i + 1),
  })));
  return { fake, admin, gallery, seedImages, deletedKeys };
}

describe('product image URL validation', () => {
  it('accepts upload, bundled and absolute media URLs', () => {
    expect(validateProductImageUrl('/uploads/products/2026-12-26/a.jpg')).toContain('/uploads/');
    expect(validateProductImageUrl('/images/products/rice.jpg')).toContain('/images/');
    expect(validateProductImageUrl('http://localhost:9000/almas-akhavan/products/a.jpg')).toContain('http://');
    expect(validateProductImageUrl('https://cdn.example.com/a.webp?x=1')).toContain('https://');
  });

  it('rejects empty, relative, protocol-relative and dangerous-scheme URLs', () => {
    for (const bad of ['', '   ', 'rice.jpg', '//evil.example.com/a.jpg', 'data:image/png;base64,AAAA',
      'javascript:alert(1)', 'blob:https://example.com/x', '/uploads/../secret', 'https://user:pass@example.com/a.jpg']) {
      expect(() => validateProductImageUrl(bad), bad).toThrow();
    }
    expect(() => validateProductImageUrl(undefined)).toThrow();
  });

  it('normalizeCreateImages validates, caps count and densifies sortOrder', () => {
    expect(normalizeCreateImages([{ url: '/uploads/a.jpg' }, '/uploads/b.jpg']))
      .toEqual([
        { url: '/uploads/a.jpg', thumbUrl: null, alt: null, sortOrder: 0 },
        { url: '/uploads/b.jpg', thumbUrl: null, alt: null, sortOrder: 1 },
      ]);
    // explicit sortOrder wins over array position, ties keep array order
    expect(normalizeCreateImages([
      { url: '/uploads/a.jpg', sortOrder: 5 }, { url: '/uploads/b.jpg', sortOrder: 5 },
    ]).map((i) => i.url)).toEqual(['/uploads/a.jpg', '/uploads/b.jpg']);
    expect(() => normalizeCreateImages([{ url: '' }])).toThrow();
    expect(() => normalizeCreateImages([{}])).toThrow();
    expect(() => normalizeCreateImages([{ url: '/uploads/a.jpg', alt: 'x'.repeat(201) }])).toThrow();
    expect(() => normalizeCreateImages(
      Array.from({ length: MAX_PRODUCT_IMAGES + 1 }, (_, i) => ({ url: `/uploads/${i}.jpg` })),
    )).toThrow();
  });
});

describe('addProductImage', () => {
  it('appends at max+1 by default; first image is primary (sortOrder 0)', async () => {
    const { admin, gallery } = setup();
    const first = await admin.addProductImage('prod-1', { url: '/uploads/a.jpg' }, actor);
    const second = await admin.addProductImage('prod-1', { url: '/uploads/b.jpg', alt: ' برنج ' }, actor);
    expect(first.sortOrder).toBe(0);
    expect(second.sortOrder).toBe(1);
    expect(second.alt).toBe('برنج');
    expect(gallery().map((r) => [r.url, r.sortOrder])).toEqual([['/uploads/a.jpg', 0], ['/uploads/b.jpg', 1]]);
  });

  it('explicit sortOrder 0 inserts as primary and shifts the rest down', async () => {
    const { admin, gallery, seedImages } = setup();
    seedImages(['/uploads/a.jpg', '/uploads/b.jpg']);
    await admin.addProductImage('prod-1', { url: '/uploads/new.jpg', sortOrder: 0 }, actor);
    expect(gallery().map((r) => [r.url, r.sortOrder]))
      .toEqual([['/uploads/new.jpg', 0], ['/uploads/a.jpg', 1], ['/uploads/b.jpg', 2]]);
  });

  it('repairs legacy duplicate sortOrders instead of colliding with them', async () => {
    const { fake, admin, gallery } = setup();
    // Rows created before this fix all carried the schema default 0.
    fake.seed('productImage', [
      { id: 'old-1', productId: 'prod-1', url: '/uploads/a.jpg', sortOrder: 0, createdAt: new Date(2026, 0, 1) },
      { id: 'old-2', productId: 'prod-1', url: '/uploads/b.jpg', sortOrder: 0, createdAt: new Date(2026, 0, 2) },
    ]);
    await admin.addProductImage('prod-1', { url: '/uploads/c.jpg' }, actor);
    expect(gallery().map((r) => [r.id, r.sortOrder])).toEqual([['old-1', 0], ['old-2', 1], [expect.any(String), 2]]);
  });

  it('enforces max count, alt length, URL rules and product existence', async () => {
    const { admin, seedImages } = setup();
    await expect(admin.addProductImage('prod-1', { url: 'javascript:alert(1)' }, actor)).rejects.toThrow();
    await expect(admin.addProductImage('prod-1', { url: '/uploads/a.jpg', alt: 'x'.repeat(201) }, actor)).rejects.toThrow();
    await expect(admin.addProductImage('missing', { url: '/uploads/a.jpg' }, actor)).rejects.toThrow();
    seedImages(Array.from({ length: MAX_PRODUCT_IMAGES }, (_, i) => `/uploads/${i}.jpg`));
    await expect(admin.addProductImage('prod-1', { url: '/uploads/extra.jpg' }, actor)).rejects.toThrow();
  });
});

describe('reorderProductImages', () => {
  it('sets sortOrder=index in one go; first id becomes primary, audit logged', async () => {
    const { fake, admin, gallery, seedImages } = setup();
    seedImages(['/uploads/a.jpg', '/uploads/b.jpg', '/uploads/c.jpg']);
    const result = await admin.reorderProductImages('prod-1', ['img-3', 'img-1', 'img-2'], actor);
    expect(result.image).toBe('/uploads/c.jpg');
    expect(result.gallery).toEqual(['/uploads/c.jpg', '/uploads/a.jpg', '/uploads/b.jpg']);
    expect(gallery().map((r) => [r.id, r.sortOrder])).toEqual([['img-3', 0], ['img-1', 1], ['img-2', 2]]);
    expect(fake.rows('auditLog').some((r) => r.action === 'products.image.reorder')).toBe(true);
  });

  it('rejects duplicates, missing ids, foreign ids and unknown products', async () => {
    const { fake, admin, seedImages } = setup();
    seedImages(['/uploads/a.jpg', '/uploads/b.jpg']);
    fake.seed('productImage', [{ id: 'other-1', productId: 'prod-2', url: '/uploads/x.jpg', sortOrder: 0 }]);
    await expect(admin.reorderProductImages('prod-1', ['img-1', 'img-1'], actor)).rejects.toThrow();
    await expect(admin.reorderProductImages('prod-1', ['img-1'], actor)).rejects.toThrow();
    await expect(admin.reorderProductImages('prod-1', ['img-1', 'other-1'], actor)).rejects.toThrow();
    await expect(admin.reorderProductImages('missing', [], actor)).rejects.toThrow();
    // unchanged after failures
    expect(fake.rows('productImage').filter((r) => r.productId === 'prod-1')
      .map((r) => r.sortOrder).sort()).toEqual([0, 1]);
  });
});

describe('deleteProductImage', () => {
  it('deleting the primary compacts order and promotes the next image', async () => {
    const { admin, gallery, seedImages, deletedKeys } = setup();
    seedImages(['/uploads/products/a.jpg', '/uploads/products/b.jpg', '/uploads/products/c.jpg']);
    const result = await admin.deleteProductImage('prod-1', 'img-1', actor);
    expect(result.deleted).toBe(true);
    expect(result.image).toBe('/uploads/products/b.jpg');
    expect(gallery().map((r) => [r.id, r.sortOrder])).toEqual([['img-2', 0], ['img-3', 1]]);
    expect(deletedKeys).toEqual(['products/a.jpg']); // own upload cleaned up
  });

  it('keeps storage objects still referenced elsewhere and external URLs', async () => {
    const { fake, admin, seedImages, deletedKeys } = setup();
    seedImages(['/uploads/products/shared.jpg', 'https://cdn.example.com/ext.jpg']);
    fake.seed('banner', [{ id: 'ban-1', title: 'بنر', imageUrl: '/uploads/products/shared.jpg', placement: 'home-hero' }]);
    await admin.deleteProductImage('prod-1', 'img-1', actor);
    await admin.deleteProductImage('prod-1', 'img-2', actor);
    expect(deletedKeys).toEqual([]);
  });

  it('404s for an image that is not on the product', async () => {
    const { admin, seedImages } = setup();
    seedImages(['/uploads/a.jpg']);
    await expect(admin.deleteProductImage('prod-1', 'nope', actor)).rejects.toThrow();
  });
});

describe('back-compat presentation', () => {
  it('presentProduct image/gallery/images follow sortOrder even if input is unordered', () => {
    const presented = presentProduct({
      id: 'prod-1', name: 'برنج', slug: 'tarem', description: '', categoryId: 'cat-1', category: null,
      status: 'ACTIVE', qualityGrade: 'GRADE_1', badges: [], ratingAvg: 0, reviewCount: 0,
      saleUnit: 'bag', manageStock: true, salesCount: 0, reviews: [], variants: [], specs: [], faqs: [],
      images: [
        { id: 'img-2', productId: 'prod-1', url: '/uploads/b.jpg', thumbUrl: null, alt: null, sortOrder: 1, createdAt: new Date(2026, 0, 2) },
        { id: 'img-1', productId: 'prod-1', url: '/uploads/a.jpg', thumbUrl: null, alt: null, sortOrder: 0, createdAt: new Date(2026, 0, 1) },
      ],
      createdAt: new Date(), updatedAt: new Date(), deletedAt: null,
    } as never);
    expect(presented.image).toBe('/uploads/a.jpg');
    expect(presented.gallery).toEqual(['/uploads/a.jpg', '/uploads/b.jpg']);
    expect(presented.images.map((i) => i.id)).toEqual(['img-1', 'img-2']);
  });

  it('product create stores the validated gallery; PATCH update never wipes it', async () => {
    const { admin, fake } = setup();
    const created = await admin.createProduct({
      name: 'برنج جدید', categoryId: 'rice', price: 1000, weightKg: 5,
      images: [{ url: '/uploads/a.jpg' }, { url: '/uploads/b.jpg', alt: 'دوم' }],
    }, actor) as { id: string; images: Array<{ url: string; sortOrder: number }> };
    expect(created.images.map((i) => [i.url, i.sortOrder]))
      .toEqual([['/uploads/a.jpg', 0], ['/uploads/b.jpg', 1]]);
    await admin.updateProduct(created.id, { name: 'برنج جدیدتر', images: [] }, actor);
    expect(fake.rows('productImage').filter((r) => r.productId === created.id)).toHaveLength(2);
    await expect(admin.createProduct({
      name: 'بد', categoryId: 'rice', images: [{ url: 'data:image/png;base64,AAAA' }],
    }, actor)).rejects.toThrow();
  });
});

describe('storageKeyFromUrl', () => {
  const local = { STORAGE_DRIVER: 'local', S3_BUCKET: 'almas-akhavan', S3_REGION: 'us-east-1' };
  const s3 = {
    STORAGE_DRIVER: 's3', S3_BUCKET: 'almas-akhavan', S3_REGION: 'us-east-1',
    S3_PUBLIC_URL: 'http://localhost:9000/almas-akhavan',
  };
  it('only maps URLs this storage produced', () => {
    expect(storageKeyFromUrl('/uploads/products/2026-12-26/a.jpg', local)).toBe('products/2026-12-26/a.jpg');
    expect(storageKeyFromUrl('/images/banners/hero.jpg', local)).toBeNull();
    expect(storageKeyFromUrl('https://cdn.example.com/a.jpg', local)).toBeNull();
    expect(storageKeyFromUrl('/uploads/../secret', local)).toBeNull();
    expect(storageKeyFromUrl('http://localhost:9000/almas-akhavan/products/a.jpg', s3)).toBe('products/a.jpg');
    expect(storageKeyFromUrl('http://localhost:9000/other-bucket/a.jpg', s3)).toBeNull();
    expect(storageKeyFromUrl(null, local)).toBeNull();
  });
});
