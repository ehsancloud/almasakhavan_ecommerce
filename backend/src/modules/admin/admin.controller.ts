// Admin site panel controller. Generic CRUD resources are explicit routes delegating
// to CrudService with per-resource config (search/sort/status/soft-delete/audit).
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Res, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AdminService } from './admin.service';
import { CrudService, CrudConfig } from '../core/crud';
import { PrismaService } from '../../prisma/prisma.service';
import { CoreService } from '../core/core.service';
import { CommerceService } from '../commerce/commerce.service';
import { SmsService, encryptSecret } from '../core/adapters';
import { AuthService } from '../auth/auth.service';
import { AdminOnly, CurrentUser, RequirePermissions, type AuthUser } from '../../common/auth';
import { zodBody, RawResponse } from '../../common/http';
import { parseListQuery, pageMeta } from '../../common/pagination';
import { err } from '../../common/errors';
import { normalizeMobile, normalizeText, slugify, uniqueSlug } from '../../common/normalize';
import { presentProduct, productInclude } from '../catalog/catalog.service';
import { validateSmsTemplate } from '../../common/domain';
import { HARDCODED_CATEGORIES, dbSlugsForCategory } from '../../common/categories';

const bodySchema = z.record(z.unknown());
type Body = Record<string, unknown>;
interface ReplyLike { header: (k: string, v: string) => ReplyLike; send: (b: unknown) => void }
function sendXlsx(res: ReplyLike, buf: Buffer, filename: string): void {
  res.header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.header('content-disposition', `attachment; filename="${filename}"`);
  res.send(buf);
}

@ApiTags('admin')
@ApiBearerAuth()
@AdminOnly()
@Controller('admin')
export class AdminController {
  constructor(
    @Inject(AdminService) private readonly admin: AdminService,
    @Inject(CrudService) private readonly crud: CrudService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CoreService) private readonly core: CoreService,
    @Inject(CommerceService) private readonly commerce: CommerceService,
    @Inject(SmsService) private readonly sms: SmsService,
  ) {}

  private cfg(name: string): CrudConfig {
    const configs: Record<string, CrudConfig> = {
      categories: { model: 'category', entity: 'Category', searchFields: ['name', 'slug'], sortFields: ['sortOrder', 'createdAt', 'name'], statusField: 'status', writable: ['name', 'slug', 'status', 'sortOrder', 'imageUrl'],
        transformCreate: async (d) => ({ ...d, slug: await uniqueSlug(String(d.slug ?? d.name ?? ''), async (s) => Boolean(await this.prisma.category.findUnique({ where: { slug: s } }))) }) },
      coupons: { model: 'coupon', entity: 'Coupon', searchFields: ['title', 'code'], sortFields: ['createdAt', 'endsAt'], statusField: 'status',
        writable: ['title', 'code', 'type', 'value', 'maxUses', 'minOrderAmount', 'maxDiscount', 'startsAt', 'endsAt', 'oncePerCustomer', 'status'],
        moneyFields: ['value', 'minOrderAmount', 'maxDiscount'], dateFields: ['startsAt', 'endsAt'],
        transformCreate: (d) => ({ ...d, code: String(d.code ?? '').trim().toUpperCase(), type: d.type === 'PERCENTAGE' ? 'PERCENT' : d.type }) },
      blogPosts: { model: 'blogPost', entity: 'BlogPost', searchFields: ['title', 'slug'], sortFields: ['createdAt', 'publishedAt', 'viewCount'], statusField: 'status',
        writable: ['title', 'slug', 'bodyHtml', 'excerpt', 'featuredImage', 'authorName', 'categoryId', 'readingMinutes', 'status', 'publishedAt'],
        dateFields: ['publishedAt'],
        transformCreate: async (d) => { const s = this.admin.sanitizePost(d, { generateSlug: true }); s.slug = await uniqueSlug(String(s.slug ?? s.title ?? ''), async (x) => Boolean(await this.prisma.blogPost.findUnique({ where: { slug: x } }))); return s; },
        transformUpdate: (d) => this.admin.sanitizePost(d) },
      banners: { model: 'banner', entity: 'Banner', searchFields: ['title', 'placement'], sortFields: ['sortOrder', 'createdAt'], statusField: 'status',
        writable: ['title', 'imageUrl', 'alt', 'buttonText', 'buttonLink', 'placement', 'sortOrder', 'status', 'startsAt', 'endsAt'], dateFields: ['startsAt', 'endsAt'] },
      pageBlocks: { model: 'pageContentBlock', entity: 'PageContentBlock', searchFields: ['page', 'sectionKey', 'title'], sortFields: ['sortOrder', 'createdAt'],
        writable: ['page', 'sectionKey', 'title', 'subtitle', 'body', 'buttonText', 'buttonLink', 'sortOrder', 'active'] },
      homeSections: { model: 'homeSection', entity: 'HomeSection', searchFields: ['key', 'title'], sortFields: ['sortOrder', 'createdAt'], softDelete: false,
        writable: ['key', 'title', 'enabled', 'sortOrder', 'config'] },
      faqs: { model: 'faq', entity: 'Faq', searchFields: ['question'], sortFields: ['sortOrder', 'createdAt'],
        writable: ['question', 'answer', 'category', 'sortOrder', 'active'] },
      shippingMethods: { model: 'shippingMethod', entity: 'ShippingMethod', searchFields: ['name'], sortFields: ['sortOrder', 'createdAt'],
        writable: ['name', 'baseCost', 'freeShippingThreshold', 'deliveryTimeText', 'pricingRule', 'sortOrder', 'active', 'isPickup'],
        moneyFields: ['baseCost', 'freeShippingThreshold'],
        transformCreate: (d) => ({ ...d, name: d.name ?? d.title, baseCost: d.baseCost ?? d.price ?? 0, deliveryTimeText: d.deliveryTimeText ?? d.eta ?? d.description }) },
      contactMessages: { model: 'contactMessage', entity: 'ContactMessage', searchFields: ['name', 'phone', 'subject'], sortFields: ['createdAt'], statusField: 'status', softDelete: false,
        writable: ['status'] },
      newsletter: { model: 'newsletterSubscriber', entity: 'NewsletterSubscriber', searchFields: ['email', 'mobile'], sortFields: ['createdAt'], statusField: 'status', softDelete: false,
        writable: ['email', 'mobile', 'status'] },
      socialLinks: { model: 'socialLink', entity: 'SocialLink', searchFields: ['platform'], sortFields: ['sortOrder', 'createdAt'], softDelete: false,
        writable: ['platform', 'url', 'active', 'sortOrder'] },
    };
    const found = configs[name];
    if (!found) throw new Error(`unknown crud config ${name}`);
    return found;
  }

  // ----- Dashboard / reports -----
  @RequirePermissions('dashboard.read') @Get('dashboard/summary')
  dashboardSummary() { return this.admin.dashboardSummary(); }
  @RequirePermissions('dashboard.read') @Get('dashboard/sales-chart')
  salesChart(@Query('range') range?: string) { return this.admin.salesChart(range ?? '30d'); }
  @RequirePermissions('dashboard.read') @Get('dashboard/recent-orders')
  recentOrders(@Query('limit') limit?: string) { return this.admin.recentOrders(limit ? Number(limit) : 10); }
  @RequirePermissions('dashboard.read') @Get('dashboard/recent-activities')
  recentActivities(@Query('limit') limit?: string) { return this.admin.recentActivities(limit ? Number(limit) : 20); }
  @RequirePermissions('dashboard.read') @Get('dashboard/top-products')
  topProducts(@Query('limit') limit?: string) { return this.admin.topProducts(limit ? Number(limit) : 10); }
  @RequirePermissions('reports.read') @Get('reports')
  reports(@Query() query: Record<string, unknown>) { return this.admin.reports(query); }
  @RequirePermissions('reports.read') @Get('reports/summary')
  reportsSummary(@Query() query: Record<string, unknown>) { return this.admin.reports(query); }
  @RequirePermissions('reports.read') @Get('reports/sales')
  reportsSales(@Query() query: Record<string, unknown>) { return this.admin.reports(query); }
  @RawResponse() @RequirePermissions('reports.read') @Get('reports/export')
  async reportsExport(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.admin.reportsXlsx(query), 'sales-report.xlsx');
  }

  // ----- Products -----
  @RequirePermissions('products.read') @Get('products')
  async listProducts(@Query() query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = {
      deletedAt: null,
      ...(q.status ? { status: q.status as never } : {}),
      ...(q.q ? { OR: [{ name: { contains: q.q, mode: 'insensitive' as const } }, { slug: { contains: q.q, mode: 'insensitive' as const } }] } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.product.findMany({ where, include: productInclude, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.product.count({ where }),
    ]);
    return { items: items.map(presentProduct), meta: pageMeta(q.page, q.limit, total) };
  }
  @RequirePermissions('products.read') @Get('products/:id')
  async getProduct(@Param('id') id: string) {
    const product = await this.prisma.product.findFirst({ where: { OR: [{ id }, { slug: id }], deletedAt: null }, include: productInclude });
    if (!product) throw err.notFound('محصول');
    return presentProduct(product);
  }
  @RequirePermissions('products.write') @Post('products') @HttpCode(201)
  createProduct(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) {
    return this.admin.createProduct(body, user);
  }
  @RequirePermissions('products.write') @Patch('products/:id')
  updateProduct(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.admin.updateProduct(id, body, user);
  }
  @RequirePermissions('products.write') @Put('products/:id')
  updateProductPut(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.admin.updateProduct(id, body, user);
  }
  @RequirePermissions('products.write') @Delete('products/:id')
  async deleteProduct(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    // Soft-delete variants with the product, or they leak into inventory /
    // kardex / low-stock (their movements stay in the ledger untouched).
    // Release each variant SKU (`<sku>#deleted-<id>`): SKU is globally
    // unique including soft-deleted rows, so keeping it would block
    // recreating a product with the same SKU (P2002 -> HTTP 500).
    await this.prisma.$transaction(async (tx) => {
      const variants = await tx.productVariant.findMany({
        where: { productId: id, deletedAt: null },
        select: { id: true, sku: true },
      });
      await tx.product.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } });
      for (const variant of variants) {
        await tx.productVariant.update({
          where: { id: variant.id },
          data: {
            deletedAt: new Date(), active: false,
            sku: variant.sku.includes('#deleted-') ? variant.sku : `${variant.sku}#deleted-${variant.id}`,
          },
        });
      }
    });
    await this.core.audit(user.id, 'products.delete', 'Product', id);
    return { id, deleted: true };
  }
  @RequirePermissions('products.write') @Post('products/bulk-status') @HttpCode(200)
  async bulkStatus(@CurrentUser() user: AuthUser, @Body(zodBody(z.object({
    ids: z.array(z.string()).min(1), status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']),
  }))) body: { ids: string[]; status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED' }) {
    const result = await this.prisma.product.updateMany({ where: { id: { in: body.ids } }, data: { status: body.status } });
    await this.core.audit(user.id, 'products.bulk-status', 'Product', undefined, body);
    return { updated: result.count, status: body.status };
  }
  @RequirePermissions('products.write') @Post('products/:id/images') @HttpCode(201)
  addProductImage(@CurrentUser() user: AuthUser, @Param('id') id: string,
    @Body(zodBody(z.object({
      url: z.string().min(1).max(2048), thumbUrl: z.string().max(2048).nullish(),
      alt: z.string().max(200).nullish(), sortOrder: z.number().int().min(0).optional(),
    })))
    body: { url: string; thumbUrl?: string | null; alt?: string | null; sortOrder?: number }) {
    return this.admin.addProductImage(id, body, user);
  }
  // Reorder gallery: { imageIds } = all of the product's image ids in the
  // desired order; index becomes sortOrder, imageIds[0] is primary.
  @RequirePermissions('products.write') @Patch('products/:id/images/order')
  reorderProductImages(@CurrentUser() user: AuthUser, @Param('id') id: string,
    @Body(zodBody(z.object({ imageIds: z.array(z.string().min(1)).max(10) })))
    body: { imageIds: string[] }) {
    return this.admin.reorderProductImages(id, body.imageIds, user);
  }
  @RequirePermissions('products.write') @Delete('products/:id/images/:imageId')
  deleteProductImage(@CurrentUser() user: AuthUser, @Param('id') id: string, @Param('imageId') imageId: string) {
    return this.admin.deleteProductImage(id, imageId, user);
  }
  @RequirePermissions('products.write') @Post('products/:id/variants') @HttpCode(201)
  async addVariant(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    const product = await this.admin.updateProduct(id, { variants: [body] }, user);
    return product;
  }

  // ----- Orders -----
  @RequirePermissions('orders.read') @Get('orders')
  listOrders(@Query() query: Record<string, unknown>) { return this.admin.listOrders(query); }
  @RawResponse() @RequirePermissions('orders.read') @Get('orders/export')
  async ordersExport(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.admin.ordersXlsx(query), 'orders.xlsx');
  }
  @RequirePermissions('orders.read') @Get('orders/:id')
  orderDetail(@Param('id') id: string) { return this.admin.orderDetail(id); }
  @RequirePermissions('orders.update') @Patch('orders/:id/status')
  orderStatus(@CurrentUser() user: AuthUser, @Param('id') id: string,
    @Body(zodBody(z.object({ status: z.string().min(1), note: z.string().optional() }))) body: { status: string; note?: string }) {
    return this.admin.updateOrderStatus(id, body.status, body.note, user);
  }
  @RequirePermissions('orders.update') @Patch('orders/:id')
  editOrder(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    if (typeof body.status === 'string' && Object.keys(body).length <= 2) {
      return this.admin.updateOrderStatus(id, body.status, typeof body.note === 'string' ? body.note : undefined, user);
    }
    return this.admin.editOrder(id, body, user);
  }
  @RequirePermissions('orders.update') @Put('orders/:id')
  editOrderPut(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.editOrder(user, id, body);
  }
  @RawResponse() @RequirePermissions('orders.read') @Get('orders/:id/print')
  async orderPrint(@Param('id') id: string, @Res() res: ReplyLike) {
    res.header('content-type', 'text/html; charset=utf-8');
    res.send(await this.admin.orderPrintHtml(id));
  }

  // ----- Customers -----
  @RequirePermissions('customers.read') @Get('customers')
  customers(@Query() query: Record<string, unknown>) { return this.listCustomers(query); }
  async listCustomers(query: Record<string, unknown>) {
    const q = parseListQuery(query);
    // Soft-deleted customers stay manageable: includeDeleted=1 (or
    // status=DELETED) lists them too, instead of vanishing entirely.
    const includeDeleted = query.includeDeleted === '1' || query.includeDeleted === 'true' || q.status === 'DELETED';
    const where = {
      type: 'CUSTOMER' as const, ...(includeDeleted ? {} : { deletedAt: null }),
      ...(q.status ? { status: q.status as never } : {}),
      ...(q.q ? { OR: [{ fullName: { contains: q.q, mode: 'insensitive' as const } }, { mobile: { contains: q.q } }, { email: { contains: q.q, mode: 'insensitive' as const } }] } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where, include: { party: true, _count: { select: { orders: { where: { deletedAt: null } } } } },
        orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    const withBalance = await Promise.all(items.map(async (u) => {
      const paid = await this.prisma.order.aggregate({
        where: {
          userId: u.id, paymentStatus: 'PAID', deletedAt: null,
          status: { notIn: ['CANCELED', 'REFUNDED'] },
        },
        _sum: { total: true }, _count: true, _max: { createdAt: true },
      });
      return {
        id: u.id, fullName: u.fullName, full_name: u.fullName, mobile: u.mobile, email: u.email,
        status: u.status, deletedAt: u.deletedAt, orderCount: u._count.orders, partyId: u.party?.id ?? null,
        paidOrderCount: paid._count, totalSpent: Number(paid._sum.total ?? 0n),
        lastOrderAt: paid._max?.createdAt ?? null,
        balance: u.party ? Number(await this.core.partyBalance(u.party.id)) : 0,
        channels: u.party ? ['online', 'in_store'] : ['online'],
        createdAt: u.createdAt, lastLoginAt: u.lastLoginAt,
      };
    }));
    return { items: withBalance, meta: pageMeta(q.page, q.limit, total) };
  }
  @RequirePermissions('customers.read') @Get('customers/:id')
  async customerDetail(@Param('id') id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, type: 'CUSTOMER' },
      include: {
        addresses: { where: { deletedAt: null } }, party: true,
        orders: { include: { items: true }, orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });
    if (!user) throw err.notFound('مشتری');
    return {
      id: user.id, fullName: user.fullName, mobile: user.mobile, email: user.email,
      nationalId: user.nationalId, status: user.status, deletedAt: user.deletedAt, createdAt: user.createdAt, lastLoginAt: user.lastLoginAt,
      addresses: user.addresses, defaultAddress: user.addresses.find((a) => a.isDefault) ?? user.addresses[0] ?? null,
      partyId: user.party?.id ?? null,
      balance: user.party ? Number(await this.core.partyBalance(user.party.id)) : 0,
      recentOrders: user.orders,
    };
  }
  @RequirePermissions('customers.write') @Patch('customers/:id')
  async updateCustomer(@CurrentUser() actor: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    const data: Record<string, unknown> = {};
    if (body.fullName) data.fullName = normalizeText(String(body.fullName));
    if (body.email !== undefined) data.email = body.email ? String(body.email).toLowerCase() : null;
    if (body.status) data.status = body.status;
    if (body.nationalId !== undefined) data.nationalId = body.nationalId;
    const updated = await this.prisma.user.update({ where: { id }, data });
    await this.core.audit(actor.id, 'customers.update', 'User', id, { keys: Object.keys(data) });
    return { id: updated.id, fullName: updated.fullName, mobile: updated.mobile, email: updated.email, status: updated.status };
  }

  @RequirePermissions('customers.write') @Delete('customers/:id')
  async deleteCustomer(@CurrentUser() actor: AuthUser, @Param('id') id: string, @Query() query: Record<string, unknown>) {
    const user = await this.prisma.user.findFirst({ where: { id, type: 'CUSTOMER' } });
    if (!user) throw err.notFound('مشتری');
    if (query.permanent === '1' || query.permanent === 'true') {
      // Hard delete only from the deleted state, so it is always a
      // deliberate second step; FK references (orders etc.) refuse it.
      if (!user.deletedAt && user.status !== 'DELETED') {
        throw err.conflict('CUSTOMER_NOT_DELETED', 'برای حذف دائمی، ابتدا مشتری را حذف (نرم) کنید');
      }
      try {
        await this.prisma.user.delete({ where: { id } });
      } catch {
        throw err.conflict('CUSTOMER_HAS_DEPENDENCIES', 'حذف دائمی ممکن نیست؛ این مشتری رکوردهای وابسته (سفارش، کیف پول و…) دارد');
      }
      await this.core.audit(actor.id, 'customers.delete.permanent', 'User', id, {});
      return { id, deleted: true, permanent: true };
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      return tx.user.update({ where: { id }, data: { status: 'DELETED', deletedAt: new Date() } });
    });
    await this.core.audit(actor.id, 'customers.delete', 'User', id, {});
    return { id: updated.id, status: updated.status, deletedAt: updated.deletedAt };
  }
  @RequirePermissions('customers.write') @Post('customers/:id/restore') @HttpCode(200)
  async restoreCustomer(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    const user = await this.prisma.user.findFirst({ where: { id, type: 'CUSTOMER' } });
    if (!user) throw err.notFound('مشتری');
    const updated = await this.prisma.user.update({ where: { id }, data: { status: 'ACTIVE', deletedAt: null } });
    await this.core.audit(actor.id, 'customers.restore', 'User', id, {});
    return { id: updated.id, status: updated.status, deletedAt: updated.deletedAt };
  }

  // ----- Tickets / reviews -----
  @RequirePermissions('tickets.read') @Get('tickets')
  async tickets(@Query() query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = {
      deletedAt: null,
      ...(q.status ? { status: q.status as never } : {}),
      ...(q.q ? { OR: [{ subject: { contains: q.q, mode: 'insensitive' as const } }, { number: { contains: q.q } }] } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.ticket.findMany({
        where, include: { customer: { select: { id: true, fullName: true, mobile: true } }, messages: { orderBy: { createdAt: 'asc' } } },
        orderBy: { updatedAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.ticket.count({ where }),
    ]);
    return { items: items.map((t) => ({ ...t, code: t.number, customerName: t.customer.fullName, customerMobile: t.customer.mobile })), meta: pageMeta(q.page, q.limit, total) };
  }
  @RequirePermissions('tickets.read') @Get('tickets/:id')
  async ticketDetail(@Param('id') id: string) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { OR: [{ id }, { number: id }, { number: `#${id}` }], deletedAt: null },
      include: { customer: { select: { id: true, fullName: true, mobile: true } }, messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!ticket) throw err.notFound('تیکت');
    return { ...ticket, code: ticket.number };
  }
  @RequirePermissions('tickets.reply') @Post('tickets/:id/messages') @HttpCode(201)
  async ticketReply(@CurrentUser() actor: AuthUser, @Param('id') id: string,
    @Body(zodBody(z.object({ body: z.string().min(1), close: z.boolean().optional() }))) body: { body: string; close?: boolean }) {
    const ticket = await this.ticketDetail(id);
    const message = await this.prisma.ticketMessage.create({
      data: { ticketId: ticket.id, authorId: actor.id, authorType: 'ADMIN', body: normalizeText(body.body) },
    });
    await this.prisma.ticket.update({ where: { id: ticket.id }, data: { status: body.close ? 'COMPLETED' : 'ANSWERED' } });
    await this.core.audit(actor.id, 'tickets.reply', 'Ticket', ticket.id);
    return message;
  }
  @RequirePermissions('tickets.reply') @Patch('tickets/:id')
  async ticketUpdate(@CurrentUser() actor: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    const ticket = await this.ticketDetail(id);
    const updated = await this.prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: (body.status as never) ?? undefined,
        priority: (body.priority as never) ?? undefined,
      },
    });
    await this.core.audit(actor.id, 'tickets.update', 'Ticket', ticket.id, body);
    return { ...updated, code: updated.number };
  }
  @RequirePermissions('reviews.moderate') @Get('reviews')
  async reviews(@Query() query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = { deletedAt: null, ...(q.status ? { status: q.status as never } : {}) };
    const [items, total] = await Promise.all([
      this.prisma.review.findMany({
        where, include: { product: { select: { id: true, name: true } }, user: { select: { id: true, fullName: true, mobile: true } } },
        orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.review.count({ where }),
    ]);
    return { items: items.map((r) => ({ ...r, comment: r.body, productName: r.product.name, authorName: r.user.fullName, customerMobile: r.user.mobile })), meta: pageMeta(q.page, q.limit, total) };
  }
  @RequirePermissions('reviews.moderate') @Patch('reviews/:id')
  reviewModerate(@CurrentUser() actor: AuthUser, @Param('id') id: string,
    @Body(zodBody(z.object({ status: z.enum(['APPROVED', 'REJECTED', 'PENDING']) }))) body: { status: 'APPROVED' | 'REJECTED' | 'PENDING' }) {
    return this.commerce.moderateReview(id, body.status, actor.id);
  }

  // ----- Inventory -----
  @RequirePermissions('inventory.read') @Get('inventory')
  inventory(@Query() query: Record<string, unknown>) { return this.admin.inventory(query); }
  @RequirePermissions('inventory.read') @Get('inventory/levels')
  inventoryLevels(@Query() query: Record<string, unknown>) { return this.admin.inventory(query); }
  @RawResponse() @RequirePermissions('inventory.read') @Get('inventory/export')
  async inventoryExport(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.admin.inventoryXlsx(query), 'inventory.xlsx');
  }
  @RequirePermissions('inventory.read') @Get('inventory/variants/:id/movements')
  variantMovements(@Param('id') id: string, @Query() query: Record<string, unknown>) {
    return this.admin.variantMovements(id, query);
  }
  @RequirePermissions('inventory.read') @Get('inventory/movements')
  allMovements(@Query() query: Record<string, unknown>) {
    // Service-layer kardex: excludes test-data movements (deleted
    // variant/product, DEEPTEST markers, test order/invoice refs);
    // ledger rows themselves are never deleted.
    return this.admin.allMovements(query);
  }
  @RequirePermissions('inventory.write') @Post('inventory/adjustments') @HttpCode(201)
  inventoryAdjustment(@CurrentUser() actor: AuthUser,
    @Body(zodBody(z.object({ variantId: z.string().min(1), delta: z.number().int(), reason: z.string().min(2), note: z.string().optional() })))
    body: { variantId: string; delta: number; reason: string; note?: string }) {
    return this.admin.inventoryAdjustment(body, actor);
  }
  @RequirePermissions('inventory.write') @Post('inventory/adjust') @HttpCode(200)
  async inventoryAdjustAlias(@CurrentUser() actor: AuthUser,
    @Body(zodBody(z.object({ variantId: z.string().min(1), delta: z.number().int(), reason: z.string().min(2) })))
    body: { variantId: string; delta: number; reason: string }) {
    await this.admin.inventoryAdjustment(body, actor);
    return { ok: true };
  }

  // ----- Settings -----
  @RequirePermissions('settings.write') @Get('settings')
  async settings() {
    const rows = await this.prisma.siteSetting.findMany({ orderBy: [{ group: 'asc' }, { key: 'asc' }] });
    const grouped: Record<string, Record<string, unknown>> = {};
    for (const row of rows) (grouped[row.group] ??= {})[row.key] = row.value;
    return grouped;
  }
  @RequirePermissions('settings.write') @Get('settings/:group')
  async settingsGroup(@Param('group') group: string) {
    const rows = await this.prisma.siteSetting.findMany({ where: { group } });
    const out: Record<string, unknown> = {};
    for (const row of rows) out[row.key] = row.value;
    if (group === 'payment-shipping' || group === 'payment') {
      const payment = await this.prisma.paymentSetting.findUnique({ where: { gateway: 'ZARINPAL' } });
      out.payment = payment
        ? { gateway: payment.gateway, onlinePaymentEnabled: payment.onlinePaymentEnabled, sandbox: payment.sandbox, merchantIdSet: Boolean(payment.merchantIdEncrypted) }
        : null;
      if (payment) {
        out.sandbox = payment.sandbox;
        out.onlinePaymentEnabled = payment.onlinePaymentEnabled;
      }
      out.shippingMethods = await this.prisma.shippingMethod.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: 'asc' } });
    }
    if (group === 'social') out.socialLinks = await this.prisma.socialLink.findMany({ orderBy: { sortOrder: 'asc' } });
    return out;
  }
  @RequirePermissions('settings.write') @Put('settings/:group')
  settingsPut(@CurrentUser() actor: AuthUser, @Param('group') group: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.saveSettings(group, body, actor);
  }
  @RequirePermissions('settings.write') @Patch('settings/:group')
  settingsPatch(@CurrentUser() actor: AuthUser, @Param('group') group: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.saveSettings(group, body, actor);
  }
  private async saveSettings(group: string, body: Body, actor: AuthUser) {
    const { merchantId, ...rest } = body as { merchantId?: string } & Body;
    await this.prisma.$transaction(async (tx) => {
      for (const [key, value] of Object.entries(rest)) {
        if (value === undefined || typeof value === 'object' && value !== null && !Array.isArray(value) && group !== 'display') {
          // nested objects are stored as-is under their key as well
        }
        await tx.siteSetting.upsert({
          where: { key }, create: { key, value: value as never, group },
          update: { value: value as never, group },
        });
      }
      // Ignore the all-zero placeholder merchant id the admin form ships with.
      const realMerchantId = merchantId && !/^[0-]+$/.test(merchantId.trim()) ? merchantId.trim() : undefined;
      if (realMerchantId || typeof body.sandbox === 'boolean' || typeof body.onlinePaymentEnabled === 'boolean') {
        const existing = await tx.paymentSetting.findUnique({ where: { gateway: 'ZARINPAL' } });
        // Absent fields preserve the stored value — never silently reset to sandbox.
        const sandbox = typeof body.sandbox === 'boolean' ? body.sandbox : existing?.sandbox ?? true;
        const onlinePaymentEnabled = typeof body.onlinePaymentEnabled === 'boolean'
          ? body.onlinePaymentEnabled : existing?.onlinePaymentEnabled ?? true;
        await tx.paymentSetting.upsert({
          where: { gateway: 'ZARINPAL' },
          create: {
            gateway: 'ZARINPAL',
            merchantIdEncrypted: realMerchantId ? encryptSecret(realMerchantId) : null,
            sandbox, onlinePaymentEnabled,
          },
          update: {
            ...(realMerchantId ? { merchantIdEncrypted: encryptSecret(realMerchantId) } : {}),
            sandbox, onlinePaymentEnabled,
          },
        });
      }
      await this.core.audit(actor.id, 'settings.update', 'SiteSetting', group, { keys: Object.keys(body) }, undefined, tx);
    });
    return this.settingsGroup(group);
  }

  // ----- SMS provider settings (Faraz/console/http; key encrypted, never returned) -----
  @RequirePermissions('settings.write') @Get('sms/settings')
  smsSettings() { return this.sms.getSettingsPublic(); }
  @RequirePermissions('settings.write') @Put('sms/settings')
  async smsSettingsPut(@CurrentUser() actor: AuthUser,
    @Body(zodBody(z.object({
      provider: z.enum(['console', 'mock', 'http', 'faraz', 'farazsms']),
      apiKey: z.string().max(500).optional(),
      clearApiKey: z.boolean().optional(),
      lineNumber: z.string().max(30).optional(),
      otpPatternCode: z.string().max(100).optional(),
      baseUrl: z.string().url().max(300).optional().or(z.literal('')),
      numberFormat: z.enum(['english', 'persian']).optional(),
    })))
    body: { provider: string; apiKey?: string; clearApiKey?: boolean; lineNumber?: string; otpPatternCode?: string; baseUrl?: string; numberFormat?: string }) {
    let saved;
    try {
      saved = await this.sms.updateSettings(body);
    } catch (e) {
      throw err.validation((e as Error).message);
    }
    await this.core.audit(actor.id, 'sms-settings.update', 'SmsSetting', 'default', {
      provider: saved.provider, hasApiKey: saved.hasApiKey, lineNumber: saved.lineNumber,
    });
    return saved;
  }

  // ----- SMS templates -----
  @RequirePermissions('sms-templates.write') @Get('sms-templates')
  smsTemplates() { return this.prisma.smsTemplate.findMany({ orderBy: { key: 'asc' } }); }
  @RequirePermissions('sms-templates.write') @Get('sms/templates')
  smsTemplatesAlias() { return this.smsTemplates(); }
  @RequirePermissions('sms-templates.write') @Patch('sms-templates/:key')
  async smsTemplateUpdate(@CurrentUser() actor: AuthUser, @Param('key') key: string,
    @Body(zodBody(z.object({ body: z.string().min(3).optional(), title: z.string().optional(), enabled: z.boolean().optional() })))
    body: { body?: string; title?: string; enabled?: boolean }) {
    if (body.body) {
      const problem = validateSmsTemplate(key, body.body);
      if (problem) throw err.validation(problem);
    }
    const updated = await this.prisma.smsTemplate.upsert({
      where: { key },
      create: { key, title: body.title ?? key, body: body.body ?? '{code}', enabled: body.enabled ?? true },
      update: body,
    });
    await this.core.audit(actor.id, 'sms-templates.update', 'SmsTemplate', key);
    return updated;
  }
  @RequirePermissions('sms-templates.write') @Post('sms-templates/:key/test') @HttpCode(200)
  async smsTemplateTest(@Param('key') key: string,
    @Body(zodBody(z.object({ mobile: z.string().min(10).optional(), to: z.string().min(10).optional() })))
    body: { mobile?: string; to?: string }) {
    const mobile = normalizeMobile(body.mobile ?? body.to ?? '');
    if (!mobile) throw err.validation('شماره موبایل معتبر نیست');
    const ok = await this.sms.sendTemplate(mobile, key, { code: '123456', orderNumber: '#10001', dueDate: '1405/01/01', amount: '۱۰۰٬۰۰۰', name: 'مشتری' });
    return { ok };
  }
  @RequirePermissions('sms-templates.write') @Get('sms-logs')
  smsLogs(@Query() query: Record<string, unknown>) { return this.listSmsLogs(query); }
  @RequirePermissions('sms-templates.write') @Get('sms/logs')
  smsLogsAlias(@Query() query: Record<string, unknown>) { return this.listSmsLogs(query); }
  async listSmsLogs(query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = {
      ...(query.templateKey ? { templateKey: String(query.templateKey) } : {}),
      ...(query.status ? { status: String(query.status) } : {}),
      ...(q.q ? { mobile: { contains: q.q } } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.smsLog.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.smsLog.count({ where }),
    ]);
    return { items, meta: pageMeta(q.page, q.limit, total) };
  }
  @RequirePermissions('sms-templates.write') @Post('sms/test') @HttpCode(200)
  async smsTest(@Body(zodBody(z.object({ to: z.string().min(10), body: z.string().min(1) }))) body: { to: string; body: string }) {
    const mobile = normalizeMobile(body.to);
    if (!mobile) throw err.validation('شماره موبایل معتبر نیست');
    return { ok: await this.sms.sendRaw(mobile, body.body) };
  }

  // ----- Admins / roles / notifications -----
  @RequirePermissions('admins.write') @Get('admins')
  async admins() {
    const users = await this.prisma.user.findMany({
      where: { type: 'ADMIN', deletedAt: null }, include: { role: true }, orderBy: { createdAt: 'asc' },
    });
    return users.map((u) => ({
      id: u.id, fullName: u.fullName, displayName: u.fullName, mobile: u.mobile, email: u.email,
      role: u.role?.key ?? null, roleName: u.role?.nameFa ?? null, status: u.status, lastLoginAt: u.lastLoginAt,
    }));
  }
  @RequirePermissions('admins.write') @Post('admins') @HttpCode(201)
  async createAdmin(@CurrentUser() actor: AuthUser, @Body(zodBody(z.object({
    fullName: z.string().min(2), mobile: z.string().min(10), email: z.string().email().optional(),
    password: z.string().min(8), role: z.string().min(2),
  }))) body: { fullName: string; mobile: string; email?: string; password: string; role: string }) {
    const mobile = normalizeMobile(body.mobile);
    if (!mobile) throw err.validation('شماره موبایل معتبر نیست');
    const role = await this.prisma.role.findUnique({ where: { key: body.role } });
    if (!role) throw err.validation('نقش معتبر نیست');
    const user = await this.prisma.user.create({
      data: {
        fullName: normalizeText(body.fullName), mobile, email: body.email?.toLowerCase(),
        passwordHash: await AuthService.hashPassword(body.password), type: 'ADMIN', roleId: role.id,
      },
    });
    await this.core.audit(actor.id, 'admins.create', 'User', user.id, { role: body.role });
    return { id: user.id, fullName: user.fullName, mobile: user.mobile, email: user.email, role: body.role };
  }
  @RequirePermissions('admins.write') @Patch('admins/:id')
  async updateAdmin(@CurrentUser() actor: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    const data: Record<string, unknown> = {};
    if (body.fullName) data.fullName = normalizeText(String(body.fullName));
    if (body.email !== undefined) data.email = body.email ? String(body.email).toLowerCase() : null;
    if (body.status) data.status = body.status;
    if (body.password) data.passwordHash = await AuthService.hashPassword(String(body.password));
    if (body.role) {
      const role = await this.prisma.role.findUnique({ where: { key: String(body.role) } });
      if (!role) throw err.validation('نقش معتبر نیست');
      data.roleId = role.id;
    }
    const updated = await this.prisma.user.update({ where: { id }, data, include: { role: true } });
    await this.core.audit(actor.id, 'admins.update', 'User', id, { keys: Object.keys(body) });
    return { id: updated.id, fullName: updated.fullName, mobile: updated.mobile, email: updated.email, role: updated.role?.key ?? null, status: updated.status };
  }
  @RequirePermissions('admins.write') @Delete('admins/:id')
  async deleteAdmin(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    if (id === actor.id) throw err.validation('نمی‌توانید حساب خودتان را حذف کنید');
    await this.prisma.user.update({ where: { id }, data: { deletedAt: new Date(), status: 'DELETED' } });
    await this.core.audit(actor.id, 'admins.delete', 'User', id);
    return { id, deleted: true };
  }
  @RequirePermissions('admins.write') @Get('roles')
  async roles() {
    const roles = await this.prisma.role.findMany({
      include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } },
      orderBy: { key: 'asc' },
    });
    return roles.map((r) => ({
      id: r.id, key: r.key, nameFa: r.nameFa, description: r.description,
      permissions: r.permissions.map((p) => p.permission.key), userCount: r._count.users,
    }));
  }
  @Get('notifications')
  notifications(@Query() query: Record<string, unknown>) {
    const q = parseListQuery(query);
    return this.prisma.notification.findMany({ orderBy: { createdAt: 'desc' }, take: q.limit });
  }
  @Post('notifications/:id/read') @HttpCode(200)
  async notificationRead(@Param('id') id: string) {
    await this.prisma.notification.updateMany({ where: { id }, data: { readAt: new Date() } });
    return { ok: true };
  }
  @Post('notifications/read-all') @HttpCode(200)
  async notificationsReadAll() {
    await this.prisma.notification.updateMany({ where: { readAt: null }, data: { readAt: new Date() } });
    return { ok: true };
  }


  // Product categories are hardcoded (برنج، زعفران، چای، هل): list returns the
  // fixed set with mapped counts; create/update/delete are rejected.
  @RequirePermissions('categories.write') @Get('categories')
  async list_categories() {
    const counts = await Promise.all(HARDCODED_CATEGORIES.map((c) =>
      this.prisma.product.count({ where: { deletedAt: null, category: { slug: { in: dbSlugsForCategory(c.slug) }, deletedAt: null } } })));
    const items = HARDCODED_CATEGORIES.map((c, i) => ({
      id: c.slug, name: c.name, slug: c.slug, status: 'ACTIVE', sortOrder: i, productCount: counts[i],
    }));
    return { items, meta: pageMeta(1, items.length, items.length) };
  }
  @RequirePermissions('categories.write') @Post('categories') @HttpCode(201)
  create_categories() { throw err.validation('دسته‌بندی‌ها ثابت هستند: برنج، زعفران، چای، هل'); }
  @RequirePermissions('categories.write') @Patch('categories/:id')
  update_categories() { throw err.validation('دسته‌بندی‌ها ثابت هستند: برنج، زعفران، چای، هل'); }
  @RequirePermissions('categories.write') @Put('categories/:id')
  put_categories() { throw err.validation('دسته‌بندی‌ها ثابت هستند: برنج، زعفران، چای، هل'); }
  @RequirePermissions('categories.write') @Delete('categories/:id')
  delete_categories() { throw err.validation('دسته‌بندی‌ها ثابت هستند: برنج، زعفران، چای، هل'); }

  @RequirePermissions('coupons.write') @Get('coupons')
  list_coupons(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('coupons'), parseListQuery(query)); }
  @RawResponse() @RequirePermissions('coupons.write') @Get('coupons/export')
  async export_coupons(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.crud.exportXlsx(this.cfg('coupons'), parseListQuery(query)), 'coupons.xlsx');
  }
  @RequirePermissions('coupons.write') @Get('coupons/:id')
  get_coupons(@Param('id') id: string) { return this.crud.get(this.cfg('coupons'), id); }
  @RequirePermissions('coupons.write') @Post('coupons') @HttpCode(201)
  create_coupons(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('coupons'), body, user); }
  @RequirePermissions('coupons.write') @Patch('coupons/:id')
  update_coupons(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('coupons'), id, body, user); }
  @RequirePermissions('coupons.write') @Put('coupons/:id')
  put_coupons(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('coupons'), id, body, user); }
  @RequirePermissions('coupons.write') @Delete('coupons/:id')
  delete_coupons(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('coupons'), id, user); }


  @RequirePermissions('blog.write') @Get('blog')
  list_blogPosts(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('blogPosts'), parseListQuery(query)); }
  @RawResponse() @RequirePermissions('blog.write') @Get('blog/export')
  async export_blogPosts(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.crud.exportXlsx(this.cfg('blogPosts'), parseListQuery(query)), 'blog.xlsx');
  }
  @RequirePermissions('blog.write') @Get('blog/:id')
  get_blogPosts(@Param('id') id: string) { return this.crud.get(this.cfg('blogPosts'), id); }
  @RequirePermissions('blog.write') @Post('blog') @HttpCode(201)
  create_blogPosts(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('blogPosts'), body, user); }
  @RequirePermissions('blog.write') @Patch('blog/:id')
  update_blogPosts(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('blogPosts'), id, body, user); }
  @RequirePermissions('blog.write') @Put('blog/:id')
  put_blogPosts(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('blogPosts'), id, body, user); }
  @RequirePermissions('blog.write') @Delete('blog/:id')
  delete_blogPosts(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('blogPosts'), id, user); }


  @RequirePermissions('banners.write') @Get('banners')
  list_banners(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('banners'), parseListQuery(query)); }
  @RawResponse() @RequirePermissions('banners.write') @Get('banners/export')
  async export_banners(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.crud.exportXlsx(this.cfg('banners'), parseListQuery(query)), 'banners.xlsx');
  }
  @RequirePermissions('banners.write') @Get('banners/:id')
  get_banners(@Param('id') id: string) { return this.crud.get(this.cfg('banners'), id); }
  @RequirePermissions('banners.write') @Post('banners') @HttpCode(201)
  create_banners(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('banners'), body, user); }
  @RequirePermissions('banners.write') @Patch('banners/:id')
  update_banners(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('banners'), id, body, user); }
  @RequirePermissions('banners.write') @Put('banners/:id')
  put_banners(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('banners'), id, body, user); }
  @RequirePermissions('banners.write') @Delete('banners/:id')
  delete_banners(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('banners'), id, user); }


  @RequirePermissions('content.write') @Get('page-blocks')
  list_pageBlocks(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('pageBlocks'), parseListQuery(query)); }
  @RawResponse() @RequirePermissions('content.write') @Get('page-blocks/export')
  async export_pageBlocks(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.crud.exportXlsx(this.cfg('pageBlocks'), parseListQuery(query)), 'page-blocks.xlsx');
  }
  @RequirePermissions('content.write') @Get('page-blocks/:id')
  get_pageBlocks(@Param('id') id: string) { return this.crud.get(this.cfg('pageBlocks'), id); }
  @RequirePermissions('content.write') @Post('page-blocks') @HttpCode(201)
  create_pageBlocks(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('pageBlocks'), body, user); }
  @RequirePermissions('content.write') @Patch('page-blocks/:id')
  update_pageBlocks(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('pageBlocks'), id, body, user); }
  @RequirePermissions('content.write') @Put('page-blocks/:id')
  put_pageBlocks(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('pageBlocks'), id, body, user); }
  @RequirePermissions('content.write') @Delete('page-blocks/:id')
  delete_pageBlocks(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('pageBlocks'), id, user); }


  @RequirePermissions('content.write') @Get('home-sections')
  list_homeSections(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('homeSections'), parseListQuery(query)); }
  @RawResponse() @RequirePermissions('content.write') @Get('home-sections/export')
  async export_homeSections(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.crud.exportXlsx(this.cfg('homeSections'), parseListQuery(query)), 'home-sections.xlsx');
  }
  @RequirePermissions('content.write') @Get('home-sections/:id')
  get_homeSections(@Param('id') id: string) { return this.crud.get(this.cfg('homeSections'), id); }
  @RequirePermissions('content.write') @Post('home-sections') @HttpCode(201)
  create_homeSections(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('homeSections'), body, user); }
  @RequirePermissions('content.write') @Patch('home-sections/:id')
  update_homeSections(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('homeSections'), id, body, user); }
  @RequirePermissions('content.write') @Put('home-sections/:id')
  put_homeSections(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('homeSections'), id, body, user); }
  @RequirePermissions('content.write') @Delete('home-sections/:id')
  delete_homeSections(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('homeSections'), id, user); }


  @RequirePermissions('content.write') @Get('faqs')
  list_faqs(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('faqs'), parseListQuery(query)); }
  @RawResponse() @RequirePermissions('content.write') @Get('faqs/export')
  async export_faqs(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.crud.exportXlsx(this.cfg('faqs'), parseListQuery(query)), 'faqs.xlsx');
  }
  @RequirePermissions('content.write') @Get('faqs/:id')
  get_faqs(@Param('id') id: string) { return this.crud.get(this.cfg('faqs'), id); }
  @RequirePermissions('content.write') @Post('faqs') @HttpCode(201)
  create_faqs(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('faqs'), body, user); }
  @RequirePermissions('content.write') @Patch('faqs/:id')
  update_faqs(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('faqs'), id, body, user); }
  @RequirePermissions('content.write') @Put('faqs/:id')
  put_faqs(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('faqs'), id, body, user); }
  @RequirePermissions('content.write') @Delete('faqs/:id')
  delete_faqs(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('faqs'), id, user); }


  @RequirePermissions('shipping.write') @Get('shipping-methods')
  list_shippingMethods(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('shippingMethods'), parseListQuery(query)); }
  @RawResponse() @RequirePermissions('shipping.write') @Get('shipping-methods/export')
  async export_shippingMethods(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.crud.exportXlsx(this.cfg('shippingMethods'), parseListQuery(query)), 'shipping-methods.xlsx');
  }
  @RequirePermissions('shipping.write') @Get('shipping-methods/:id')
  get_shippingMethods(@Param('id') id: string) { return this.crud.get(this.cfg('shippingMethods'), id); }
  @RequirePermissions('shipping.write') @Post('shipping-methods') @HttpCode(201)
  create_shippingMethods(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('shippingMethods'), body, user); }
  @RequirePermissions('shipping.write') @Patch('shipping-methods/:id')
  update_shippingMethods(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('shippingMethods'), id, body, user); }
  @RequirePermissions('shipping.write') @Put('shipping-methods/:id')
  put_shippingMethods(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('shippingMethods'), id, body, user); }
  @RequirePermissions('shipping.write') @Delete('shipping-methods/:id')
  delete_shippingMethods(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('shippingMethods'), id, user); }


  @RequirePermissions('tickets.read') @Get('contact-messages')
  list_contactMessages(@Query() query: Record<string, unknown>) {
    // Archived (purged test) messages hidden by default; ?status=ARCHIVED still lists them.
    return this.crud.list(this.cfg('contactMessages'), parseListQuery(query), { status: { not: 'ARCHIVED' } });
  }
  @RawResponse() @RequirePermissions('tickets.read') @Get('contact-messages/export')
  async export_contactMessages(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.crud.exportXlsx(this.cfg('contactMessages'), parseListQuery(query)), 'contact-messages.xlsx');
  }
  @RequirePermissions('tickets.read') @Get('contact-messages/:id')
  get_contactMessages(@Param('id') id: string) { return this.crud.get(this.cfg('contactMessages'), id); }
  @RequirePermissions('tickets.read') @Post('contact-messages') @HttpCode(201)
  create_contactMessages(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('contactMessages'), body, user); }
  @RequirePermissions('tickets.read') @Patch('contact-messages/:id')
  update_contactMessages(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('contactMessages'), id, body, user); }
  @RequirePermissions('tickets.read') @Put('contact-messages/:id')
  put_contactMessages(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('contactMessages'), id, body, user); }
  @RequirePermissions('tickets.read') @Delete('contact-messages/:id')
  delete_contactMessages(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('contactMessages'), id, user); }


  @RequirePermissions('content.write') @Get('newsletter-subscribers')
  list_newsletter(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('newsletter'), parseListQuery(query)); }
  @RawResponse() @RequirePermissions('content.write') @Get('newsletter-subscribers/export')
  async export_newsletter(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.crud.exportXlsx(this.cfg('newsletter'), parseListQuery(query)), 'newsletter-subscribers.xlsx');
  }
  @RequirePermissions('content.write') @Get('newsletter-subscribers/:id')
  get_newsletter(@Param('id') id: string) { return this.crud.get(this.cfg('newsletter'), id); }
  @RequirePermissions('content.write') @Post('newsletter-subscribers') @HttpCode(201)
  create_newsletter(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('newsletter'), body, user); }
  @RequirePermissions('content.write') @Patch('newsletter-subscribers/:id')
  update_newsletter(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('newsletter'), id, body, user); }
  @RequirePermissions('content.write') @Put('newsletter-subscribers/:id')
  put_newsletter(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('newsletter'), id, body, user); }
  @RequirePermissions('content.write') @Delete('newsletter-subscribers/:id')
  delete_newsletter(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('newsletter'), id, user); }


  @RequirePermissions('settings.write') @Get('social-links')
  list_socialLinks(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('socialLinks'), parseListQuery(query)); }
  @RawResponse() @RequirePermissions('settings.write') @Get('social-links/export')
  async export_socialLinks(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.crud.exportXlsx(this.cfg('socialLinks'), parseListQuery(query)), 'social-links.xlsx');
  }
  @RequirePermissions('settings.write') @Get('social-links/:id')
  get_socialLinks(@Param('id') id: string) { return this.crud.get(this.cfg('socialLinks'), id); }
  @RequirePermissions('settings.write') @Post('social-links') @HttpCode(201)
  create_socialLinks(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('socialLinks'), body, user); }
  @RequirePermissions('settings.write') @Patch('social-links/:id')
  update_socialLinks(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('socialLinks'), id, body, user); }
  @RequirePermissions('settings.write') @Put('social-links/:id')
  put_socialLinks(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('socialLinks'), id, body, user); }
  @RequirePermissions('settings.write') @Delete('social-links/:id')
  delete_socialLinks(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('socialLinks'), id, user); }


  @RequirePermissions('coupons.write') @Get('discounts')
  list_discounts(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('coupons'), parseListQuery(query)); }
  @RequirePermissions('coupons.write') @Post('discounts') @HttpCode(201)
  create_discounts(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('coupons'), body, user); }
  @RequirePermissions('coupons.write') @Patch('discounts/:id')
  update_discounts(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) { return this.crud.update(this.cfg('coupons'), id, body, user); }
  @RequirePermissions('coupons.write') @Delete('discounts/:id')
  delete_discounts(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('coupons'), id, user); }
  @RequirePermissions('blog.write') @Get('blog-categories')
  blogCategoriesAdmin(@Query() query: Record<string, unknown>) {
    const q = parseListQuery(query);
    return this.prisma.blogCategory.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: 'asc' }, skip: (q.page - 1) * q.limit, take: q.limit })
      .then(async (items) => ({ items, meta: pageMeta(q.page, q.limit, await this.prisma.blogCategory.count({ where: { deletedAt: null } })) }));
  }
  @RequirePermissions('blog.write') @Post('blog-categories') @HttpCode(201)
  async createBlogCategory(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) {
    const created = await this.prisma.blogCategory.create({
      data: { name: String(body.name ?? ''), slug: await uniqueSlug(String(body.slug ?? body.name ?? ''), async (s) => Boolean(await this.prisma.blogCategory.findUnique({ where: { slug: s } }))), sortOrder: Number(body.sortOrder ?? 0) },
    });
    await this.core.audit(user.id, 'blog-categories.create', 'BlogCategory', created.id);
    return created;
  }
  @RequirePermissions('blog.write') @Patch('blog-categories/:id')
  async updateBlogCategory(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    const updated = await this.prisma.blogCategory.update({
      where: { id },
      data: { name: body.name ? String(body.name) : undefined, slug: body.slug ? slugify(String(body.slug)) : undefined, sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined },
    });
    await this.core.audit(user.id, 'blog-categories.update', 'BlogCategory', id);
    return updated;
  }
  @RequirePermissions('blog.write') @Delete('blog-categories/:id')
  async deleteBlogCategory(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.prisma.blogCategory.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.core.audit(user.id, 'blog-categories.delete', 'BlogCategory', id);
    return { id, deleted: true };
  }
  @RequirePermissions('content.write') @Post('home-sections/reorder') @HttpCode(200)
  async reorderHomeSections(@CurrentUser() user: AuthUser, @Body(zodBody(z.object({
    items: z.array(z.object({ id: z.string(), sortOrder: z.number().int(), enabled: z.boolean().optional() })),
  }))) body: { items: Array<{ id: string; sortOrder: number; enabled?: boolean }> }) {
    await this.prisma.$transaction(body.items.map((it) => this.prisma.homeSection.update({
      where: { id: it.id }, data: { sortOrder: it.sortOrder, enabled: it.enabled },
    })));
    await this.core.audit(user.id, 'home-sections.reorder', 'HomeSection', undefined, body);
    return this.prisma.homeSection.findMany({ orderBy: { sortOrder: 'asc' } });
  }
  @RequirePermissions('tickets.reply') @Post('contact-messages/:id/convert') @HttpCode(201)
  async contactToTicket(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const msg = await this.prisma.contactMessage.findUnique({ where: { id } });
    if (!msg) throw err.notFound('پیام تماس');
    const mobile = normalizeMobile(msg.phone);
    if (!mobile) throw err.validation('شماره تماس برای ساخت تیکت معتبر نیست');
    const customer = await this.prisma.user.upsert({
      where: { mobile }, create: { mobile, fullName: msg.name, type: 'CUSTOMER' }, update: {},
    });
    const ticket = await this.prisma.$transaction(async (tx) => {
      const number = await this.core.ticketNumber(tx);
      const created = await tx.ticket.create({
        data: { number, customerId: customer.id, subject: msg.subject, section: 'OTHER',
          messages: { create: { authorId: customer.id, authorType: 'CUSTOMER', body: msg.message } } },
        include: { messages: true },
      });
      await tx.contactMessage.update({ where: { id }, data: { status: 'CONVERTED', ticketId: created.id } });
      return created;
    });
    await this.core.audit(user.id, 'contact-messages.convert', 'ContactMessage', id, { ticketId: ticket.id });
    return { ...ticket, code: ticket.number };
  }
}
