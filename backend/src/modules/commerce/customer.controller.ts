import {
  Body, Controller, Delete, Get, Headers, HttpCode, Param, Patch, Post, Query, Req, Res, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { CommerceService, presentOrder, buildPaymentCallbackRedirectUrl } from './commerce.service';
import { loadEnv } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { CoreService } from '../core/core.service';
import { StorageService } from '../core/storage';
import { CurrentUser, OptionalUser, Public, type AuthUser, type AuthedRequest } from '../../common/auth';
import { zodBody, RawResponse } from '../../common/http';
import { parseListQuery, pageMeta } from '../../common/pagination';
import { err } from '../../common/errors';
import { normalizeMobile, normalizeText, isValidNationalCode, isValidPostalCode } from '../../common/normalize';
import { orderTimeline } from '../../common/domain';

const addressSchema = z.object({
  title: z.string().optional(), province: z.string().min(2), city: z.string().min(2),
  fullAddress: z.string().min(5), postalCode: z.string().min(10),
  receiverName: z.string().min(2), receiverMobile: z.string().min(10), isDefault: z.boolean().optional(),
});
const checkoutSchema = z.object({
  shippingMethodId: z.string().min(1).optional(),
  shipping_method_id: z.string().min(1).optional(),
  address: addressSchema.optional(),
  addressId: z.string().optional(),
  note: z.string().optional(),
  expectedTotal: z.number().int().nonnegative().optional(),
  guestToken: z.string().optional(),
  paymentMethod: z.enum(['ONLINE', 'WALLET', 'online', 'wallet'])
    .transform((v) => v.toUpperCase() as 'ONLINE' | 'WALLET').optional(),
  items: z.array(z.object({
    variantId: z.string().optional(), variant_id: z.string().optional(),
    productId: z.string().optional(), product_id: z.string().optional(),
    quantity: z.number().int().positive(),
  })).optional(),
}).refine((v) => v.shippingMethodId || v.shipping_method_id, { message: 'روش ارسال الزامی است' });

interface RedirectReplyLike {
  status: (code: number) => RedirectReplyLike;
  header: (k: string, v: string) => RedirectReplyLike;
  send: (body?: unknown) => void;
}

function guestTokenOf(req: AuthedRequest, body?: { guestToken?: string }): string | undefined {
  const header = req.headers['x-guest-token'];
  return body?.guestToken ?? (typeof header === 'string' ? header : undefined);
}

@ApiTags('customer')
@ApiBearerAuth()
@Controller()
export class CustomerController {
  constructor(
    @Inject(CommerceService) private readonly commerce: CommerceService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CoreService) private readonly core: CoreService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}

  // ----- Cart (guest token or auth; merge on login) -----
  @Public() @Get('cart')
  async getCart(@OptionalUser() user: AuthUser | undefined, @Req() req: AuthedRequest) {
    const cart = await this.commerce.getOrCreateCart({ userId: user?.id, guestToken: guestTokenOf(req) });
    return this.commerce.presentCart(cart.id);
  }
  @Public() @Post('cart/items') @HttpCode(201)
  addItem(
    @OptionalUser() user: AuthUser | undefined, @Req() req: AuthedRequest,
    @Body(zodBody(z.object({ variantId: z.string().min(1), quantity: z.number().int().positive().default(1), guestToken: z.string().optional() })))
    body: { variantId: string; quantity: number; guestToken?: string },
  ) {
    return this.commerce.addCartItem({ userId: user?.id, guestToken: guestTokenOf(req, body) }, body.variantId, body.quantity);
  }
  @Public() @Post('cart') @HttpCode(201)
  addItemAlias(
    @OptionalUser() user: AuthUser | undefined, @Req() req: AuthedRequest,
    @Body(zodBody(z.object({ variantId: z.string().min(1), quantity: z.number().int().positive().default(1), guestToken: z.string().optional() })))
    body: { variantId: string; quantity: number; guestToken?: string },
  ) { return this.addItem(user, req, body); }

  @Public() @Patch('cart/items/:id')
  updateItem(
    @OptionalUser() user: AuthUser | undefined, @Req() req: AuthedRequest, @Param('id') id: string,
    @Body(zodBody(z.object({ quantity: z.number().int().min(0), guestToken: z.string().optional() })))
    body: { quantity: number; guestToken?: string },
  ) { return this.commerce.updateCartItem({ userId: user?.id, guestToken: guestTokenOf(req, body) }, id, body.quantity); }

  @Public() @Delete('cart/items/:id')
  removeItem(@OptionalUser() user: AuthUser | undefined, @Req() req: AuthedRequest, @Param('id') id: string) {
    return this.commerce.removeCartItem({ userId: user?.id, guestToken: guestTokenOf(req) }, id);
  }
  @Public() @Delete('cart')
  clearCart(@OptionalUser() user: AuthUser | undefined, @Req() req: AuthedRequest) {
    return this.commerce.clearCart({ userId: user?.id, guestToken: guestTokenOf(req) });
  }
  @Public() @Post('cart/coupon') @HttpCode(200)
  applyCoupon(
    @OptionalUser() user: AuthUser | undefined, @Req() req: AuthedRequest,
    @Body(zodBody(z.object({ code: z.string().min(1), guestToken: z.string().optional() })))
    body: { code: string; guestToken?: string },
  ) { return this.commerce.applyCoupon({ userId: user?.id, guestToken: guestTokenOf(req, body) }, body.code); }

  @Public() @Delete('cart/coupon')
  removeCoupon(@OptionalUser() user: AuthUser | undefined, @Req() req: AuthedRequest) {
    return this.commerce.removeCoupon({ userId: user?.id, guestToken: guestTokenOf(req) });
  }

  @Post('cart/merge') @HttpCode(200)
  mergeCart(
    @CurrentUser() user: AuthUser,
    @Body(zodBody(z.object({
      guestToken: z.string().optional(),
      items: z.array(z.object({
        variantId: z.string().optional(), variant_id: z.string().optional(),
        productId: z.string().optional(), product_id: z.string().optional(),
        quantity: z.number().int().positive(),
      })).optional(),
    }))) body: { guestToken?: string; items?: Array<{ variantId?: string; variant_id?: string; quantity: number }> },
  ) { return this.commerce.mergeGuestCart(user.id, body.guestToken, body.items); }

  @Public() @Post('discounts/validate') @HttpCode(200)
  validateDiscount(
    @OptionalUser() user: AuthUser | undefined,
    @Body(zodBody(z.object({ code: z.string().min(1), subtotal: z.number().int().nonnegative() })))
    body: { code: string; subtotal: number },
  ) { return this.commerce.validateCouponCode(body.code, body.subtotal, user?.id); }

  // ----- Checkout / payment -----
  @Public() @Post('checkout/preview') @HttpCode(200)
  preview(@Body(zodBody(z.object({
    items: z.array(z.object({
      variantId: z.string().optional(), variant_id: z.string().optional(), quantity: z.number().int().positive(),
    })),
    shippingMethodId: z.string().optional(), shipping_method_id: z.string().optional(),
    couponCode: z.string().optional(),
  }))) body: { items: Array<{ variantId?: string; variant_id?: string; quantity: number }>; shippingMethodId?: string; shipping_method_id?: string; couponCode?: string }) {
    return this.commerce.preview(body.items, body.shippingMethodId ?? body.shipping_method_id, body.couponCode);
  }

  @Post('checkout') @HttpCode(201)
  @ApiOperation({ summary: 'ثبت سفارش و شروع پرداخت (Idempotency-Key پشتیبانی می‌شود)' })
  async checkout(
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body(zodBody(checkoutSchema)) body: z.infer<typeof checkoutSchema>,
  ) {
    // items[] in the checkout body is authoritative and REPLACES the synced cart
    // (merging summed the two and doubled quantities). Only a bare guestToken merges.
    // Skip cart mutation on an idempotent replay so no stray active cart is left behind.
    const replay = idempotencyKey
      ? await this.prisma.order.findUnique({ where: { idempotencyKey } })
      : null;
    if (!replay && body.items?.length) {
      await this.commerce.replaceCartItems(user.id, body.items, body.guestToken);
    } else if (!replay && body.guestToken) {
      await this.commerce.mergeGuestCart(user.id, body.guestToken);
    }
    return this.commerce.checkout({
      userId: user.id, shippingMethodId: (body.shippingMethodId ?? body.shipping_method_id) as string,
      address: body.address, addressId: body.addressId, note: body.note,
      expectedTotal: body.expectedTotal, idempotencyKey,
      paymentMethod: body.paymentMethod,
    });
  }
  @Post('checkout/orders') @HttpCode(201)
  checkoutOrdersAlias(
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body(zodBody(checkoutSchema)) body: z.infer<typeof checkoutSchema>,
  ) { return this.checkout(user, idempotencyKey, body); }

  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('checkout/guest-complete') @HttpCode(201)
  @ApiOperation({ summary: 'تکمیل خرید مهمان: تأیید OTP، ساخت حساب، ثبت سفارش' })
  guestComplete(
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body(zodBody(z.object({
      fullName: z.string().min(2), mobile: z.string().min(10), code: z.string().regex(/^\d{6}$/),
      guestToken: z.string().optional(), shippingMethodId: z.string().min(1),
      address: addressSchema, note: z.string().optional(),
    }))) body: { fullName: string; mobile: string; code: string; guestToken?: string; shippingMethodId: string; address: z.infer<typeof addressSchema>; note?: string },
  ) {
    return this.commerce.guestComplete({ ...body, idempotencyKey });
  }

  // Browser landing from the gateway: always 302 to the storefront success page,
  // never raw JSON. (POST payments/zarinpal/verify stays JSON for API callers.)
  @RawResponse() @Public() @Get('payments/callback')
  @ApiOperation({ summary: 'بازگشت از درگاه پرداخت (idempotent) — ریدایرکت به فروشگاه' })
  async paymentCallback(@Query() query: Record<string, string>, @Res() res: RedirectReplyLike) {
    await this.redirectPaymentCallback(res, {
      paymentId: query.paymentId, authority: query.Authority ?? query.authority, status: query.Status ?? query.status,
    });
  }
  @RawResponse() @Public() @Get('payments/:id/callback')
  async paymentCallbackById(@Param('id') id: string, @Query() query: Record<string, string>, @Res() res: RedirectReplyLike) {
    await this.redirectPaymentCallback(res, { paymentId: id, authority: query.Authority ?? query.authority, status: query.Status ?? query.status });
  }
  private async redirectPaymentCallback(
    res: RedirectReplyLike,
    input: { paymentId?: string; authority?: string; status?: string },
  ): Promise<void> {
    let frontendUrl = 'http://localhost:3000';
    try { frontendUrl = loadEnv().FRONTEND_URL; } catch { /* keep default; never leak JSON here */ }
    let url: string;
    try {
      const result = await this.commerce.paymentCallback(input);
      // ok (incl. alreadyVerified) -> paid; gateway Status=NOK/CANCEL -> canceled;
      // verification failure -> failed.
      const status = result.ok
        ? 'paid' as const
        : input.status && !['OK', 'ok'].includes(input.status) ? 'canceled' as const : 'failed' as const;
      url = buildPaymentCallbackRedirectUrl(frontendUrl, {
        status, orderCode: result.orderCode, refId: (result as { refId?: string | null }).refId,
      });
    } catch {
      // Unknown payment / any callback error: generic failure page, no details leaked.
      url = buildPaymentCallbackRedirectUrl(frontendUrl, { status: 'failed' });
    }
    res.status(302).header('location', url).send();
  }
  @Post('payments/zarinpal/create') @HttpCode(201)
  async zarinpalCreate(
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body(zodBody(z.object({ orderCode: z.string().min(1), amount: z.number().int().positive().optional(), description: z.string().optional() })))
    body: { orderCode: string; amount?: number },
  ) {
    const order = await this.prisma.order.findFirst({
      where: { OR: [{ number: body.orderCode }, { id: body.orderCode }], userId: user.id },
    });
    if (!order) throw err.notFound('سفارش');
    if (body.amount !== undefined && BigInt(body.amount) !== order.total) {
      throw err.conflict('PRICE_MISMATCH', 'مبلغ پرداخت با مبلغ سفارش مطابقت ندارد');
    }
    return this.commerce.initiatePayment(order.id, idempotencyKey);
  }
  @Public() @Post('payments/zarinpal/verify') @HttpCode(200)
  zarinpalVerify(@Body(zodBody(z.object({
    authority: z.string().min(1), status: z.enum(['OK', 'NOK', 'CANCEL']).optional(), paymentId: z.string().optional(),
  }))) body: { authority: string; status?: string; paymentId?: string }) {
    return this.commerce.paymentCallback({ authority: body.authority, status: body.status, paymentId: body.paymentId });
  }

  @Public() @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @Post('orders/track') @HttpCode(200)
  @ApiOperation({ summary: 'پیگیری سفارش با شماره سفارش و موبایل' })
  track(@Body(zodBody(z.object({
    number: z.string().min(1).optional(), orderCode: z.string().min(1).optional(), code: z.string().min(1).optional(),
    mobile: z.string().min(10),
  }))) body: { number?: string; orderCode?: string; code?: string; mobile: string }) {
    return this.commerce.trackOrder(body.number ?? body.orderCode ?? body.code ?? '', body.mobile);
  }

  // ----- Account -----
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    const row = await this.prisma.user.findUnique({ where: { id: user.id } });
    if (!row) throw err.notFound('کاربر');
    return {
      id: row.id, mobile: row.mobile, email: row.email, fullName: row.fullName,
      nationalId: row.nationalId, type: row.type, role: user.roleKey, permissions: user.permissions,
      lastLoginAt: row.lastLoginAt, createdAt: row.createdAt,
    };
  }
  @Patch('me')
  async updateMe(
    @CurrentUser() user: AuthUser,
    @Body(zodBody(z.object({
      fullName: z.string().min(2).optional(), email: z.string().email().optional(),
      nationalId: z.string().optional(),
    }))) body: { fullName?: string; email?: string; nationalId?: string },
  ) {
    if (body.nationalId && !isValidNationalCode(body.nationalId)) throw err.validation('کد ملی معتبر نیست');
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        fullName: body.fullName ? normalizeText(body.fullName) : undefined,
        email: body.email?.toLowerCase(), nationalId: body.nationalId,
      },
    });
    return { id: updated.id, mobile: updated.mobile, email: updated.email, fullName: updated.fullName, nationalId: updated.nationalId };
  }
  @Get('me/export')
  @ApiOperation({ summary: 'خروجی داده‌های شخصی مشتری' })
  async exportMe(@CurrentUser() user: AuthUser) {
    const [profile, addresses, orders, wishlist, tickets] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: user.id }, select: { id: true, mobile: true, email: true, fullName: true, nationalId: true, createdAt: true } }),
      this.prisma.address.findMany({ where: { userId: user.id, deletedAt: null } }),
      this.prisma.order.findMany({ where: { userId: user.id }, include: { items: true } }),
      this.prisma.wishlistItem.findMany({ where: { userId: user.id } }),
      this.prisma.ticket.findMany({ where: { customerId: user.id }, include: { messages: true } }),
    ]);
    return { profile, addresses, orders: orders.map(presentOrder), wishlist, tickets };
  }
  @Delete('me')
  async deleteMe(@CurrentUser() user: AuthUser) {
    await this.prisma.$transaction(async (tx) => {
      await tx.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.user.update({
        where: { id: user.id },
        data: { deletedAt: new Date(), status: 'DELETED', email: null, nationalId: null, fullName: 'کاربر حذف‌شده' },
      });
    });
    return { ok: true };
  }
  @Get('me/dashboard')
  async dashboard(@CurrentUser() user: AuthUser) {
    const [wishlistCount, orderCount, activeOrders] = await Promise.all([
      this.prisma.wishlistItem.count({ where: { userId: user.id, product: { deletedAt: null } } }),
      this.prisma.order.count({ where: { userId: user.id, deletedAt: null } }),
      this.prisma.order.findMany({
        where: { userId: user.id, deletedAt: null, status: { in: ['PENDING_REVIEW', 'PAID', 'PROCESSING', 'SHIPPED'] } },
        include: { items: true }, orderBy: { createdAt: 'desc' }, take: 5,
      }),
    ]);
    return {
      savedCount: wishlistCount, wishlistCount, orderCount, activeOrderCount: activeOrders.length,
      activeOrders: activeOrders.map((o) => ({ ...presentOrder(o), timeline: orderTimeline(o.status) })),
    };
  }
  @Get('me/orders')
  myOrders(@CurrentUser() user: AuthUser, @Query() query: Record<string, unknown>) {
    return this.listOrders(user.id, query);
  }
  @Get('account/orders')
  accountOrders(@CurrentUser() user: AuthUser, @Query() query: Record<string, unknown>) {
    return this.listOrders(user.id, query);
  }
  private async listOrders(userId: string, query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = {
      userId, deletedAt: null,
      ...(q.status ? { status: q.status as never } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where, include: { items: true }, orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items: items.map(presentOrder), meta: pageMeta(q.page, q.limit, total) };
  }
  @Get('me/orders/:id')
  myOrder(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.orderDetail(user.id, id); }
  @Get('account/orders/:code')
  accountOrder(@CurrentUser() user: AuthUser, @Param('code') code: string) { return this.orderDetail(user.id, code); }
  private async orderDetail(userId: string, idOrCode: string) {
    const order = await this.prisma.order.findFirst({
      where: { userId, deletedAt: null, OR: [{ id: idOrCode }, { number: idOrCode }, { number: `#${idOrCode}` }] },
      include: { items: true, history: { orderBy: { createdAt: 'asc' } }, payments: true },
    });
    if (!order) throw err.notFound('سفارش');
    return { ...presentOrder(order), history: order.history, timeline: orderTimeline(order.status), payments: order.payments };
  }

  // Addresses
  @Get('me/addresses')
  addresses(@CurrentUser() user: AuthUser) {
    return this.prisma.address.findMany({ where: { userId: user.id, deletedAt: null }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] });
  }
  @Post('me/addresses') @HttpCode(201)
  async createAddress(@CurrentUser() user: AuthUser, @Body(zodBody(addressSchema)) body: z.infer<typeof addressSchema>) {
    const mobile = normalizeMobile(body.receiverMobile);
    if (!mobile) throw err.validation('شماره موبایل گیرنده معتبر نیست');
    if (!isValidPostalCode(body.postalCode)) throw err.validation('کد پستی باید ۱۰ رقم باشد');
    return this.prisma.$transaction(async (tx) => {
      if (body.isDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
      return tx.address.create({
        data: { ...body, userId: user.id, receiverMobile: mobile, postalCode: body.postalCode.replace(/\D/g, ''), isDefault: body.isDefault ?? false },
      });
    });
  }
  @Patch('me/addresses/:id')
  async updateAddress(
    @CurrentUser() user: AuthUser, @Param('id') id: string,
    @Body(zodBody(addressSchema.partial())) body: Partial<z.infer<typeof addressSchema>>,
  ) {
    const existing = await this.prisma.address.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!existing) throw err.notFound('نشانی');
    if (body.postalCode && !isValidPostalCode(body.postalCode)) throw err.validation('کد پستی باید ۱۰ رقم باشد');
    const mobile = body.receiverMobile ? normalizeMobile(body.receiverMobile) : undefined;
    if (body.receiverMobile && !mobile) throw err.validation('شماره موبایل گیرنده معتبر نیست');
    return this.prisma.$transaction(async (tx) => {
      if (body.isDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
      return tx.address.update({ where: { id }, data: { ...body, receiverMobile: mobile ?? undefined } });
    });
  }
  @Delete('me/addresses/:id')
  async deleteAddress(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const existing = await this.prisma.address.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!existing) throw err.notFound('نشانی');
    await this.prisma.address.update({ where: { id }, data: { deletedAt: new Date() } });
    return { id, deleted: true };
  }

  // Wishlist
  @Get('me/wishlist')
  async wishlist(@CurrentUser() user: AuthUser) {
    const items = await this.prisma.wishlistItem.findMany({
      // Deleted products must not count or render as favorites.
      where: { userId: user.id, product: { deletedAt: null } },
      include: { product: { include: { variants: { where: { deletedAt: null } }, images: { orderBy: { sortOrder: 'asc' as const } }, category: true, specs: true, faqs: true, reviews: { where: { status: 'APPROVED' as const, deletedAt: null }, select: { rating: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
    const { presentProduct } = await import('../catalog/catalog.service');
    return items.map((i) => ({ id: i.id, product: presentProduct(i.product as never), createdAt: i.createdAt }));
  }
  @Post('me/wishlist') @HttpCode(201)
  async addWishlist(@CurrentUser() user: AuthUser, @Body(zodBody(z.object({ productId: z.string().min(1) }))) body: { productId: string }) {
    const product = await this.prisma.product.findFirst({ where: { id: body.productId, deletedAt: null } });
    if (!product) throw err.notFound('محصول');
    return this.prisma.wishlistItem.upsert({
      where: { userId_productId: { userId: user.id, productId: body.productId } },
      create: { userId: user.id, productId: body.productId }, update: {},
    });
  }
  @Delete('me/wishlist/:productId')
  async removeWishlist(@CurrentUser() user: AuthUser, @Param('productId') productId: string) {
    await this.prisma.wishlistItem.deleteMany({ where: { userId: user.id, productId } });
    return { productId, deleted: true };
  }

  // Reviews (verified buyers only: delivered/completed order containing it)
  @Public() @Get('products/:id/reviews/eligibility')
  reviewEligibility(@OptionalUser() user: AuthUser | undefined, @Param('id') id: string) {
    return this.commerce.reviewEligibility(user?.id ?? null, id);
  }
  @Post('products/:id/reviews') @HttpCode(201)
  createReview(
    @CurrentUser() user: AuthUser, @Param('id') id: string,
    @Body(zodBody(z.object({
      rating: z.number().int().min(1).max(5), title: z.string().optional(),
      body: z.string().min(3).optional(), comment: z.string().min(3).optional(),
    }))) body: { rating: number; title?: string; body?: string; comment?: string },
  ) {
    return this.commerce.createReview(user.id, id, { rating: body.rating, title: body.title, body: body.body ?? body.comment ?? '' });
  }
  @Post('reviews') @HttpCode(201)
  createReviewAlias(
    @CurrentUser() user: AuthUser,
    @Body(zodBody(z.object({
      productId: z.string().min(1), rating: z.number().int().min(1).max(5),
      title: z.string().optional(), body: z.string().min(3).optional(), comment: z.string().min(3).optional(),
    }))) body: { productId: string; rating: number; title?: string; body?: string; comment?: string },
  ) {
    return this.commerce.createReview(user.id, body.productId, { rating: body.rating, title: body.title, body: body.body ?? body.comment ?? '' });
  }

  // Tickets
  @Post('me/tickets') @HttpCode(201)
  async createTicket(
    @CurrentUser() user: AuthUser,
    @Body(zodBody(z.object({
      subject: z.string().min(3), message: z.string().min(3),
      section: z.enum(['ORDERS', 'PRODUCTS', 'SHIPPING', 'PAYMENT', 'OTHER']).default('OTHER'),
      priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
      orderId: z.string().optional(),
    }))) body: { subject: string; message: string; section: 'ORDERS' | 'PRODUCTS' | 'SHIPPING' | 'PAYMENT' | 'OTHER'; priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'; orderId?: string },
  ) {
    const ticket = await this.prisma.$transaction(async (tx) => {
      const number = await this.core.ticketNumber(tx);
      return tx.ticket.create({
        data: {
          number, customerId: user.id, subject: normalizeText(body.subject),
          section: body.section, priority: body.priority, orderId: body.orderId,
          messages: { create: { authorId: user.id, authorType: 'CUSTOMER', body: normalizeText(body.message) } },
        },
        include: { messages: true },
      });
    });
    await this.core.notifyAdmins('TICKET', 'تیکت پشتیبانی جدید', body.subject, '/admin/tickets');
    return ticket;
  }
  @Get('me/tickets')
  myTickets(@CurrentUser() user: AuthUser, @Query() query: Record<string, unknown>) {
    return this.listTickets(user.id, query);
  }
  @Get('account/tickets')
  accountTickets(@CurrentUser() user: AuthUser, @Query() query: Record<string, unknown>) {
    return this.listTickets(user.id, query);
  }
  private async listTickets(userId: string, query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = { customerId: userId, deletedAt: null, ...(q.status ? { status: q.status as never } : {}) };
    const [items, total] = await Promise.all([
      this.prisma.ticket.findMany({
        where, include: { messages: { orderBy: { createdAt: 'asc' } } },
        orderBy: { updatedAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.ticket.count({ where }),
    ]);
    return { items: items.map((t) => ({ ...t, code: t.number })), meta: pageMeta(q.page, q.limit, total) };
  }
  @Get('me/tickets/:id')
  myTicket(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.ticketDetail(user.id, id); }
  @Get('account/tickets/:code')
  accountTicket(@CurrentUser() user: AuthUser, @Param('code') code: string) { return this.ticketDetail(user.id, code); }
  private async ticketDetail(userId: string, idOrCode: string) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { customerId: userId, deletedAt: null, OR: [{ id: idOrCode }, { number: idOrCode }, { number: `#${idOrCode}` }] },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!ticket) throw err.notFound('تیکت');
    return { ...ticket, code: ticket.number };
  }
  @Post('me/tickets/:id/messages') @HttpCode(201)
  async ticketMessage(
    @CurrentUser() user: AuthUser, @Param('id') id: string,
    @Body(zodBody(z.object({ body: z.string().min(1), attachments: z.array(z.string()).optional() })))
    body: { body: string; attachments?: string[] },
  ) {
    const ticket = await this.ticketDetail(user.id, id);
    if (ticket.status === 'CLOSED' || ticket.status === 'COMPLETED') throw err.conflict('TICKET_CLOSED', 'این تیکت بسته شده است');
    const message = await this.prisma.ticketMessage.create({
      data: { ticketId: ticket.id, authorId: user.id, authorType: 'CUSTOMER', body: normalizeText(body.body), attachments: body.attachments ?? [] },
    });
    await this.prisma.ticket.update({ where: { id: ticket.id }, data: { status: 'IN_REVIEW' } });
    return message;
  }

  // Uploads (multipart field "file")
  @RawResponse()
  @Post('uploads') @HttpCode(201)
  async upload(@CurrentUser() user: AuthUser, @Req() req: AuthedRequest & { file: () => Promise<{ toBuffer: () => Promise<Buffer>; filename: string; mimetype: string } | undefined> }, @Query() query: Record<string, unknown>) {
    void user;
    const part = await req.file();
    if (!part) throw err.validation('فایل تصویر ارسال نشده است');
    const buffer = await part.toBuffer();
    const folder = typeof query.folder === 'string' ? query.folder.replace(/[^\w-]/g, '') : 'misc';
    const stored = await this.storage.uploadImage({ buffer, folder: folder || 'misc' });
    return {
      success: true,
      data: {
        id: stored.key, url: stored.url, thumbUrl: stored.thumbUrl,
        file_name: part.filename, fileName: part.filename,
        mime_type: part.mimetype, mimeType: part.mimetype, size_bytes: buffer.length, sizeBytes: buffer.length,
      },
      message: 'موفق', meta: null,
    };
  }
}
