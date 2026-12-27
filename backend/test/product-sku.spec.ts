import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { FakePrisma } from './fake-prisma';
import { CoreService } from '../src/modules/core/core.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { AllExceptionsFilter } from '../src/common/http';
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

const variant = (sku: string) => ({
  weightKg: 1, sku, price: 1, stock: 10, lowStockThreshold: 10, active: true,
});

describe('product create SKU rules (round 4: create-with-images vanished)', () => {
  it('recreating with the SKU of a deleted product succeeds, images included', async () => {
    const { fake, admin } = setup();
    // Previous test product was soft-deleted; its variant row (and the
    // globally-unique SKU) remained, which used to 500 the recreate.
    fake.seed('product', [{
      id: 'dead-1', name: 'محصول تست', slug: 'test', description: '', categoryId: 'cat-1',
      status: 'ARCHIVED', deletedAt: new Date(),
    }]);
    fake.seed('productVariant', [{
      id: 'dead-var-1', productId: 'dead-1', sku: 'TRM-1KG', weightKg: 1,
      price: 1n, stock: 0, deletedAt: new Date(), active: false,
    }]);

    const created = await admin.createProduct({
      name: 'محصول تست', slug: 'test', categoryId: 'rice', status: 'ACTIVE',
      variants: [variant('TRM-1KG')],
      images: [
        { url: 'http://localhost:9000/almas-akhavan/products/a.png' },
        { url: 'http://localhost:9000/almas-akhavan/products/b.png' },
      ],
    }, actor) as { id: string; slug: string; images: Array<{ url: string }>; variants: Array<{ sku: string }> };

    expect(created.slug).toBe('test');
    expect(created.variants.map((v) => v.sku)).toEqual(['TRM-1KG']);
    expect(created.images).toHaveLength(2);
    // Dead holder released the SKU, history row preserved.
    const dead = fake.rows('productVariant').find((r) => r.id === 'dead-var-1');
    expect(dead?.sku).toBe('TRM-1KG#deleted-dead-var-1');
    // And it is listable (not soft-deleted / archived).
    const live = fake.rows('product').filter((r) => !r.deletedAt);
    expect(live.map((r) => r.id)).toEqual([created.id]);
  });

  it('SKU held by a live product is a clear 409 conflict, not a 500', async () => {
    const { fake, admin } = setup();
    fake.seed('product', [{
      id: 'live-1', name: 'برنج طارم', slug: 'tarom', description: '', categoryId: 'cat-1',
      status: 'ACTIVE', deletedAt: null,
    }]);
    fake.seed('productVariant', [{
      id: 'live-var-1', productId: 'live-1', sku: 'TRM-1KG', weightKg: 1,
      price: 100n, stock: 5, deletedAt: null, active: true,
    }]);

    const attempt = admin.createProduct({
      name: 'محصول تست', slug: 'test', categoryId: 'rice', status: 'ACTIVE',
      variants: [variant('TRM-1KG')],
      images: [{ url: 'http://localhost:9000/almas-akhavan/products/a.png' }],
    }, actor);
    await expect(attempt).rejects.toThrow(/قبلاً برای محصول دیگری/);
    await expect(attempt).rejects.toMatchObject({ code: 'SKU_DUPLICATE' });
    // Nothing half-created.
    expect(fake.rows('product').filter((r) => !r.deletedAt)).toHaveLength(1);
  });

  it('duplicate SKU inside one payload is a validation error', async () => {
    const { admin } = setup();
    await expect(admin.createProduct({
      name: 'محصول تست', slug: 'test', categoryId: 'rice',
      variants: [variant('TRM-1KG'), variant('TRM-1KG')],
    }, actor)).rejects.toThrow(/تکراری/);
  });

  it('update adding a variant with a dead SKU reuses it; live SKU conflicts', async () => {
    const { fake, admin } = setup();
    const created = await admin.createProduct({
      name: 'برنج', slug: 'rice-1', categoryId: 'rice', variants: [variant('RICE-1KG')],
    }, actor) as { id: string };
    fake.seed('productVariant', [{
      id: 'dead-var-2', productId: 'gone', sku: 'RICE-5KG', weightKg: 5,
      price: 1n, stock: 0, deletedAt: new Date(), active: false,
    }]);
    const updated = await admin.updateProduct(created.id, {
      variants: [{ ...variant('RICE-5KG'), weightKg: 5 }],
    }, actor) as { variants: Array<{ sku: string }> };
    expect(updated.variants.map((v) => v.sku)).toContain('RICE-5KG');

    fake.seed('product', [{
      id: 'live-2', name: 'دیگر', slug: 'other', description: '', categoryId: 'cat-1',
      status: 'ACTIVE', deletedAt: null,
    }]);
    fake.seed('productVariant', [{
      id: 'live-var-2', productId: 'live-2', sku: 'OTHER-1KG', weightKg: 1,
      price: 1n, stock: 1, deletedAt: null, active: true,
    }]);
    await expect(admin.updateProduct(created.id, {
      variants: [variant('OTHER-1KG')],
    }, actor)).rejects.toThrow(/قبلاً برای محصول دیگری/);
  });
});

describe('AllExceptionsFilter unique-constraint mapping', () => {
  it('maps Prisma P2002 (sku) to 409 SKU_DUPLICATE with Persian message', () => {
    const filter = new AllExceptionsFilter();
    let status = 0;
    let body: Record<string, unknown> = {};
    const reply = {
      status(code: number) { status = code; return this; },
      send(payload: unknown) { body = payload as Record<string, unknown>; },
      header() { return this; },
    };
    const host = {
      switchToHttp: () => ({
        getResponse: () => reply,
        getRequest: () => ({ id: 'req-test', headers: {} }),
      }),
    };
    const p2002 = Object.assign(new Error('Unique constraint failed on the fields: (`sku`)'), {
      code: 'P2002', meta: { modelName: 'Product', target: ['sku'] },
    });
    filter.catch(p2002, host as never);
    expect(status).toBe(409);
    expect(body.code).toBe('SKU_DUPLICATE');
    expect(String(body.message)).toContain('SKU');
  });
});
