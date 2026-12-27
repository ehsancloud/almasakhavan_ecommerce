import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { FakePrisma } from './fake-prisma';
import { CoreService } from '../src/modules/core/core.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { PosService } from '../src/modules/pos/pos.service';
import { SmsService } from '../src/modules/core/adapters';
import { SEED_BLOG_POSTS } from '../prisma/blog-content';
import type { PrismaService } from '../src/prisma/prisma.service';

function setup() {
  const fake = new FakePrisma();
  const prisma = fake as unknown as PrismaService;
  const core = new CoreService(prisma);
  const admin = new AdminService(prisma, core);
  const sms = { sendTemplate: async () => true, sendRaw: async () => true } as unknown as SmsService;
  const pos = new PosService(prisma, core, sms);
  return { fake, admin, pos };
}

describe('fix4 backend/data definitions', () => {
  it('seed blog bodies are real articles, no sample text', () => {
    expect(SEED_BLOG_POSTS).toHaveLength(3);
    for (const post of SEED_BLOG_POSTS) {
      expect(post.bodyHtml).not.toContain('متن نمونه');
      expect(post.bodyHtml.length).toBeGreaterThan(800);
      expect(post.excerpt.length).toBeGreaterThan(20);
    }
  });

  it('inventory + kardex exclude deleted-product variants; ledger rows remain', async () => {
    const { fake, admin } = setup();
    fake.seed('product', [
      { id: 'p-live', name: 'برنج زنده', slug: 'live', categoryId: 'c1', status: 'ACTIVE' },
      { id: 'p-dead', name: 'DEEPTEST Rice', slug: 'dead', categoryId: 'c1', status: 'ARCHIVED', deletedAt: new Date() },
    ]);
    fake.seed('productVariant', [
      { id: 'v-live', productId: 'p-live', weightKg: 5, sku: 'live-5kg', price: 1000n, stock: 10 },
      // variant itself not soft-deleted (the original leak)
      { id: 'v-dead', productId: 'p-dead', weightKg: 5, sku: 'DEEPTEST-5KG', price: 1000n, stock: 50 },
    ]);
    fake.seed('stockMovement', [
      { id: 'm1', variantId: 'v-live', delta: 10, balanceAfter: 10, reason: 'ADJUSTMENT' },
      { id: 'm2', variantId: 'v-dead', delta: 50, balanceAfter: 50, reason: 'ADJUSTMENT' },
    ]);
    const inv = await admin.inventory({});
    expect(inv.items.map((i) => i.sku)).toEqual(['live-5kg']);
    expect((await admin.variantMovements('v-dead', {})).meta.total).toBe(0);
    expect((await admin.variantMovements('p-dead', {})).meta.total).toBe(0);
    expect((await admin.variantMovements('v-live', {})).meta.total).toBe(1);
    expect(fake.rows('stockMovement')).toHaveLength(2); // ledger untouched
  });

  it('dashboard: newCustomers30d vs totalCustomers exclude deleted; totalSales paid-only', async () => {
    const { fake, admin } = setup();
    const now = new Date();
    const old = new Date(now.getTime() - 90 * 86400_000);
    fake.seed('user', [
      { id: 'u1', mobile: '09120000021', fullName: 'جدید', type: 'CUSTOMER', status: 'ACTIVE', createdAt: now },
      { id: 'u2', mobile: '09120000022', fullName: 'قدیمی', type: 'CUSTOMER', status: 'BLOCKED', createdAt: old },
      { id: 'u3', mobile: '09120000023', fullName: 'DEEPTEST', type: 'CUSTOMER', status: 'DELETED', deletedAt: now, createdAt: now },
      { id: 'u4', mobile: '09120000024', fullName: 'مدیر', type: 'ADMIN', status: 'ACTIVE', createdAt: now },
    ]);
    fake.seed('order', [
      { id: 'o1', number: '#1', userId: 'u1', status: 'PAID', paymentStatus: 'PAID', total: 330000n, subtotal: 250000n, shippingCost: 80000n, createdAt: now },
      { id: 'o2', number: '#2', userId: 'u1', status: 'CANCELED', paymentStatus: 'PAID', total: 999000n, subtotal: 999000n, createdAt: now },
    ]);
    const s = await admin.dashboardSummary();
    expect(s.newCustomers30d).toBe(1);
    expect(s.totalCustomers).toBe(2);
    expect(s.totalSales).toBe(330000);
    expect(s.totalOrders).toBe(1);
    expect(s.definitions.totalCustomers).toContain('non-deleted');
  });

  it('reports best-sellers reconcile: all paid products, share of productSalesTotal', async () => {
    const { fake, admin } = setup();
    const now = new Date();
    fake.seed('product', [
      { id: 'p1', name: 'طارم', slug: 'tarom', categoryId: 'c1', status: 'ACTIVE' },
      { id: 'p2', name: 'DEEPTEST Rice', slug: 'dead', categoryId: 'c1', status: 'ARCHIVED', deletedAt: now },
    ]);
    fake.seed('order', [
      { id: 'o1', number: '#1', userId: 'u1', status: 'PAID', paymentStatus: 'PAID', total: 580000n, subtotal: 500000n, discountTotal: 0n, shippingCost: 80000n, createdAt: now },
      { id: 'o2', number: '#2', userId: 'u2', status: 'COMPLETED', paymentStatus: 'PAID', total: 307000n, subtotal: 330000n, discountTotal: 33000n, shippingCost: 10000n, createdAt: now },
      { id: 'o3', number: '#3', userId: 'u1', status: 'CANCELED', paymentStatus: 'PENDING', total: 1n, subtotal: 1n, createdAt: now },
    ]);
    fake.seed('orderItem', [
      { id: 'i1', orderId: 'o1', productId: 'p1', quantity: 2, unitPrice: 250000n, lineTotal: 500000n },
      { id: 'i2', orderId: 'o2', productId: 'p2', quantity: 3, unitPrice: 110000n, lineTotal: 330000n },
      { id: 'i3', orderId: 'o3', productId: 'p1', quantity: 9, unitPrice: 1n, lineTotal: 1n },
    ]);
    const r = await admin.reports({});
    expect(r.salesTotal).toBe(887000);
    expect(r.productSalesTotal).toBe(830000);
    expect(r.salesTotal).toBe(r.productSalesTotal - r.discountTotal + r.shippingTotal);
    expect(r.productSales).toHaveLength(2);
    const dead = r.productSales.find((p) => p.productId === 'p2');
    expect(dead?.productDeleted).toBe(true);
    expect(dead?.revenue).toBe(330000);
    const shareSum = r.productSales.reduce((a, p) => a + p.sharePercent, 0);
    expect(Math.abs(shareSum - 100)).toBeLessThanOrEqual(0.1);
  });

  it('kardex + recent-orders + reports exclude DEEPTEST/deleted-party data; ledger intact', async () => {
    const { fake, admin } = setup();
    const now = new Date();
    fake.seed('product', [
      { id: 'p-live', name: 'برنج زنده', slug: 'live', categoryId: 'c1', status: 'ACTIVE' },
    ]);
    fake.seed('productVariant', [
      { id: 'v-live', productId: 'p-live', weightKg: 5, sku: 'live-5kg', price: 1000n, stock: 10 },
    ]);
    fake.seed('user', [
      { id: 'u-real', mobile: '09120000031', fullName: 'مشتری واقعی', type: 'CUSTOMER', status: 'ACTIVE', createdAt: now },
      { id: 'u-test', mobile: '09120000032', fullName: 'DEEPTEST-B Customer', type: 'CUSTOMER', status: 'DELETED', deletedAt: now, createdAt: now },
    ]);
    fake.seed('party', [
      { id: 'party-test', type: 'CUSTOMER', name: 'DEEPTEST-B Customer', isActive: false, deletedAt: now },
    ]);
    fake.seed('order', [
      { id: 'o-real', number: '#20001', userId: 'u-real', status: 'PAID', paymentStatus: 'PAID', total: 100000n, subtotal: 100000n, createdAt: now },
      // paid + completed test order: must not inflate dashboard/reports
      { id: 'o-test', number: '#20002', userId: 'u-test', status: 'COMPLETED', paymentStatus: 'PAID', total: 999000n, subtotal: 999000n, note: 'DEEPTEST-B order', createdAt: now },
    ]);
    fake.seed('salesInvoice', [
      { id: 'f-test', number: 'F-2001', partyId: 'party-test', date: now, payable: 50000n, status: 'CANCELED', deletedAt: now },
    ]);
    fake.seed('stockMovement', [
      { id: 'm-real', variantId: 'v-live', delta: -1, balanceAfter: 9, reason: 'ONLINE_ORDER', refType: 'ORDER', refId: 'o-real' },
      { id: 'm-note', variantId: 'v-live', delta: -2, balanceAfter: 7, reason: 'ADJUSTMENT', refType: 'MANUAL', note: 'DEEPTEST-B adjust -2' },
      { id: 'm-order-ref', variantId: 'v-live', delta: -3, balanceAfter: 4, reason: 'ONLINE_ORDER', refType: 'ORDER', refId: 'o-test' },
      { id: 'm-invoice-ref', variantId: 'v-live', delta: 2, balanceAfter: 6, reason: 'CANCEL', refType: 'SALES_INVOICE', refId: 'f-test' },
    ]);
    const kardex = await admin.allMovements({});
    expect(kardex.meta.total).toBe(1);
    expect(kardex.items.map((m) => m.id)).toEqual(['m-real']);
    expect((await admin.variantMovements('v-live', {})).meta.total).toBe(1);
    expect(fake.rows('stockMovement')).toHaveLength(4); // ledger untouched
    expect((await admin.recentOrders(10)).map((o) => o.number)).toEqual(['#20001']);
    expect((await admin.listOrders({})).items.map((o) => o.number)).toEqual(['#20001']);
    const summary = await admin.dashboardSummary();
    expect(summary.totalSales).toBe(100000);
    expect(summary.totalOrders).toBe(1);
    const report = await admin.reports({});
    expect(report.salesTotal).toBe(100000);
    expect(report.orderCount).toBe(1);
  });

  it('POS dashboard: today (Tehran) vs month vs total, canceled excluded', async () => {
    const { fake, pos } = setup();
    const now = new Date();
    const longAgo = new Date(now.getTime() - 400 * 86400_000);
    fake.seed('party', [
      { id: 'party-1', type: 'CUSTOMER', name: 'مشتری', isActive: true },
      { id: 'party-2', type: 'CUSTOMER', name: 'DEEPTEST', isActive: false, deletedAt: now },
    ]);
    fake.seed('salesInvoice', [
      { id: 'f1', number: 'F-1', partyId: 'party-1', date: now, payable: 100000n, paidAmount: 100000n, status: 'SETTLED' },
      { id: 'f2', number: 'F-2', partyId: 'party-1', date: longAgo, payable: 50000n, paidAmount: 50000n, status: 'SETTLED' },
      { id: 'f3', number: 'F-3', partyId: 'party-2', date: now, payable: 240000n, paidAmount: 0n, status: 'CANCELED' },
    ]);
    const d = await pos.dashboard();
    expect(d.todaySales).toBe(100000);
    expect(d.todaySalesTehran).toBe(100000);
    expect(d.todaySalesCount).toBe(1);
    expect(d.totalSales).toBe(150000);
    expect(d.totalSalesCount).toBe(2);
    expect(d.monthSales).toBe(100000);
    expect(d.activeCustomers).toBe(1);
    expect(d.definitions.todaySales).toContain('Tehran');
  });
});
