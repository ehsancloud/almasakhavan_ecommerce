import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import * as argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { registerBodyParsers } from '../src/common/http';
import { sha256 } from '../src/modules/core/adapters';
import { loadEnv } from '../src/config/env';
import { FakePrisma } from './fake-prisma';

/**
 * Unified session: one identity / one cookie pair for storefront + admin.
 * - Admin password+OTP login => same session works on /me + /auth/session.
 * - Admin mobile at customer OTP => NOT blocked (unified session), but
 *   recognized as ADMIN in the dashboard log line ([purpose=ADMIN_LOGIN])
 *   regardless of entry page; customer mobile => [purpose=CUSTOMER].
 * - Plain customer => /admin/me 403, panelHref null.
 * - POS_MANAGER => panelHref /in-store.
 * - Logout (either alias) revokes the refresh family: refresh then fails.
 */
describe('unified session sync (e2e, mocked Prisma)', () => {
  let app: NestFastifyApplication;
  let fake: FakePrisma;
  const CODE = '123456';

  const seedOtp = (mobile: string, purpose: string) =>
    fake.seed('otpCode', [{
      mobile, purpose,
      codeHash: sha256(`${mobile}:${CODE}:${loadEnv().OTP_PEPPER}`),
      expiresAt: new Date(Date.now() + 120_000), attempts: 0, consumedAt: null,
    }]);

  const cookiesOf = (res: request.Response): string =>
    ((res.headers['set-cookie'] as unknown as string[]) ?? [])
      .map((c) => c.split(';')[0]).join('; ');

  beforeAll(async () => {
    fake = new FakePrisma();
    fake.seed('role', [
      { id: 'role-super', key: 'SUPER_ADMIN', nameFa: 'مدیر کل' },
      { id: 'role-pos', key: 'POS_MANAGER', nameFa: 'مدیر حضوری' },
      { id: 'role-customer', key: 'CUSTOMER', nameFa: 'مشتری' },
    ]);
    fake.seed('permission', [{ id: 'perm-pos-dash', key: 'pos.dashboard.read' }]);
    fake.seed('rolePermission', [{ id: 'rp-1', roleId: 'role-pos', permissionId: 'perm-pos-dash' }]);
    const passwordHash = await argon2.hash('admin-pass-123', { type: argon2.argon2id });
    fake.seed('user', [
      { id: 'admin-1', mobile: '09120000001', email: 'admin@almasakhavan.ir', fullName: 'مدیر کل', type: 'ADMIN', roleId: 'role-super', passwordHash },
      { id: 'pos-1', mobile: '09120000004', email: 'pos@almasakhavan.ir', fullName: 'مدیر حضوری', type: 'ADMIN', roleId: 'role-pos', passwordHash },
      { id: 'cust-1', mobile: '09120000020', email: null, fullName: 'مشتری نمونه', type: 'CUSTOMER', roleId: 'role-customer' },
    ]);

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService).useValue(fake).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.setGlobalPrefix('api/v1', { exclude: ['health', 'ready'] });
    registerBodyParsers(app);
    await app.register(helmet as never, { contentSecurityPolicy: false });
    await app.register(cors as never, { origin: ['http://localhost:3000'], credentials: true });
    await app.register(cookie as never);
    await app.register(multipart as never, { limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });
  afterAll(async () => { await app?.close(); });
  const server = () => app.getHttpAdapter().getInstance().server;

  it('admin password+OTP login session also works on storefront /me + /auth/session', async () => {
    seedOtp('09120000001', 'ADMIN_LOGIN');
    const res = await request(server()).post('/api/v1/auth/admin/otp/verify')
      .send({ identifier: 'admin@almasakhavan.ir', code: CODE }).expect(200);
    expect(res.body.data.user).toMatchObject({ id: 'admin-1', type: 'ADMIN', role: 'SUPER_ADMIN' });
    const cookie = cookiesOf(res);
    expect(cookie).toContain('access_token=');
    expect(cookie).toContain('refresh_token=');
    const me = await request(server()).get('/api/v1/me').set('cookie', cookie).expect(200);
    expect(me.body.data).toMatchObject({ id: 'admin-1', type: 'ADMIN', role: 'SUPER_ADMIN' });
    const session = await request(server()).get('/api/v1/auth/session').set('cookie', cookie).expect(200);
    expect(session.body.data).toMatchObject({ isAdmin: true, panelHref: '/admin' });
    expect(session.body.data.user).toMatchObject({ id: 'admin-1', type: 'ADMIN', role: 'SUPER_ADMIN' });
    const adminMe = await request(server()).get('/api/v1/admin/me').set('cookie', cookie).expect(200);
    expect(adminMe.body.data).toMatchObject({ id: 'admin-1', type: 'ADMIN', role: 'SUPER_ADMIN' });
  });

  it('admin mobile at customer login: OTP issued, dashboard line recognized as ADMIN', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    try {
      await request(server()).post('/api/v1/auth/customer/otp/request')
        .send({ mobile: '09120000001' }).expect(200);
      // Register purpose is recognized the same way.
      await request(server()).post('/api/v1/auth/register')
        .send({ mobile: '09120000001', fullName: 'مدیر کل', termsAccepted: true }).expect(200);
      const lines = log.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('[dev SMS]'));
      expect(lines.length).toBeGreaterThanOrEqual(2);
      for (const line of lines) {
        expect(line).toContain('to=09120000001');
        expect(line).toContain('[purpose=ADMIN_LOGIN]');
      }
      // Customer mobile stays CUSTOMER.
      log.mockClear();
      await request(server()).post('/api/v1/auth/customer/otp/request')
        .send({ mobile: '09120000020' }).expect(200);
      const custLines = log.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('[dev SMS]'));
      expect(custLines.length).toBeGreaterThanOrEqual(1);
      for (const line of custLines) expect(line).toContain('[purpose=CUSTOMER]');
    } finally {
      log.mockRestore();
    }
  });

  it('admin mobile customer-OTP verify: unified session issued (not blocked)', async () => {
    seedOtp('09120000001', 'CUSTOMER_LOGIN');
    const res = await request(server()).post('/api/v1/auth/customer/otp/verify')
      .send({ mobile: '09120000001', code: CODE }).expect(200);
    expect(res.body.data.user).toMatchObject({ id: 'admin-1', type: 'ADMIN' });
    expect(cookiesOf(res)).toContain('access_token=');
  });

  it('plain customer stays out of admin; POS_MANAGER panel is /in-store', async () => {
    seedOtp('09120000020', 'CUSTOMER_LOGIN');
    const cust = await request(server()).post('/api/v1/auth/customer/otp/verify')
      .send({ mobile: '09120000020', code: CODE }).expect(200);
    const custCookie = cookiesOf(cust);
    await request(server()).get('/api/v1/admin/me').set('cookie', custCookie).expect(403);
    const custSession = await request(server()).get('/api/v1/auth/session').set('cookie', custCookie).expect(200);
    expect(custSession.body.data).toMatchObject({ isAdmin: false, panelHref: null });

    // POS_MANAGER is an ADMIN-type identity: customer OTP is not blocked
    // (recognized as ADMIN in dashboard); panelHref stays /in-store.
    await request(server()).post('/api/v1/auth/customer/otp/request')
      .send({ mobile: '09120000004' }).expect(200);
    seedOtp('09120000004', 'ADMIN_LOGIN');
    const pos = await request(server()).post('/api/v1/auth/admin/otp/verify')
      .send({ identifier: 'pos@almasakhavan.ir', code: CODE }).expect(200);
    expect(pos.body.data.user).toMatchObject({ type: 'ADMIN', role: 'POS_MANAGER' });
    const posSession = await request(server()).get('/api/v1/auth/session')
      .set('cookie', cookiesOf(pos)).expect(200);
    expect(posSession.body.data).toMatchObject({ isAdmin: true, panelHref: '/in-store' });
  });

  it('logout revokes the whole refresh family (both sides out)', async () => {
    seedOtp('09120000001', 'ADMIN_LOGIN');
    const res = await request(server()).post('/api/v1/auth/admin/otp/verify')
      .send({ identifier: 'admin@almasakhavan.ir', code: CODE }).expect(200);
    const cookie = cookiesOf(res);
    // Rotate once: family now has a revoked + a live token.
    const refreshed = await request(server()).post('/api/v1/auth/refresh')
      .set('cookie', cookie).send({}).expect(200);
    const cookie2 = cookiesOf(refreshed);
    // Logout from the "admin side" alias kills the shared session.
    await request(server()).post('/api/v1/auth/admin/logout')
      .set('cookie', cookie2).send({}).expect(200);
    await request(server()).post('/api/v1/auth/refresh')
      .set('cookie', cookie2).send({}).expect(401);
    await request(server()).post('/api/v1/auth/customer/logout')
      .set('cookie', cookie2).send({}).expect(200);
    await request(server()).get('/api/v1/auth/session').expect(401);
  });

  it('concurrent tabs: just-rotated refresh token still works (grace), logout ends it', async () => {
    seedOtp('09120000020', 'CUSTOMER_LOGIN');
    const res = await request(server()).post('/api/v1/auth/customer/otp/verify')
      .send({ mobile: '09120000020', code: CODE }).expect(200);
    const cookieA = cookiesOf(res);
    // Tab A refreshes (rotates), tab B presents the same old cookie seconds
    // later — must NOT revoke the family / log everyone out.
    const tabA = await request(server()).post('/api/v1/auth/refresh')
      .set('cookie', cookieA).send({}).expect(200);
    const tabB = await request(server()).post('/api/v1/auth/refresh')
      .set('cookie', cookieA).send({}).expect(200);
    expect(tabB.body.data.accessToken).toBeTruthy();
    // Session still alive for the newest cookie.
    await request(server()).get('/api/v1/auth/session')
      .set('cookie', cookiesOf(tabB)).expect(200);
    // Deliberate logout kills the whole family: grace cannot resurrect it.
    await request(server()).post('/api/v1/auth/logout')
      .set('cookie', cookiesOf(tabA)).send({}).expect(200);
    await request(server()).post('/api/v1/auth/refresh')
      .set('cookie', cookieA).send({}).expect(401);
  });
});
