import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { FakePrisma } from './fake-prisma';
import { CoreService } from '../src/modules/core/core.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { AdminAccountService } from '../src/modules/auth/admin-account.service';
import { AdminAccountController } from '../src/modules/auth/admin-account.controller';
import { ADMIN_ONLY_KEY, type AuthUser } from '../src/common/auth';
import { PERMISSIONS } from '../src/common/permissions';
import type { PrismaService } from '../src/prisma/prisma.service';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const now = Date.now();

const superAdmin: AuthUser = {
  id: 'admin-1', mobile: '09120000001', email: 'boss@example.ir',
  fullName: 'مدیر ارشد', type: 'ADMIN', roleKey: 'SUPER_ADMIN',
  permissions: ['*'], sessionFamilyId: 'fam-current',
};
const author: AuthUser = {
  id: 'admin-2', mobile: '09120000002', email: null,
  fullName: 'نویسنده', type: 'ADMIN', roleKey: 'AUTHOR',
  permissions: ['dashboard.read', 'blog.write'], sessionFamilyId: null,
};
const customer: AuthUser = {
  id: 'cust-1', mobile: '09120000003', email: null,
  fullName: 'مشتری', type: 'CUSTOMER', roleKey: 'CUSTOMER',
  permissions: [], sessionFamilyId: 'fam-customer',
};

async function setup() {
  const fake = new FakePrisma();
  const prisma = fake as unknown as PrismaService;
  const account = new AdminAccountService(prisma, new CoreService(prisma));
  fake.seed('role', [
    { id: 'role-super', key: 'SUPER_ADMIN', nameFa: 'مدیر ارشد' },
    { id: 'role-author', key: 'AUTHOR', nameFa: 'نویسنده' },
    { id: 'role-customer', key: 'CUSTOMER', nameFa: 'مشتری' },
  ]);
  fake.seed('permission', [
    { id: 'perm-dashboard', key: 'dashboard.read' },
    { id: 'perm-blog', key: 'blog.write' },
  ]);
  fake.seed('rolePermission', [
    { id: 'rp-1', roleId: 'role-author', permissionId: 'perm-dashboard' },
    { id: 'rp-2', roleId: 'role-author', permissionId: 'perm-blog' },
  ]);
  fake.seed('user', [
    {
      id: 'admin-1', mobile: '09120000001', email: 'boss@example.ir', fullName: 'مدیر ارشد',
      type: 'ADMIN', roleId: 'role-super', passwordHash: await AuthService.hashPassword('current-password-1'),
      lastLoginAt: new Date(now - HOUR), createdAt: new Date(now - 90 * DAY),
    },
    {
      id: 'admin-2', mobile: '09120000002', fullName: 'نویسنده',
      type: 'ADMIN', roleId: 'role-author', passwordHash: await AuthService.hashPassword('author-password-1'),
    },
    { id: 'cust-1', mobile: '09120000003', fullName: 'مشتری', type: 'CUSTOMER', roleId: 'role-customer' },
  ]);
  return { fake, account };
}

function seedToken(fake: FakePrisma, row: Record<string, unknown>) {
  fake.seed('refreshToken', [{
    userId: 'admin-1', tokenHash: `hash-${String(row.id)}`, ip: '10.0.0.1', userAgent: 'TestBrowser/1.0',
    expiresAt: new Date(now + 7 * DAY), revokedAt: null, ...row,
  }]);
}

/** Current family (rotated once), another live family, a revoked and an expired one. */
function seedSessions(fake: FakePrisma) {
  seedToken(fake, { id: 't1', familyId: 'fam-current', createdAt: new Date(now - 2 * DAY), revokedAt: new Date(now - HOUR) });
  seedToken(fake, { id: 't2', familyId: 'fam-current', createdAt: new Date(now - HOUR), ip: '10.0.0.9' });
  seedToken(fake, { id: 't3', familyId: 'fam-other', createdAt: new Date(now - 3 * HOUR), ip: '10.0.0.2', userAgent: 'Phone/2.0' });
  seedToken(fake, { id: 't4', familyId: 'fam-revoked', createdAt: new Date(now - 5 * DAY), revokedAt: new Date(now - 4 * DAY) });
  seedToken(fake, { id: 't5', familyId: 'fam-expired', createdAt: new Date(now - 40 * DAY), expiresAt: new Date(now - DAY) });
  seedToken(fake, { id: 't6', userId: 'admin-2', familyId: 'fam-foreign', createdAt: new Date(now - HOUR) });
}

describe('admin account page API (round 8)', () => {
  it('controller is @AdminOnly at class level', () => {
    expect(Reflect.getMetadata(ADMIN_ONLY_KEY, AdminAccountController)).toBe(true);
  });

  it('getAccount expands SUPER_ADMIN permissions and reports real account state', async () => {
    const { account } = await setup();
    const me = await account.getAccount(superAdmin);
    expect(me).toMatchObject({
      id: 'admin-1', fullName: 'مدیر ارشد', email: 'boss@example.ir', mobile: '09120000001',
      type: 'ADMIN', status: 'ACTIVE', role: { key: 'SUPER_ADMIN', nameFa: 'مدیر ارشد' },
      isSuperAdmin: true, otpRequired: true, hasPassword: true, notifySms: true, notifyEmail: true,
    });
    expect(me.permissions).toEqual([...PERMISSIONS]);
    expect(me.lastLoginAt).toEqual(new Date(now - HOUR));
  });

  it('getAccount returns only the granted permissions for a non-super admin', async () => {
    const { account } = await setup();
    const me = await account.getAccount(author);
    expect(me.isSuperAdmin).toBe(false);
    expect(me.role).toEqual({ key: 'AUTHOR', nameFa: 'نویسنده' });
    expect(me.permissions.sort()).toEqual(['blog.write', 'dashboard.read']);
  });

  it('customer is forbidden at the service level on every surface', async () => {
    const { account } = await setup();
    await expect(account.getAccount(customer)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(account.updateAccount(customer, { fullName: 'نام تازه' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(account.listSessions(customer)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(account.changePassword(customer, { currentPassword: 'x', newPassword: 'new-password-123' }))
      .rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('updateAccount persists profile + notification prefs and audits keys only', async () => {
    const { fake, account } = await setup();
    const updated = await account.updateAccount(superAdmin, {
      fullName: '  مدیر   تازه ', email: 'New@Example.IR', notifySms: false,
    }, '10.0.0.9');
    expect(updated.fullName).toBe('مدیر تازه');
    expect(updated.email).toBe('new@example.ir');
    expect(updated.notifySms).toBe(false);
    expect(updated.notifyEmail).toBe(true); // untouched pref preserved
    const row = fake.rows('user').find((u) => u.id === 'admin-1');
    expect(row).toMatchObject({ fullName: 'مدیر تازه', email: 'new@example.ir', notifySms: false });
    const audit = fake.rows('auditLog').find((a) => a.action === 'admin-account.update');
    expect(audit?.actorId).toBe('admin-1');
    expect((audit?.meta as { keys: string[] }).keys.sort()).toEqual(['email', 'fullName', 'notifySms']);
    expect(JSON.stringify(audit?.meta)).not.toContain('new@example.ir');
  });

  it('updateAccount clears email with null/empty, conflicts on a taken email, validates input', async () => {
    const { account } = await setup();
    expect((await account.updateAccount(superAdmin, { email: null })).email).toBeNull();
    expect((await account.updateAccount(author, { email: 'boss@example.ir' })).email).toBe('boss@example.ir');
    await expect(account.updateAccount(superAdmin, { email: 'BOSS@example.ir' }))
      .rejects.toMatchObject({ code: 'EMAIL_DUPLICATE' });
    await expect(account.updateAccount(superAdmin, { email: 'not-an-email' }))
      .rejects.toThrow(/ایمیل معتبر نیست/);
    await expect(account.updateAccount(superAdmin, { fullName: 'ا' })).rejects.toThrow(/دست‌کم ۲/);
    await expect(account.updateAccount(superAdmin, {})).rejects.toThrow(/موردی برای به‌روزرسانی/);
  });

  it('changePassword rejects wrong current, short and identical new passwords', async () => {
    const { account } = await setup();
    await expect(account.changePassword(superAdmin, {
      currentPassword: 'wrong-password', newPassword: 'brand-new-password',
    })).rejects.toMatchObject({ code: 'INVALID_CURRENT_PASSWORD' });
    await expect(account.changePassword(superAdmin, {
      currentPassword: 'current-password-1', newPassword: 'short',
    })).rejects.toThrow(/دست‌کم ۱۰/);
    await expect(account.changePassword(superAdmin, {
      currentPassword: 'current-password-1', newPassword: 'current-password-1',
    })).rejects.toThrow(/یکسان باشد/);
  });

  it('changePassword stores the new hash and revokes every session family', async () => {
    const { fake, account } = await setup();
    seedSessions(fake);
    const before = fake.rows('user').find((u) => u.id === 'admin-1')?.passwordHash;
    const result = await account.changePassword(superAdmin, {
      currentPassword: 'current-password-1', newPassword: 'brand-new-password',
    });
    expect(result).toEqual({ ok: true, sessionsRevoked: 2 }); // fam-current + fam-other
    const after = fake.rows('user').find((u) => u.id === 'admin-1')?.passwordHash as string;
    expect(after).not.toBe(before);
    // The new password is now the current one (and the old one is dead).
    await expect(account.changePassword(superAdmin, {
      currentPassword: 'current-password-1', newPassword: 'another-password-1',
    })).rejects.toMatchObject({ code: 'INVALID_CURRENT_PASSWORD' });
    expect(fake.rows('refreshToken').filter((t) => t.userId === 'admin-1' && !t.revokedAt)).toHaveLength(1); // only expired fam-expired token stays unrevoked
    expect(fake.rows('refreshToken').find((t) => t.id === 't6')?.revokedAt).toBeNull(); // other admin untouched
    expect(fake.rows('auditLog').some((a) => a.action === 'admin-account.password.change')).toBe(true);
  });

  it('listSessions groups by family, marks current first, hides revoked/expired/foreign', async () => {
    const { fake, account } = await setup();
    seedSessions(fake);
    const sessions = await account.listSessions(superAdmin);
    expect(sessions.map((s) => s.familyId)).toEqual(['fam-current', 'fam-other']);
    expect(sessions[0]).toMatchObject({
      current: true, ip: '10.0.0.9',
      createdAt: new Date(now - 2 * DAY), lastUsedAt: new Date(now - HOUR),
    });
    expect(sessions[1]).toMatchObject({ current: false, ip: '10.0.0.2', userAgent: 'Phone/2.0' });
  });

  it('revokeSession revokes only own families; foreign/missing family is 404', async () => {
    const { fake, account } = await setup();
    seedSessions(fake);
    await expect(account.revokeSession(superAdmin, 'fam-foreign')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(account.revokeSession(superAdmin, 'fam-nope')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(fake.rows('refreshToken').find((t) => t.id === 't6')?.revokedAt).toBeNull();
    expect(await account.revokeSession(superAdmin, 'fam-other')).toEqual({ ok: true, current: false });
    expect(fake.rows('refreshToken').find((t) => t.id === 't3')?.revokedAt).not.toBeNull();
    expect(await account.revokeSession(superAdmin, 'fam-current')).toEqual({ ok: true, current: true });
    expect((await account.listSessions(superAdmin))).toHaveLength(0);
  });

  it('revokeOtherSessions keeps the current family; without a fam claim it revokes all and flags it', async () => {
    const { fake, account } = await setup();
    seedSessions(fake);
    expect(await account.revokeOtherSessions(superAdmin))
      .toEqual({ ok: true, sessionsRevoked: 1, currentKnown: true });
    expect((await account.listSessions(superAdmin)).map((s) => s.familyId)).toEqual(['fam-current']);

    const noClaim: AuthUser = { ...superAdmin, sessionFamilyId: null };
    expect(await account.revokeOtherSessions(noClaim))
      .toEqual({ ok: true, sessionsRevoked: 1, currentKnown: false });
    expect(await account.listSessions(superAdmin)).toHaveLength(0);
  });

  it('revokeAllSessions revokes every live family of the admin only', async () => {
    const { fake, account } = await setup();
    seedSessions(fake);
    expect(await account.revokeAllSessions(superAdmin)).toEqual({ ok: true, sessionsRevoked: 2 });
    expect(await account.listSessions(superAdmin)).toHaveLength(0);
    expect(fake.rows('refreshToken').find((t) => t.id === 't6')?.revokedAt).toBeNull();
    expect(fake.rows('auditLog').some((a) => a.action === 'admin-account.sessions.revoke-all')).toBe(true);
  });

  it('loginHistory reports active/revoked/expired per family, newest first, capped at 20', async () => {
    const { fake, account } = await setup();
    seedSessions(fake);
    const history = await account.loginHistory(superAdmin);
    // Newest login first (fam-other started 3h ago, fam-current 2 days ago).
    expect(history.map((h) => [h.familyId, h.status, h.current])).toEqual([
      ['fam-other', 'active', false],
      ['fam-current', 'active', true],
      ['fam-revoked', 'revoked', false],
      ['fam-expired', 'expired', false],
    ]);
    expect(history[1]).toMatchObject({ startedAt: new Date(now - 2 * DAY), lastSeenAt: new Date(now - HOUR), ip: '10.0.0.9' });

    for (let i = 0; i < 25; i += 1) {
      seedToken(fake, { id: `bulk-${i}`, familyId: `fam-bulk-${i}`, createdAt: new Date(now - (i + 10) * DAY) });
    }
    expect(await account.loginHistory(superAdmin)).toHaveLength(20);
  });

  it('activity is scoped to the admin, newest first, without meta', async () => {
    const { fake, account } = await setup();
    fake.seed('auditLog', [
      { id: 'a1', actorId: 'admin-1', action: 'products.update', entity: 'Product', entityId: 'p1', meta: { price: 1 }, ip: '10.0.0.1', createdAt: new Date(now - 2 * HOUR) },
      { id: 'a2', actorId: 'admin-2', action: 'products.delete', entity: 'Product', entityId: 'p2', meta: null, ip: null, createdAt: new Date(now - HOUR) },
      { id: 'a3', actorId: 'admin-1', action: 'admin-account.update', entity: 'User', entityId: 'admin-1', meta: { keys: ['email'] }, ip: '10.0.0.9', createdAt: new Date(now - 30 * 60_000) },
    ]);
    const activity = await account.activity(superAdmin);
    expect(activity.map((a) => a.id)).toEqual(['a3', 'a1']);
    expect(activity[0]).toEqual({
      id: 'a3', action: 'admin-account.update', entity: 'User',
      entityId: 'admin-1', ip: '10.0.0.9', createdAt: new Date(now - 30 * 60_000),
    });
    expect(activity[0]).not.toHaveProperty('meta');
  });
});
