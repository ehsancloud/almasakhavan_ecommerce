import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { FakePrisma } from './fake-prisma';
import { AdminController } from '../src/modules/admin/admin.controller';
import type { AuthUser } from '../src/common/auth';
import type { PrismaService } from '../src/prisma/prisma.service';

const actor: AuthUser = {
  id: 'admin-1', mobile: '09120000001', email: null, fullName: 'مدیر',
  type: 'ADMIN', roleKey: 'SUPER_ADMIN', permissions: ['*'],
  sessionFamilyId: null,
};

function setup() {
  const fake = new FakePrisma();
  const prisma = fake as unknown as PrismaService;
  const core = {
    audit: async () => undefined,
    partyBalance: async () => 0n,
  };
  const controller = new AdminController(
    null as never, null as never, prisma, core as never,
    null as never, null as never,
  );
  fake.seed('user', [
    { id: 'cust-1', mobile: '09120000003', fullName: 'مشتری یک', type: 'CUSTOMER', status: 'ACTIVE', deletedAt: null, createdAt: new Date() },
    { id: 'cust-2', mobile: '09120000004', fullName: 'مشتری دو', type: 'CUSTOMER', status: 'DELETED', deletedAt: new Date(), createdAt: new Date() },
  ]);
  fake.seed('refreshToken', [
    { id: 'rt-1', userId: 'cust-1', revokedAt: null },
  ]);
  return { fake, controller };
}

describe('admin customer delete / restore', () => {
  it('soft-deletes, revokes sessions, hides from default list, shows with includeDeleted', async () => {
    const { fake, controller } = setup();
    const res = await controller.deleteCustomer(actor, 'cust-1', {});
    expect(res.status).toBe('DELETED');
    expect(res.deletedAt).toBeTruthy();
    expect(fake.rows('refreshToken')[0].revokedAt).toBeTruthy();

    const def = await controller.listCustomers({});
    expect(def.items.map((i: { id: string }) => i.id)).toEqual([]);
    const incl = await controller.listCustomers({ includeDeleted: '1' });
    expect(incl.items.map((i: { id: string }) => i.id).sort())
      .toEqual(['cust-1', 'cust-2']);
    const byStatus = await controller.listCustomers({ status: 'DELETED' });
    expect(byStatus.items).toHaveLength(2);
  });

  it('restores a soft-deleted customer to ACTIVE', async () => {
    const { controller } = setup();
    const res = await controller.restoreCustomer(actor, 'cust-2');
    expect(res.status).toBe('ACTIVE');
    expect(res.deletedAt).toBeNull();
  });

  it('permanent delete requires soft-delete first', async () => {
    const { controller } = setup();
    await expect(
      controller.deleteCustomer(actor, 'cust-1', { permanent: '1' }),
    ).rejects.toMatchObject({ code: 'CUSTOMER_NOT_DELETED' });
    const res = await controller.deleteCustomer(actor, 'cust-2', { permanent: '1' });
    expect(res).toMatchObject({ deleted: true, permanent: true });
  });

  it('unknown customer is a 404, not a silent success', async () => {
    const { controller } = setup();
    await expect(controller.deleteCustomer(actor, 'nope', {}))
      .rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
