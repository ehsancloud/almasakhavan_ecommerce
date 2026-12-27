import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { presentOrder } from '../src/modules/commerce/commerce.service';

const baseOrder = {
  id: 'o1', number: '10001', status: 'SHIPPED', paymentStatus: 'PAID',
  subtotal: 100n, discountTotal: 0n, shippingCost: 0n, total: 100n,
  shippingNameSnapshot: 'تحویل از فروشگاه', paymentMethod: 'ONLINE',
  addressSnapshot: {}, note: null, createdAt: new Date(), updatedAt: new Date(),
};

describe('explicit pickup flag', () => {
  it('presentOrder exposes isPickup from the snapshot, not the name', () => {
    // Name no longer contains «حضوری» — the flag alone decides.
    expect(presentOrder({ ...baseOrder, shippingIsPickupSnapshot: true }).isPickup).toBe(true);
    expect(presentOrder({ ...baseOrder, shippingNameSnapshot: 'تحویل حضوری', shippingIsPickupSnapshot: false }).isPickup).toBe(false);
    expect(presentOrder(baseOrder).isPickup).toBe(false);
  });

  it('migration adds both columns and backfills from the old name rule', () => {
    const sql = readFileSync('prisma/migrations/20261224000000_shipping_is_pickup/migration.sql', 'utf8');
    expect(sql).toContain('ALTER TABLE "ShippingMethod" ADD COLUMN "isPickup"');
    expect(sql).toContain('ALTER TABLE "Order" ADD COLUMN "shippingIsPickupSnapshot"');
    expect(sql).toContain("LIKE '%حضوری%'");
  });

  it('seed marks only the in-person method as pickup', () => {
    const seed = readFileSync('prisma/seed.ts', 'utf8');
    expect(seed.match(/isPickup: true/g)).toHaveLength(1);
    expect(seed).toContain("name: 'تحویل حضوری از فروشگاه'");
  });
});
