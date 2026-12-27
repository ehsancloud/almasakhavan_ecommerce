import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { registerBodyParsers } from '../src/common/http';
import { FakePrisma } from './fake-prisma';

/**
 * E2E-style HTTP tests against the real Nest/Fastify app with Prisma faked
 * in-memory (no Docker/Postgres on the build box). The same flows against real
 * Postgres/Redis/MinIO: `docker compose up -d && npm run prisma:deploy &&
 * npm run db:seed && npm run start:dev`, then hit the endpoints in
 * docs/ENDPOINTS.md — or add Testcontainers in CI (see README).
 */
describe('HTTP API (e2e, mocked Prisma)', () => {
  let app: NestFastifyApplication;
  let fake: FakePrisma;

  beforeAll(async () => {
    fake = new FakePrisma();
    fake.seed('role', [{ id: 'role-customer', key: 'CUSTOMER', nameFa: 'مشتری' }]);
    fake.seed('category', [{ id: 'cat-1', name: 'طارم', slug: 'tarom', status: 'ACTIVE', sortOrder: 0 }]);
    fake.seed('product', [{
      id: 'prod-1', name: 'برنج طارم هاشمی', slug: 'tarom-hashemi', description: 'توضیح',
      categoryId: 'cat-1', status: 'ACTIVE', qualityGrade: 'GRADE_1', badges: ['BEST_SELLER'],
      ratingAvg: 4.8, reviewCount: 12, saleUnit: 'bag', manageStock: true, salesCount: 50,
    }]);
    fake.seed('productVariant', [{
      id: 'var-1', productId: 'prod-1', weightKg: 5, sku: 'tarom-5kg', price: 1250000n,
      compareAtPrice: 1450000n, stock: 20, reservedStock: 0, lowStockThreshold: 5, active: true, isDefault: true,
    }]);
    fake.seed('shippingMethod', [{
      id: 'ship-1', name: 'پست پیشتاز', baseCost: 80000n, freeShippingThreshold: 2000000n, sortOrder: 0, active: true,
    }]);

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(fake)
      .compile();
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

  it('GET /health and /ready', async () => {
    await request(server()).get('/health').expect(200).expect((res) => {
      expect(res.body.data.status).toBe('ok');
    });
    await request(server()).get('/ready').expect(200);
  });

  it('GET /api/v1/products returns envelope with meta and Toman numbers', async () => {
    const res = await request(server()).get('/api/v1/products').expect(200);
    expect(res.body.success).toBe(true);
    expect(res.body.meta).toMatchObject({ page: 1, total: 1, per_page: 20 });
    expect(res.body.data[0]).toMatchObject({ slug: 'tarom-hashemi', price: 1250000, title: 'برنج طارم هاشمی' });
    expect(typeof res.body.data[0].price).toBe('number');
  });

  it('GET /api/v1/products/:slug and 404 envelope with stable code', async () => {
    await request(server()).get('/api/v1/products/tarom-hashemi').expect(200);
    const res = await request(server()).get('/api/v1/products/nope').expect(404);
    expect(res.body).toMatchObject({ success: false, code: 'NOT_FOUND' });
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.request_id).toBeTruthy();
  });

  it('GET /api/v1/shipping-methods and /home', async () => {
    const shipping = await request(server()).get('/api/v1/shipping-methods').expect(200);
    expect(shipping.body.data[0]).toMatchObject({ name: 'پست پیشتاز', price: 80000 });
    await request(server()).get('/api/v1/home').expect(200);
  });

  it('POST /api/v1/auth/otp/request validates mobile and sends code', async () => {
    await request(server()).post('/api/v1/auth/otp/request').send({ mobile: '123' }).expect(400);
    const res = await request(server()).post('/api/v1/auth/otp/request').send({ mobile: '۰۹۱۲۳۴۵۶۷۸۹' }).expect(200);
    expect(res.body.data).toMatchObject({ mobile: '09123456789', expiresIn: 120 });
    expect(fake.rows('otpCode')).toHaveLength(1);
    expect(fake.rows('otpCode')[0]?.codeHash).not.toContain('0912');
  });

  it('protected routes reject anonymous, validation errors carry field_errors', async () => {
    await request(server()).get('/api/v1/me').expect(401);
    await request(server()).get('/api/v1/admin/dashboard/summary').expect(401);
    const res = await request(server()).post('/api/v1/contact').send({ name: 'x' }).expect(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.field_errors).length).toBeGreaterThan(0);
  });

  it('guest cart flow over HTTP', async () => {
    const add = await request(server())
      .post('/api/v1/cart/items')
      .set('x-guest-token', 'guest-e2e')
      .send({ variantId: 'var-1', quantity: 1 })
      .expect(201);
    expect(add.body.data.total).toBe(1250000);
    const cart = await request(server()).get('/api/v1/cart').set('x-guest-token', 'guest-e2e').expect(200);
    expect(cart.body.data.items).toHaveLength(1);
  });

  it('#4 DELETE with Content-Type application/json and empty body is not a 400 INTERNAL_ERROR', async () => {
    // Unauthenticated DELETE: auth guard answers 401 — the point is the empty
    // JSON body must not explode in the body parser first.
    const res = await request(server())
      .delete('/api/v1/admin/banners/some-id')
      .set('content-type', 'application/json')
      .send('')
      .expect(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
    // Malformed JSON is a clean validation error, not INTERNAL_ERROR.
    const bad = await request(server())
      .post('/api/v1/contact')
      .set('content-type', 'application/json')
      .send('{not json')
      .expect(400);
    expect(bad.body.code).toBe('VALIDATION_ERROR');
  });

  it('wholesale inquiry (public, frontend field aliases)', async () => {
    const res = await request(server()).post('/api/v1/wholesale-requests').send({
      fullName: 'احمدی', companyName: 'فروشگاه احمدی', mobile: '09120000030',
      city: 'اراک', productInterest: 'طارم', approxQuantity: '۱ تن', description: 'خرید ماهانه',
    }).expect(201);
    expect(res.body.data.status).toBe('NEW');
    expect(fake.rows('wholesaleLead')).toHaveLength(1);
  });

  it('postal lookup endpoint is removed (404)', async () => {
    await request(server()).get('/api/v1/postal/3812345678').expect(404);
  });
});
