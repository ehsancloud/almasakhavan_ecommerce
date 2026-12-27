import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { FakePrisma } from './fake-prisma';
import { CoreService } from '../src/modules/core/core.service';
import { PosService } from '../src/modules/pos/pos.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { SmsService } from '../src/modules/core/adapters';
import { presentProduct } from '../src/modules/catalog/catalog.service';
import { PERMISSIONS, ROLE_PERMISSIONS } from '../src/common/permissions';
import type { PrismaService } from '../src/prisma/prisma.service';
import type { AuthUser } from '../src/common/auth';

const actor: AuthUser = {
  id: 'pos-1', mobile: '09120000004', email: 'pos@almasakhavan.ir',
  fullName: 'مدیر حضوری', type: 'ADMIN', roleKey: 'POS_MANAGER', permissions: [],
};

function posSetup() {
  const fake = new FakePrisma();
  const prisma = fake as unknown as PrismaService;
  const core = new CoreService(prisma);
  const sms = { sendTemplate: async () => true, sendRaw: async () => true } as unknown as SmsService;
  const pos = new PosService(prisma, core, sms);
  fake.seed('product', [{
    id: 'prod-1', name: 'برنج', slug: 'rice', description: '', categoryId: 'cat-1',
    status: 'ACTIVE', qualityGrade: 'GRADE_1', badges: [], ratingAvg: 0, reviewCount: 0,
    saleUnit: 'bag', manageStock: true, salesCount: 0,
  }]);
  fake.seed('productVariant', [{
    id: 'var-1', productId: 'prod-1', weightKg: 5, sku: 'rice-5kg', price: 10000n,
    compareAtPrice: null, stock: 50, reservedStock: 0, lowStockThreshold: 2, active: true, isDefault: true,
  }]);
  fake.seed('party', [{
    id: 'party-1', type: 'CUSTOMER', name: 'مشتری تست', mobile: '09120000010',
    openingBalance: 0n, openingBalanceType: 'NONE', isActive: true,
  }]);
  fake.seed('sequenceCounter', [
    { id: 's1', key: 'sales-invoice', value: 1000 },
    { id: 's2', key: 'payment-doc', value: 300 },
  ]);
  return { fake, prisma, core, pos };
}

describe('deep-test fix2 regressions', () => {
  it('#1 POS_MANAGER has pos.settings read+write; other staff roles do not', () => {
    expect(PERMISSIONS).toContain('pos.settings.read');
    expect(ROLE_PERMISSIONS.POS_MANAGER).toContain('pos.settings.read');
    expect(ROLE_PERMISSIONS.POS_MANAGER).toContain('pos.settings.write');
    expect(ROLE_PERMISSIONS.AUTHOR).not.toContain('pos.settings.read');
    expect(ROLE_PERMISSIONS.SUPPORT).not.toContain('pos.settings.write');
    expect(ROLE_PERMISSIONS.SUPER_ADMIN).toContain('pos.settings.read');
  });

  it('#2 cancelling a partially-settled invoice cancels settle docs and nets balance to zero', async () => {
    const { pos, fake, core } = posSetup();
    const invoice = await pos.createSalesInvoice({
      partyId: 'party-1', paymentMethod: 'CREDIT', paidAmount: 0,
      items: [{ variantId: 'var-1', quantity: 2, unitPrice: 10000 }],
    }, actor);
    const settled = await pos.settleInvoice(invoice.id, 5000, 'CASH', actor);
    expect(await core.partyBalance('party-1')).toBe(15000n);
    const canceled = await pos.cancelSalesInvoice(invoice.id, actor);
    expect(canceled.status).toBe('CANCELED');
    expect(canceled.paidAmount).toBe(0n);
    expect(await core.partyBalance('party-1')).toBe(0n);
    const doc = fake.rows('paymentDoc').find((d) => d.id === settled.paymentDoc.id);
    expect(doc?.status).toBe('CANCELED');
    expect(fake.rows('productVariant')[0]?.stock).toBe(50);
    // manual cancel of the already-canceled doc stays a no-op (no double reversal)
    await pos.cancelPaymentDoc(settled.paymentDoc.id, actor);
    expect(await core.partyBalance('party-1')).toBe(0n);
  });

  it('#3 presentProduct derives rating/reviewCount from approved reviews only', () => {
    const base = {
      id: 'p1', name: 'برنج', slug: 'rice', description: '', categoryId: 'c1', category: null,
      status: 'ACTIVE', qualityGrade: 'GRADE_1', badges: [], ratingAvg: 4.8, reviewCount: 12,
      saleUnit: 'bag', manageStock: true, salesCount: 0, variants: [], images: [], specs: [], faqs: [],
      createdAt: new Date(), updatedAt: new Date(),
    };
    const none = presentProduct({ ...base, reviews: [] } as never);
    expect(none.ratingAvg).toBe(0);
    expect(none.rating).toBe(0);
    expect(none.reviewCount).toBe(0);
    const some = presentProduct({ ...base, reviews: [{ rating: 5 }, { rating: 4 }] } as never);
    expect(some.ratingAvg).toBe(4.5);
    expect(some.reviewCount).toBe(2);
  });

  it('#5 blog title-only update does not regenerate slug; create does', () => {
    const fake = new FakePrisma();
    const admin = new AdminService(fake as unknown as PrismaService, new CoreService(fake as unknown as PrismaService));
    expect(admin.sanitizePost({ title: 'عنوان جدید' })).not.toHaveProperty('slug');
    expect(admin.sanitizePost({ title: 'New Title' }, { generateSlug: true }).slug).toBe('new-title');
    expect(admin.sanitizePost({ title: 'x', slug: 'My Slug' }).slug).toBe('my-slug');
  });

  it('#6 cheques report default window includes future-due cheques', async () => {
    const { pos, fake } = posSetup();
    fake.seed('cheque', [{
      id: 'ch-1', number: '99', direction: 'RECEIVED', ownerPartyId: 'party-1', amount: 7000n,
      bank: 'ملی', dueDate: new Date(Date.now() + 30 * 86400_000), status: 'PENDING',
    }]);
    const report = await pos.reports('cheques', {});
    expect(report.count).toBe(1);
    expect(report.totalPending).toBe(7000);
  });

  it('#14 console SMS sends are recorded in SmsLog with OTP masked', async () => {
    const fake = new FakePrisma();
    const sms = new SmsService(fake as unknown as PrismaService);
    await sms.sendTemplate('09123456789', 'otp', { code: '654321' });
    await sms.sendRaw('09123456789', 'سلام');
    const logs = fake.rows('smsLog');
    expect(logs).toHaveLength(2);
    expect(logs[0]).toMatchObject({ templateKey: 'otp', provider: 'console', status: 'SENT' });
    expect(String(logs[0]?.text)).not.toContain('654321');
    expect(logs[1]).toMatchObject({ templateKey: null, status: 'SENT' });
  });
});
