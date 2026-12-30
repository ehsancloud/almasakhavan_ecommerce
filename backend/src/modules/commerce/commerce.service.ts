import { Injectable, HttpStatus, Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { CoreService } from '../core/core.service';
import { PaymentService, SmsService, sha256 } from '../core/adapters';
import { JobsService } from '../core/jobs';
import { computeTotals, validateCoupon, recalcRating, variantLabel } from '../../common/domain';
import { AppError, err } from '../../common/errors';
import { normalizeMobile, normalizeText, normalizeDigits, isValidPostalCode } from '../../common/normalize';
import { WalletService } from './wallet.service';
import { loadEnv } from '../../config/env';
import { AuthService } from '../auth/auth.service';

export interface AddressInput {
  province: string; city: string; fullAddress: string; postalCode: string;
  receiverName: string; receiverMobile: string; title?: string;
}


export type PaymentCallbackRedirectStatus = 'paid' | 'failed' | 'canceled';

/**
 * Browser landing URL after the payment gateway callback:
 * {FRONTEND_URL}/checkout/success?order=<orderCode>&code=<orderCode>&status=paid|failed|canceled[&refId=...]
 * (`code` is an alias of `order` for the storefront success page.)
 */
export function buildPaymentCallbackRedirectUrl(
  frontendUrl: string,
  input: { status: PaymentCallbackRedirectStatus; orderCode?: string | null; refId?: string | null },
): string {
  const base = frontendUrl.replace(/\/+$/, '');
  const params = new URLSearchParams();
  if (input.orderCode) {
    params.set('order', input.orderCode);
    params.set('code', input.orderCode);
  }
  params.set('status', input.status);
  if (input.refId) params.set('refId', input.refId);
  return `${base}/checkout/success?${params.toString()}`;
}

@Injectable()
export class CommerceService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CoreService) private readonly core: CoreService,
    @Inject(PaymentService) private readonly payments: PaymentService,
    @Inject(SmsService) private readonly sms: SmsService,
    @Inject(JobsService) private readonly jobs: JobsService,
    @Inject(AuthService) private readonly auth: AuthService,
    // Optional so existing unit tests constructing CommerceService manually keep working.
    @Inject(WalletService) wallet?: WalletService,
  ) {
    this.wallet = wallet ?? new WalletService(prisma, payments);
  }
  private readonly wallet: WalletService;

  // ---------- Cart ----------
  async getOrCreateCart(owner: { userId?: string; guestToken?: string }) {
    if (owner.userId) {
      const existing = await this.prisma.cart.findFirst({
        where: { userId: owner.userId, status: 'ACTIVE' }, orderBy: { updatedAt: 'desc' },
      });
      if (existing) return existing;
      return this.prisma.cart.create({ data: { userId: owner.userId } });
    }
    const guestToken = owner.guestToken ?? randomUUID();
    const existing = await this.prisma.cart.findUnique({ where: { guestToken } });
    if (existing && existing.status === 'ACTIVE' && !existing.userId) return existing;
    if (existing) {
      // This guest token's cart was already merged into a customer's cart
      // (or converted by an order). Reactivating it as-is would resurrect
      // that customer's items for whoever presents the token after logout,
      // so the guest identity starts over empty: items and the user link
      // are cleared. The customer's own cart is a separate row and keeps
      // the items, which is what makes the cart follow the account.
      await this.prisma.cartItem.deleteMany({ where: { cartId: existing.id } });
      return this.prisma.cart.update({
        where: { id: existing.id },
        data: { status: 'ACTIVE', couponId: null, userId: null },
      });
    }
    return this.prisma.cart.create({ data: { guestToken } });
  }

  async presentCart(cartId: string) {
    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
      include: {
        coupon: true,
        items: {
          include: { variant: { include: { product: { include: { images: { take: 1, orderBy: { sortOrder: 'asc' } } } } } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!cart) throw err.notFound('سبد خرید');
    const lines = cart.items.map((it) => ({ unitPrice: it.variant.price, quantity: it.quantity }));
    const subtotalOnly = lines.reduce((a, l) => a + l.unitPrice * BigInt(l.quantity), 0n);
    const couponCheck = cart.coupon ? validateCoupon(cart.coupon, { subtotal: subtotalOnly }) : null;
    const couponValid = couponCheck?.ok ?? false;
    const totals = computeTotals(lines, { coupon: couponValid ? cart.coupon : null });
    return {
      id: cart.id, guestToken: cart.guestToken, userId: cart.userId, status: cart.status,
      coupon: cart.coupon ? { id: cart.coupon.id, code: cart.coupon.code, title: cart.coupon.title, type: cart.coupon.type } : null,
      couponValid,
      couponMessage: cart.coupon
        ? couponValid ? 'کد تخفیف با موفقیت اعمال شد' : (couponCheck && !couponCheck.ok ? couponCheck.message : null)
        : null,
      items: cart.items.map((it) => ({
        id: it.id, variantId: it.variantId, productId: it.variant.productId,
        title: it.variant.product.name, name: it.variant.product.name,
        slug: it.variant.product.slug, weightKg: it.variant.weightKg,
        weightLabel: variantLabel(it.variant),
        sku: it.variant.sku, unitPrice: Number(it.variant.price), quantity: it.quantity,
        lineTotal: Number(it.variant.price) * it.quantity,
        availableStock: Math.max(0, it.variant.stock - it.variant.reservedStock),
        image: it.variant.product.images[0]?.url ?? null,
      })),
      subtotal: Number(totals.subtotal), discountTotal: Number(totals.discountTotal),
      discount: Number(totals.discountTotal),
      shippingCost: Number(totals.shippingCost), total: Number(totals.total),
    };
  }

  async addCartItem(owner: { userId?: string; guestToken?: string }, variantId: string, quantity: number) {
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, active: true, deletedAt: null }, include: { product: true },
    });
    if (!variant || variant.product.status !== 'ACTIVE') throw err.notFound('محصول');
    const cart = await this.getOrCreateCart(owner);
    const existing = await this.prisma.cartItem.findUnique({ where: { cartId_variantId: { cartId: cart.id, variantId } } });
    const nextQty = (existing?.quantity ?? 0) + quantity;
    if (nextQty > variant.stock - variant.reservedStock) {
      throw new AppError('INSUFFICIENT_STOCK', 'موجودی کافی برای این محصول وجود ندارد', HttpStatus.CONFLICT);
    }
    await this.prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
      create: { cartId: cart.id, variantId, quantity },
      update: { quantity: nextQty },
    });
    return this.presentCart(cart.id);
  }

  async updateCartItem(owner: { userId?: string; guestToken?: string }, itemId: string, quantity: number) {
    const cart = await this.getOrCreateCart(owner);
    const item = await this.prisma.cartItem.findFirst({ where: { id: itemId, cartId: cart.id }, include: { variant: true } });
    if (!item) throw err.notFound('قلم سبد خرید');
    if (quantity <= 0) {
      await this.prisma.cartItem.delete({ where: { id: itemId } });
    } else {
      if (quantity > item.variant.stock - item.variant.reservedStock) {
        throw new AppError('INSUFFICIENT_STOCK', 'موجودی کافی برای این محصول وجود ندارد', HttpStatus.CONFLICT);
      }
      await this.prisma.cartItem.update({ where: { id: itemId }, data: { quantity } });
    }
    return this.presentCart(cart.id);
  }

  async removeCartItem(owner: { userId?: string; guestToken?: string }, itemId: string) {
    const cart = await this.getOrCreateCart(owner);
    await this.prisma.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
    return this.presentCart(cart.id);
  }

  async clearCart(owner: { userId?: string; guestToken?: string }) {
    const cart = await this.getOrCreateCart(owner);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await this.prisma.cart.update({ where: { id: cart.id }, data: { couponId: null } });
    return this.presentCart(cart.id);
  }

  /** Merge guest cart into the customer's cart on login (quantities summed, capped by stock). */
  async mergeGuestCart(userId: string, guestToken?: string, items?: Array<{ variantId?: string; variant_id?: string; quantity: number }>) {
    const userCart = await this.getOrCreateCart({ userId });
    const incoming: Array<{ variantId: string; quantity: number }> = [];
    if (guestToken) {
      const guest = await this.prisma.cart.findUnique({ where: { guestToken }, include: { items: true } });
      // Only an active, unclaimed guest cart merges. A converted one was
      // already merged once; merging again would double quantities.
      if (guest && guest.id !== userCart.id && guest.status === 'ACTIVE' && !guest.userId) {
        for (const it of guest.items) incoming.push({ variantId: it.variantId, quantity: it.quantity });
        await this.prisma.cart.update({ where: { id: guest.id }, data: { status: 'CONVERTED', userId } });
      }
    }
    for (const it of items ?? []) {
      const variantId = it.variantId ?? it.variant_id;
      if (variantId) incoming.push({ variantId, quantity: it.quantity });
    }
    for (const inc of incoming) {
      const variant = await this.prisma.productVariant.findUnique({ where: { id: inc.variantId } });
      if (!variant) continue;
      const existing = await this.prisma.cartItem.findUnique({
        where: { cartId_variantId: { cartId: userCart.id, variantId: inc.variantId } },
      });
      const available = Math.max(0, variant.stock - variant.reservedStock);
      const qty = Math.min(available, (existing?.quantity ?? 0) + inc.quantity);
      if (qty <= 0) continue;
      await this.prisma.cartItem.upsert({
        where: { cartId_variantId: { cartId: userCart.id, variantId: inc.variantId } },
        create: { cartId: userCart.id, variantId: inc.variantId, quantity: qty },
        update: { quantity: qty },
      });
    }
    return this.presentCart(userCart.id);
  }

  /**
   * Replace the customer's active cart with exactly `items` (checkout semantics).
   * The storefront syncs the cart via POST /cart/items and also sends items[] in the
   * checkout body; summing the two (mergeGuestCart) doubled quantities. Here the
   * checkout body is authoritative: existing items are deleted and the given
   * quantities inserted as-is. The cart row itself is untouched, so an applied
   * couponId survives (checkout() re-validates it against the new subtotal); a
   * coupon that only exists on the guest cart is carried over when the customer
   * cart has none. All variants/stock are validated BEFORE mutating, so a bad
   * checkout body leaves the synced cart intact.
   */
  async replaceCartItems(
    userId: string,
    items: Array<{ variantId?: string; variant_id?: string; productId?: string; product_id?: string; quantity: number }>,
    guestToken?: string,
  ) {
    const userCart = await this.getOrCreateCart({ userId });
    // Coalesce duplicate lines for the same variant within the body.
    const wanted = new Map<string, number>();
    for (const it of items) {
      if (!Number.isInteger(it.quantity) || it.quantity <= 0) throw err.validation('تعداد قلم سبد خرید معتبر نیست');
      let variantId = it.variantId ?? it.variant_id;
      if (!variantId) {
        const productId = it.productId ?? it.product_id;
        if (!productId) throw err.validation('شناسه محصول در سبد خرید مشخص نیست');
        const fallback = await this.prisma.productVariant.findFirst({
          where: { productId, active: true, deletedAt: null, isDefault: true },
        }) ?? await this.prisma.productVariant.findFirst({
          where: { productId, active: true, deletedAt: null },
        });
        if (!fallback) throw err.notFound('محصول');
        variantId = fallback.id;
      }
      wanted.set(variantId, (wanted.get(variantId) ?? 0) + it.quantity);
    }
    for (const [variantId, quantity] of wanted) {
      const variant = await this.prisma.productVariant.findFirst({
        where: { id: variantId, active: true, deletedAt: null }, include: { product: true },
      });
      if (!variant || variant.product.status !== 'ACTIVE') throw err.notFound('محصول');
      if (quantity > variant.stock - variant.reservedStock) {
        throw new AppError('INSUFFICIENT_STOCK', 'موجودی کافی برای این محصول وجود ندارد', HttpStatus.CONFLICT);
      }
    }
    const guest = guestToken
      ? await this.prisma.cart.findUnique({ where: { guestToken } })
      : null;
    await this.prisma.$transaction(async (tx) => {
      await tx.cartItem.deleteMany({ where: { cartId: userCart.id } });
      for (const [variantId, quantity] of wanted) {
        await tx.cartItem.create({ data: { cartId: userCart.id, variantId, quantity } });
      }
      if (guest && guest.id !== userCart.id) {
        if (!userCart.couponId && guest.couponId) {
          await tx.cart.update({ where: { id: userCart.id }, data: { couponId: guest.couponId } });
        }
        await tx.cart.update({ where: { id: guest.id }, data: { status: 'CONVERTED', userId } });
      }
    });
    return this.presentCart(userCart.id);
  }

  async applyCoupon(owner: { userId?: string; guestToken?: string }, code: string) {
    const cart = await this.getOrCreateCart(owner);
    const presented = await this.presentCart(cart.id);
    const coupon = await this.prisma.coupon.findFirst({ where: { code: normalizeDigits(code).trim().toUpperCase(), deletedAt: null } });
    const already = owner.userId && coupon
      ? Boolean(await this.prisma.couponRedemption.findFirst({ where: { couponId: coupon.id, userId: owner.userId } }))
      : false;
    const result = validateCoupon(coupon, { subtotal: BigInt(presented.subtotal), alreadyRedeemedByCustomer: already });
    if (!result.ok) throw new AppError(result.code, result.message, HttpStatus.BAD_REQUEST);
    await this.prisma.cart.update({ where: { id: cart.id }, data: { couponId: coupon?.id } });
    return this.presentCart(cart.id);
  }

  async removeCoupon(owner: { userId?: string; guestToken?: string }) {
    const cart = await this.getOrCreateCart(owner);
    await this.prisma.cart.update({ where: { id: cart.id }, data: { couponId: null } });
    return this.presentCart(cart.id);
  }

  async validateCouponCode(code: string, subtotal: number, userId?: string) {
    const coupon = await this.prisma.coupon.findFirst({ where: { code: normalizeDigits(code).trim().toUpperCase(), deletedAt: null } });
    const already = userId && coupon
      ? Boolean(await this.prisma.couponRedemption.findFirst({ where: { couponId: coupon.id, userId } }))
      : false;
    const result = validateCoupon(coupon, { subtotal: BigInt(subtotal), alreadyRedeemedByCustomer: already });
    if (!result.ok) throw new AppError(result.code, result.message, HttpStatus.BAD_REQUEST);
    const totals = computeTotals([{ unitPrice: BigInt(subtotal), quantity: 1 }], { coupon });
    return {
      valid: true, code: coupon?.code, type: coupon?.type,
      discount: Number(totals.discountTotal), freeShipping: coupon?.type === 'FREE_SHIPPING',
      message: coupon?.type === 'FREE_SHIPPING'
        ? 'کد ارسال رایگان با موفقیت اعمال شد'
        : 'کد تخفیف با موفقیت اعمال شد',
    };
  }

  /** Server-side pricing preview for arbitrary items (frontend checkout/preview). */
  async preview(items: Array<{ variantId?: string; variant_id?: string; quantity: number }>, shippingMethodId?: string, couponCode?: string) {
    const lines: Array<{ unitPrice: bigint; quantity: number }> = [];
    const detailed = [];
    for (const it of items) {
      const variantId = it.variantId ?? it.variant_id ?? '';
      const variant = await this.prisma.productVariant.findFirst({
        where: { id: variantId, active: true, deletedAt: null }, include: { product: true },
      });
      if (!variant) throw err.notFound('محصول');
      if (it.quantity > variant.stock - variant.reservedStock) {
        throw new AppError('INSUFFICIENT_STOCK', `موجودی «${variant.product.name}» کافی نیست`, HttpStatus.CONFLICT);
      }
      lines.push({ unitPrice: variant.price, quantity: it.quantity });
      detailed.push({
        product_id: variant.productId, variant_id: variant.id, productId: variant.productId, variantId: variant.id,
        title: variant.product.name, weight_label: variantLabel(variant),
        unit_price: Number(variant.price), unitPrice: Number(variant.price),
        quantity: it.quantity, line_total: Number(variant.price) * it.quantity,
        available_stock: Math.max(0, variant.stock - variant.reservedStock),
      });
    }
    const shipping = shippingMethodId
      ? await this.prisma.shippingMethod.findFirst({ where: { id: shippingMethodId, active: true, deletedAt: null } })
      : null;
    const coupon = couponCode
      ? await this.prisma.coupon.findFirst({ where: { code: normalizeDigits(couponCode).trim().toUpperCase(), deletedAt: null } })
      : null;
    if (couponCode) {
      const subtotalOnly = lines.reduce((a, l) => a + l.unitPrice * BigInt(l.quantity), 0n);
      const check = validateCoupon(coupon, { subtotal: subtotalOnly });
      if (!check.ok) throw new AppError(check.code, check.message, HttpStatus.BAD_REQUEST);
    }
    const totals = computeTotals(lines, {
      coupon, shippingBaseCost: shipping?.baseCost ?? 0n, freeShippingThreshold: shipping?.freeShippingThreshold,
    });
    return {
      items: detailed,
      subtotal: Number(totals.subtotal), discount: Number(totals.discountTotal),
      discountTotal: Number(totals.discountTotal),
      shipping_cost: Number(totals.shippingCost), shippingCost: Number(totals.shippingCost),
      total: Number(totals.total),
    };
  }

  // ---------- Checkout / orders ----------
  private validateAddress(address: AddressInput): AddressInput & { receiverMobile: string } {
    const mobile = normalizeMobile(address.receiverMobile);
    if (!mobile) throw err.validation('شماره موبایل گیرنده معتبر نیست');
    if (!isValidPostalCode(address.postalCode)) throw err.validation('کد پستی باید ۱۰ رقم باشد');
    return {
      ...address, receiverMobile: mobile,
      province: normalizeText(address.province), city: normalizeText(address.city),
      fullAddress: normalizeText(address.fullAddress), receiverName: normalizeText(address.receiverName),
      postalCode: address.postalCode.replace(/\D/g, ''),
    };
  }

  /**
   * Create order from the active cart: recompute totals server-side, reserve stock
   * (TTL), redeem coupon atomically, snapshot items/address/shipping, then start payment.
   */
  async checkout(input: {
    userId: string; guestToken?: string; shippingMethodId: string;
    address?: AddressInput; addressId?: string; note?: string;
    idempotencyKey?: string; expectedTotal?: number;
    paymentMethod?: 'ONLINE' | 'WALLET';
  }) {
    const paymentMethod = input.paymentMethod ?? 'ONLINE';
    if (input.idempotencyKey) {
      const existing = await this.prisma.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (existing) return this.orderWithPayment(existing.id, input.idempotencyKey);
    }
    const shipping = await this.prisma.shippingMethod.findFirst({
      where: { id: input.shippingMethodId, active: true, deletedAt: null },
    });
    if (!shipping) throw err.notFound('روش ارسال');
    let addressSnapshot: Record<string, unknown>;
    if (input.addressId) {
      const addr = await this.prisma.address.findFirst({ where: { id: input.addressId, userId: input.userId, deletedAt: null } });
      if (!addr) throw err.notFound('نشانی');
      addressSnapshot = { ...addr };
    } else if (input.address) {
      addressSnapshot = { ...this.validateAddress(input.address) };
    } else {
      throw err.validation('نشانی تحویل الزامی است');
    }
    const cart = await this.getOrCreateCart({ userId: input.userId });
    const cartFull = await this.prisma.cart.findUnique({
      where: { id: cart.id },
      include: { coupon: true, items: { include: { variant: { include: { product: true } } } } },
    });
    if (!cartFull || cartFull.items.length === 0) throw err.validation('سبد خرید خالی است');
    const lines = cartFull.items.map((it) => ({ unitPrice: it.variant.price, quantity: it.quantity }));
    const subtotal = lines.reduce((a, l) => a + l.unitPrice * BigInt(l.quantity), 0n);
    if (cartFull.coupon) {
      const already = Boolean(await this.prisma.couponRedemption.findFirst({
        where: { couponId: cartFull.coupon.id, userId: input.userId },
      }));
      const check = validateCoupon(cartFull.coupon, { subtotal, alreadyRedeemedByCustomer: already });
      if (!check.ok) throw new AppError(check.code, check.message, HttpStatus.BAD_REQUEST);
    }
    const totals = computeTotals(lines, {
      coupon: cartFull.coupon, shippingBaseCost: shipping.baseCost,
      freeShippingThreshold: shipping.freeShippingThreshold,
    });
    if (input.expectedTotal !== undefined && BigInt(input.expectedTotal) !== totals.total) {
      throw new AppError('PRICE_MISMATCH', 'مبلغ سفارش تغییر کرده است؛ سبد خرید را بررسی کنید', HttpStatus.CONFLICT, {
        expectedTotal: input.expectedTotal, actualTotal: Number(totals.total),
      });
    }
    if (paymentMethod === 'WALLET') {
      // Fast clean failure; the in-transaction conditional debit is the
      // authoritative guard under concurrency.
      const wallet = await this.wallet.getOrCreateWallet(input.userId);
      if (wallet.balance < totals.total) {
        throw new AppError(
          'WALLET_INSUFFICIENT_BALANCE',
          'موجودی کیف پول برای پرداخت این سفارش کافی نیست؛ کیف پول را شارژ کنید یا روش پرداخت دیگری انتخاب کنید',
          HttpStatus.CONFLICT,
          { balance: Number(wallet.balance), required: Number(totals.total) },
        );
      }
    }
    const env = loadEnv();
    const order = await this.prisma.$transaction(async (tx) => {
      const number = await this.core.orderNumber(tx);
      const created = await tx.order.create({
        data: {
          number, userId: input.userId,
          status: paymentMethod === 'WALLET' ? 'PAID' : 'PENDING_REVIEW',
          paymentStatus: paymentMethod === 'WALLET' ? 'PAID' : 'PENDING',
          paymentMethod,
          subtotal: totals.subtotal, discountTotal: totals.discountTotal,
          shippingCost: totals.shippingCost, total: totals.total,
          shippingMethodId: shipping.id, shippingNameSnapshot: shipping.name,
          shippingIsPickupSnapshot: shipping.isPickup,
          addressSnapshot: addressSnapshot as Prisma.InputJsonValue,
          couponId: cartFull.couponId, note: input.note,
          idempotencyKey: input.idempotencyKey,
          items: {
            create: cartFull.items.map((it) => ({
              productId: it.variant.productId, variantId: it.variantId,
              nameSnapshot: it.variant.product.name, weightKg: it.variant.weightKg,
              unitPrice: it.variant.price, quantity: it.quantity,
              lineTotal: it.variant.price * BigInt(it.quantity),
            })),
          },
          history: {
            create: paymentMethod === 'WALLET'
              ? { toStatus: 'PAID', note: 'ثبت سفارش و پرداخت از کیف پول' }
              : { toStatus: 'PENDING_REVIEW', note: 'ثبت سفارش' },
          },
        },
      });
      for (const it of cartFull.items) {
        await this.core.reserveStock(tx, it.variantId, it.quantity, created.id, env.RESERVATION_TTL_MINUTES);
      }
      if (cartFull.coupon) {
        // Atomic redemption: conditional increment guards the usage cap under concurrency.
        const updated = await tx.coupon.updateMany({
          where: {
            id: cartFull.coupon.id,
            ...(cartFull.coupon.maxUses != null ? { usedCount: { lt: cartFull.coupon.maxUses } } : {}),
          },
          data: { usedCount: { increment: 1 } },
        });
        if (updated.count === 0) throw new AppError('COUPON_USAGE_LIMIT', 'ظرفیت استفاده از کد تخفیف تکمیل شده است', HttpStatus.CONFLICT);
        await tx.couponRedemption.create({
          data: { couponId: cartFull.coupon.id, userId: input.userId, orderId: created.id, amount: totals.discountTotal },
        });
      }
      await tx.cart.update({ where: { id: cart.id }, data: { status: 'CONVERTED' } });
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      if (paymentMethod === 'WALLET') {
        // Atomic debit in the order transaction: insufficient balance throws
        // WALLET_INSUFFICIENT_BALANCE and rolls back order/stock/coupon too.
        const debit = await this.wallet.debitInTx(tx, {
          userId: input.userId, amount: totals.total,
          orderId: created.id, orderNumber: created.number,
        });
        await tx.payment.create({
          data: {
            orderId: created.id, gateway: 'WALLET', amount: totals.total,
            status: 'PAID', paidAt: new Date(), refId: debit.transactionId,
            idempotencyKey: input.idempotencyKey ? `${input.idempotencyKey}:payment` : undefined,
          },
        });
        // Paid immediately: convert reservations into real stock deductions,
        // exactly like the gateway callback does.
        await this.core.releaseReservations(tx, created.id, 'CONVERTED');
        for (const it of cartFull.items) {
          await this.core.moveStock(tx, {
            variantId: it.variantId, delta: -it.quantity, reason: 'ONLINE_ORDER',
            refType: 'ORDER', refId: created.id,
          });
          await tx.product.update({
            where: { id: it.variant.productId }, data: { salesCount: { increment: it.quantity } },
          });
        }
        return { ...created, walletBalanceAfter: debit.balanceAfter };
      }
      return created;
    });
    if (paymentMethod === 'WALLET') {
      const paid = await this.prisma.order.findUnique({ where: { id: order.id }, include: { items: true, user: true } });
      await this.jobs.enqueue('sms', {
        mobile: paid?.user.mobile ?? '', templateKey: 'order-paid',
        vars: { orderNumber: order.number, name: paid?.user.fullName ?? '' },
      }).catch(() => undefined);
      await this.core.notifyAdmins('ORDER_PAID', 'سفارش پرداخت شد', `سفارش ${order.number} (کیف پول)`, `/admin/orders/${order.id}`);
      return {
        order: presentOrder(paid ?? order), orderCode: order.number, total: Number(order.total),
        payment: { method: 'WALLET', status: 'PAID', redirectUrl: null },
        wallet: { balance: Number((order as { walletBalanceAfter?: bigint }).walletBalanceAfter ?? 0n) },
      };
    }
    return this.orderWithPayment(order.id, input.idempotencyKey ? `${input.idempotencyKey}:payment` : undefined);
  }

  async orderWithPayment(orderId: string, paymentIdempotencyKey?: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) throw err.notFound('سفارش');
    if (order.paymentStatus === 'PAID') return { order: presentOrder(order), payment: null };
    const payment = await this.initiatePayment(order.id, paymentIdempotencyKey);
    return { order: presentOrder(order), orderCode: order.number, total: Number(order.total), payment };
  }

  async initiatePayment(orderId: string, idempotencyKey?: string) {
    if (idempotencyKey) {
      const existing = await this.prisma.payment.findUnique({ where: { idempotencyKey } });
      if (existing && existing.authority) {
        const gateway = await this.payments.gateway();
        return {
          paymentId: existing.id, authority: existing.authority, amount: Number(existing.amount),
          redirectUrl: gateway.name === 'SANDBOX'
            ? `${loadEnv().PAYMENT_CALLBACK_URL}?Authority=${existing.authority}&Status=OK&paymentId=${existing.id}`
            : `https://${(gateway.sandbox ?? loadEnv().ZARINPAL_SANDBOX) ? 'sandbox' : 'payment'}.zarinpal.com/pg/StartPay/${existing.authority}`,
        };
      }
    }
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { user: true } });
    if (!order) throw err.notFound('سفارش');
    if (order.paymentStatus === 'PAID') throw err.conflict('ALREADY_PAID', 'این سفارش قبلاً پرداخت شده است');
    const gateway = await this.payments.gateway();
    const payment = await this.prisma.payment.create({
      data: { orderId, gateway: gateway.name, amount: order.total, status: 'INITIATED', idempotencyKey },
    });
    const callbackUrl = `${loadEnv().PAYMENT_CALLBACK_URL}${loadEnv().PAYMENT_CALLBACK_URL.includes('?') ? '&' : '?'}paymentId=${payment.id}`;
    const req = await gateway.request({
      amountToman: order.total,
      description: `پرداخت سفارش ${order.number} — الماس اخوان`,
      callbackUrl, mobile: order.user.mobile, email: order.user.email ?? undefined,
    });
    await this.prisma.payment.update({
      where: { id: payment.id }, data: { authority: req.authority, status: 'PENDING' },
    });
    return { paymentId: payment.id, authority: req.authority, redirectUrl: req.redirectUrl, amount: Number(order.total) };
  }

  /** Idempotent, amount-checked gateway callback. Safe to call repeatedly. */
  async paymentCallback(input: { paymentId?: string; authority?: string; status?: string }) {
    const payment = input.paymentId
      ? await this.prisma.payment.findUnique({ where: { id: input.paymentId }, include: { order: { include: { items: true, user: true } } } })
      : input.authority
        ? await this.prisma.payment.findUnique({ where: { authority: input.authority }, include: { order: { include: { items: true, user: true } } } })
        : null;
    if (!payment) throw err.notFound('پرداخت');
    const order = payment.order;
    if (payment.status === 'PAID' || order.paymentStatus === 'PAID') {
      return { ok: true, alreadyVerified: true, orderCode: order.number, refId: payment.refId, status: order.status };
    }
    if (input.status && !['OK', 'ok'].includes(input.status)) {
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
      return { ok: false, orderCode: order.number, status: order.status };
    }
    if (!payment.authority) throw err.validation('شناسه پرداخت (authority) وجود ندارد');
    if (input.authority && input.authority !== payment.authority) {
      return { ok: false, orderCode: order.number, status: order.status };
    }
    const gateway = await this.payments.gateway();
    const verified = await gateway.verify({ authority: payment.authority, amountToman: payment.amount });
    if (!verified.ok) {
      await this.prisma.payment.update({
        where: { id: payment.id }, data: { status: 'FAILED', rawResponse: verified.raw as Prisma.InputJsonValue },
      });
      return { ok: false, orderCode: order.number, status: order.status };
    }
    // Amount check: verified amount is the amount we sent; refuse if order total drifted.
    if (payment.amount !== order.total) {
      throw new AppError('PRICE_MISMATCH', 'مبلغ پرداخت با مبلغ سفارش مطابقت ندارد', HttpStatus.CONFLICT);
    }
    await this.prisma.$transaction(async (tx) => {
      const fresh = await tx.payment.findUnique({ where: { id: payment.id } });
      if (fresh?.status === 'PAID') return; // concurrent callback already applied
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'PAID', refId: verified.refId, paidAt: new Date(), rawResponse: verified.raw as Prisma.InputJsonValue },
      });
      await tx.order.update({ where: { id: order.id }, data: { status: 'PAID', paymentStatus: 'PAID' } });
      await tx.orderStatusHistory.create({
        data: { orderId: order.id, fromStatus: order.status, toStatus: 'PAID', note: `پرداخت موفق — کد پیگیری ${verified.refId ?? ''}` },
      });
      // Convert reservation into a real stock deduction via kardex movements.
      await this.core.releaseReservations(tx, order.id, 'CONVERTED');
      for (const item of order.items) {
        if (!item.variantId) continue;
        await this.core.moveStock(tx, {
          variantId: item.variantId, delta: -item.quantity, reason: 'ONLINE_ORDER',
          refType: 'ORDER', refId: order.id,
        });
        if (item.productId) {
          await tx.product.update({ where: { id: item.productId }, data: { salesCount: { increment: item.quantity } } });
        }
      }
    });
    await this.jobs.enqueue('sms', {
      mobile: order.user.mobile, templateKey: 'order-paid', vars: { orderNumber: order.number, name: order.user.fullName },
    }).catch(() => undefined);
    await this.core.notifyAdmins('ORDER_PAID', 'سفارش پرداخت شد', `سفارش ${order.number}`, `/admin/orders/${order.id}`);
    return { ok: true, alreadyVerified: false, orderCode: order.number, refId: verified.refId, status: 'PAID' };
  }

  /** Guest checkout completion: OTP already verified by caller; account created/linked here. */
  async guestComplete(input: {
    fullName: string; mobile: string; code: string; guestToken?: string;
    shippingMethodId: string; address: AddressInput; note?: string; idempotencyKey?: string;
  }) {
    await this.auth.verifyOtp(input.mobile, input.code, 'GUEST_CHECKOUT').catch(async (e: unknown) => {
      // Accept a CUSTOMER_LOGIN/REGISTER code too — the UI may have requested either purpose.
      if ((e as { code?: string }).code === 'OTP_INVALID') {
        await this.auth.verifyOtp(input.mobile, input.code, 'CUSTOMER_LOGIN');
      } else throw e;
    });
    const mobile = normalizeMobile(input.mobile) as string;
    const user = await this.auth.ensureCustomer(mobile, input.fullName);
    if (input.guestToken) await this.mergeGuestCart(user.id, input.guestToken);
    const result = await this.checkout({
      userId: user.id, shippingMethodId: input.shippingMethodId,
      address: input.address, note: input.note, idempotencyKey: input.idempotencyKey,
    });
    const tokens = await this.auth.issueTokens(user);
    return { ...result, tokens, user: tokens.user };
  }

  async trackOrder(number: string, rawMobile: string) {
    const mobile = normalizeMobile(rawMobile);
    if (!mobile) throw err.validation('شماره موبایل معتبر نیست');
    const normalizedNumber = number.trim().startsWith('#') ? number.trim() : `#${number.trim()}`;
    const order = await this.prisma.order.findFirst({
      where: { OR: [{ number: normalizedNumber }, { number: number.trim() }], user: { mobile }, deletedAt: null },
      include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
    });
    // Same response whether the order does not exist or the mobile does not match.
    if (!order) throw err.notFound('سفارش با این شماره و موبایل یافت نشد');
    return {
      ...presentOrder(order),
      history: order.history,
      timeline: order.history.map((h) => ({ status: h.toStatus, at: h.createdAt, note: h.note })),
    };
  }

  // Only a delivered (or pickup-completed) order makes a verified buyer:
  // paid/shipped alone is not proof the customer received the product.
  static readonly REVIEWABLE_ORDER_STATUSES = ['DELIVERED', 'COMPLETED'] as const;

  private async resolveProduct(idOrSlug: string) {
    // Live frontend identifies products by slug; admin/API callers by id.
    return this.prisma.product.findFirst({
      where: { deletedAt: null, OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    });
  }

  async reviewEligibility(userId: string | null, productIdOrSlug: string) {
    const product = await this.resolveProduct(productIdOrSlug);
    if (!product) throw err.notFound('محصول');
    if (!userId) return { canReview: false, reason: 'NOT_LOGGED_IN' as const, productId: product.id };
    const existing = await this.prisma.review.findFirst({
      where: { productId: product.id, userId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (existing) return { canReview: false, reason: 'ALREADY_REVIEWED' as const, productId: product.id };
    const bought = await this.prisma.orderItem.findFirst({
      where: {
        productId: product.id,
        order: { userId, status: { in: [...CommerceService.REVIEWABLE_ORDER_STATUSES] } },
      },
      select: { orderId: true },
    });
    return bought
      ? { canReview: true, reason: 'VERIFIED_BUYER' as const, productId: product.id }
      : { canReview: false, reason: 'NOT_PURCHASED' as const, productId: product.id };
  }

  async createReview(userId: string, productIdOrSlug: string, input: { rating: number; title?: string; body: string }) {
    const product = await this.resolveProduct(productIdOrSlug);
    if (!product) throw err.notFound('محصول');
    const productId = product.id;
    const eligibility = await this.reviewEligibility(userId, productId);
    if (eligibility.reason === 'ALREADY_REVIEWED') {
      throw new AppError('REVIEW_ALREADY_EXISTS', 'شما قبلاً برای این محصول نظر ثبت کرده‌اید', HttpStatus.CONFLICT);
    }
    if (!eligibility.canReview) {
      throw new AppError('REVIEW_NOT_VERIFIED_BUYER', 'فقط خریداران این محصول می‌توانند نظر ثبت کنند', HttpStatus.FORBIDDEN);
    }
    const bought = await this.prisma.orderItem.findFirst({
      where: {
        productId,
        order: { userId, status: { in: [...CommerceService.REVIEWABLE_ORDER_STATUSES] } },
      },
      include: { order: true },
    });
    const review = await this.prisma.review.create({
      data: { productId, userId, orderId: bought?.orderId, rating: input.rating, title: input.title, body: normalizeText(input.body), status: 'PENDING' },
    });
    await this.core.notifyAdmins('REVIEW', 'نظر جدید برای تأیید', product.name, '/admin/reviews');
    return review;
  }

  async moderateReview(reviewId: string, status: 'APPROVED' | 'REJECTED' | 'PENDING', actorId: string) {
    const review = await this.prisma.review.findUnique({ where: { id: reviewId } });
    if (!review) throw err.notFound('نظر');
    const updated = await this.prisma.review.update({ where: { id: reviewId }, data: { status } });
    const all = await this.prisma.review.findMany({ where: { productId: review.productId, deletedAt: null } });
    const rating = recalcRating(all);
    await this.prisma.product.update({ where: { id: review.productId }, data: rating });
    await this.core.audit(actorId, 'reviews.moderate', 'Review', reviewId, { status });
    return { ...updated, productRating: rating };
  }

  hashForIdempotency(payload: unknown): string {
    return sha256(JSON.stringify(payload ?? {}));
  }
}

export function presentOrder(order: {
  id: string; number: string; status: string; paymentStatus: string;
  subtotal: bigint; discountTotal: bigint; shippingCost: bigint; total: bigint;
  shippingNameSnapshot: string | null; shippingIsPickupSnapshot?: boolean;
  paymentMethod: string; addressSnapshot: unknown;
  note: string | null; createdAt: Date; updatedAt: Date;
  items?: Array<{ id: string; nameSnapshot: string; weightKg: number; unitPrice: bigint; quantity: number; lineTotal: bigint; productId: string | null; variantId: string | null }>;
  user?: { id: string; fullName: string; mobile: string };
}) {
  return {
    id: order.id, number: order.number, code: order.number,
    status: order.status, paymentStatus: order.paymentStatus,
    subtotal: Number(order.subtotal), discountTotal: Number(order.discountTotal), discount: Number(order.discountTotal),
    shippingCost: Number(order.shippingCost), shipping_cost: Number(order.shippingCost),
    total: Number(order.total),
    shippingMethod: order.shippingNameSnapshot, shippingMethodName: order.shippingNameSnapshot,
    isPickup: order.shippingIsPickupSnapshot ?? false, shippingIsPickup: order.shippingIsPickupSnapshot ?? false,
    paymentMethod: order.paymentMethod, addressSnapshot: order.addressSnapshot, note: order.note,
    customer: order.user ? { id: order.user.id, fullName: order.user.fullName, mobile: order.user.mobile } : undefined,
    customerName: order.user?.fullName, customerMobile: order.user?.mobile,
    items: (order.items ?? []).map((it) => ({
      id: it.id, productId: it.productId, variantId: it.variantId, title: it.nameSnapshot, name: it.nameSnapshot,
      weightKg: it.weightKg, unitPrice: Number(it.unitPrice), quantity: it.quantity, lineTotal: Number(it.lineTotal),
    })),
    createdAt: order.createdAt, updatedAt: order.updatedAt,
  };
}
