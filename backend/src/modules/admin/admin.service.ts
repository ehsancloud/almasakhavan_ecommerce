import { Injectable, Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CoreService } from '../core/core.service';
import { growthPercent, sanitizeBlogHtml, readingMinutes, variantLabel } from '../../common/domain';
import { groupByJalali, jalaliKey, startOfDayTehran } from '../../common/jalali';
import { err } from '../../common/errors';
import { slugify, normalizeText } from '../../common/normalize';
import { presentOrder } from '../commerce/commerce.service';
import { WalletService } from '../commerce/wallet.service';
import { PaymentService } from '../core/adapters';
import { buildXlsx, printableHtml } from '../core/export';
import { pageMeta, parseListQuery, dateRangeWhere } from '../../common/pagination';
import { StorageService } from '../core/storage';
import {
  MAX_PRODUCT_IMAGES, compareProductImages, normalizeCreateImages, normalizeProductImageInput,
  validateProductImageUrl,
  type ProductImageInput,
} from './product-images';
import type { AuthUser } from '../../common/auth';
import { HARDCODED_CATEGORIES, isHardcodedCategorySlug, normalizeCategorySlug } from '../../common/categories';

function rangeDays(range: string): number {
  return { '7d': 7, '30d': 30, '1m': 30, '6m': 183, '1y': 365 }[range] ?? 30;
}

/**
 * Test-data (deep-test) exclusion for admin/POS read surfaces.
 * Ledger/order rows are never deleted; they are only hidden from kardex,
 * recent-orders, order lists and dashboard/report aggregates when they
 * carry a test marker: DEEPTEST / deep-test in a note, product name/SKU or
 * customer/party name, a soft-deleted (or DELETED-status) customer/party,
 * or a movement ref pointing at such an order/invoice/purchase (incl.
 * soft-deleted, e.g. canceled test invoices). Real canceled orders /
 * invoices for live customers stay visible.
 */
const TEST_MARKERS = ['deeptest', 'deep-test', 'deep_test', 'deep test'] as const;

/** AND-guards: nullable text field must not contain a test marker (null-safe). */
function nonTestTextGuards<T extends Record<string, unknown>>(field: string): T[] {
  return TEST_MARKERS.map((marker) => ({
    OR: [{ [field]: null }, { NOT: { [field]: { contains: marker, mode: 'insensitive' } } }],
  })) as unknown as T[];
}

/** AND-guards for a non-nullable text field. */
function nonTestNameGuards<T extends Record<string, unknown>>(field: string): T[] {
  return TEST_MARKERS.map((marker) => ({
    NOT: { [field]: { contains: marker, mode: 'insensitive' } },
  })) as unknown as T[];
}

@Injectable()
export class AdminService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CoreService) private readonly core: CoreService,
    // Optional so existing unit tests constructing AdminService manually keep working.
    @Inject(WalletService) wallet?: WalletService,
    @Inject(StorageService) storage?: StorageService,
  ) {
    this.wallet = wallet ?? new WalletService(prisma, new PaymentService(prisma));
    this.storage = storage ?? new StorageService();
  }
  private readonly wallet: WalletService;
  private readonly storage: StorageService;

  /** Ids of soft-deleted / DELETED / DEEPTEST-named users (test customers). */
  private async testUserIds(): Promise<string[]> {
    const users = await this.prisma.user.findMany({
      where: {
        OR: [
          { deletedAt: { not: null } },
          { status: 'DELETED' },
          ...TEST_MARKERS.map((marker) => ({ fullName: { contains: marker, mode: 'insensitive' as const } })),
        ],
      },
      select: { id: true },
    });
    return users.map((u) => u.id);
  }

  /** Order where-fragment excluding test orders (see TEST_MARKERS note). */
  private async nonTestOrderWhere(): Promise<Prisma.OrderWhereInput> {
    return {
      userId: { notIn: await this.testUserIds() },
      AND: nonTestTextGuards<Prisma.OrderWhereInput>('note'),
    };
  }

  /** Movement refIds (order/invoice/purchase) that belong to test data. */
  private async testMovementRefIds(): Promise<string[]> {
    const [testUsers, parties] = await Promise.all([
      this.testUserIds(),
      this.prisma.party.findMany({
        where: {
          OR: [
            { deletedAt: { not: null } },
            ...TEST_MARKERS.map((marker) => ({ name: { contains: marker, mode: 'insensitive' as const } })),
          ],
        },
        select: { id: true },
      }),
    ]);
    const testParties = parties.map((party) => party.id);
    const markerOr = (field: string) =>
      TEST_MARKERS.map((marker) => ({ [field]: { contains: marker, mode: 'insensitive' as const } }));
    const [orders, invoices, purchases] = await Promise.all([
      this.prisma.order.findMany({
        where: { OR: [{ deletedAt: { not: null } }, { userId: { in: testUsers } }, ...markerOr('note')] },
        select: { id: true },
      }),
      this.prisma.salesInvoice.findMany({
        where: { OR: [{ deletedAt: { not: null } }, { partyId: { in: testParties } }, ...markerOr('internalNote')] },
        select: { id: true },
      }),
      this.prisma.purchase.findMany({
        where: { OR: [{ deletedAt: { not: null } }, { supplierId: { in: testParties } }, ...markerOr('note')] },
        select: { id: true },
      }),
    ]);
    return [...orders, ...invoices, ...purchases].map((row) => row.id);
  }

  /** Kardex where: live variant/product, no test markers, no test refs. */
  private async kardexWhere(
    variantExtra: Prisma.ProductVariantWhereInput = {},
  ): Promise<Prisma.StockMovementWhereInput> {
    return {
      variant: {
        deletedAt: null,
        AND: nonTestNameGuards<Prisma.ProductVariantWhereInput>('sku'),
        product: {
          deletedAt: null,
          AND: nonTestNameGuards<Prisma.ProductWhereInput>('name'),
        },
        ...variantExtra,
      },
      AND: [
        ...nonTestTextGuards<Prisma.StockMovementWhereInput>('note'),
        { OR: [{ refId: null }, { refId: { notIn: await this.testMovementRefIds() } }] },
      ],
    };
  }

  async dashboardSummary() {
    const now = new Date();
    const startToday = startOfDayTehran(now);
    const start30 = new Date(now.getTime() - 30 * 86400_000);
    const startPrev30 = new Date(now.getTime() - 60 * 86400_000);
    // Paid-only everywhere: a canceled/refunded order keeps paymentStatus=PAID
    // in the DB, so it must be excluded explicitly or totals inflate.
    const nonTest = await this.nonTestOrderWhere();
    const paidWhere = {
      paymentStatus: 'PAID' as const, deletedAt: null,
      status: { notIn: ['CANCELED', 'REFUNDED'] as Array<'CANCELED' | 'REFUNDED'> },
      ...nonTest,
    };
    // Customer definition (dashboard + reports): type=CUSTOMER, not
    // soft-deleted, status != DELETED (BLOCKED still counts as a customer).
    // newCustomers30d = that set created in the last 30d; totalCustomers =
    // the whole set. Deleted/test accounts never inflate either number.
    const customerWhere = { type: 'CUSTOMER' as const, deletedAt: null, status: { not: 'DELETED' as const } };
    const [todaySales, sales30, salesPrev30, ordersToday, orders30, ordersPrev30, newCustomers30, newCustomersPrev30, totalCustomers, totalSalesAgg, pendingOrders, lowStock] =
      await Promise.all([
        this.prisma.order.aggregate({ where: { ...paidWhere, createdAt: { gte: startToday } }, _sum: { total: true }, _count: true }),
        this.prisma.order.aggregate({ where: { ...paidWhere, createdAt: { gte: start30 } }, _sum: { total: true }, _count: true }),
        this.prisma.order.aggregate({ where: { ...paidWhere, createdAt: { gte: startPrev30, lt: start30 } }, _sum: { total: true }, _count: true }),
        this.prisma.order.count({ where: { ...paidWhere, createdAt: { gte: startToday } } }),
        this.prisma.order.count({ where: { ...paidWhere, createdAt: { gte: start30 } } }),
        this.prisma.order.count({ where: { ...paidWhere, createdAt: { gte: startPrev30, lt: start30 } } }),
        this.prisma.user.count({ where: { ...customerWhere, createdAt: { gte: start30 } } }),
        this.prisma.user.count({ where: { ...customerWhere, createdAt: { gte: startPrev30, lt: start30 } } }),
        this.prisma.user.count({ where: customerWhere }),
        this.prisma.order.aggregate({ where: paidWhere, _sum: { total: true }, _count: true }),
        this.prisma.order.count({ where: { deletedAt: null, status: 'PENDING_REVIEW', ...nonTest } }),
        this.prisma.productVariant.count({ where: { deletedAt: null, active: true, stock: { lte: 5 }, product: { deletedAt: null } } }),
      ]);
    const avgCart = sales30._count ? Number(sales30._sum.total ?? 0n) / sales30._count : 0;
    const avgPrev = salesPrev30._count ? Number(salesPrev30._sum.total ?? 0n) / salesPrev30._count : 0;
    return {
      todaySales: Number(todaySales._sum.total ?? 0n), todayOrders: ordersToday,
      sales30d: Number(sales30._sum.total ?? 0n),
      salesGrowthPercent: growthPercent(Number(sales30._sum.total ?? 0n), Number(salesPrev30._sum.total ?? 0n)),
      orders30d: orders30, ordersGrowthPercent: growthPercent(orders30, ordersPrev30),
      averageCart: Math.round(avgCart), averageCartGrowthPercent: growthPercent(avgCart, avgPrev),
      newCustomers30d: newCustomers30, newCustomersGrowthPercent: growthPercent(newCustomers30, newCustomersPrev30),
      totalCustomers,
      totalSales: Number(totalSalesAgg._sum.total ?? 0n), totalOrders: totalSalesAgg._count,
      pendingOrders, lowStockVariants: lowStock,
      definitions: {
        todaySales: 'paid non-canceled orders, Tehran calendar day, sum of order.total',
        sales30d: 'paid non-canceled orders, last 30 days, sum of order.total',
        totalSales: 'paid non-canceled orders, all time, sum of order.total',
        newCustomers30d: 'non-deleted customers created in the last 30 days',
        totalCustomers: 'all non-deleted customers (ACTIVE + BLOCKED)',
      },
    };
  }

  async salesChart(range = '30d') {
    const days = rangeDays(range);
    const from = new Date(Date.now() - days * 86400_000);
    const orders = await this.prisma.order.findMany({
      where: { paymentStatus: 'PAID', deletedAt: null, status: { notIn: ['CANCELED', 'REFUNDED'] }, createdAt: { gte: from }, ...(await this.nonTestOrderWhere()) },
      select: { createdAt: true, total: true },
    });
    const granularity = days <= 31 ? 'day' : 'month';
    const grouped = groupByJalali(
      orders.map((o) => ({ date: o.createdAt, total: Number(o.total) })),
      granularity as 'day' | 'month',
      (r) => r.total,
    );
    return { range, granularity, points: grouped.map((g) => ({ period: g.period, label: g.period, sales: g.total, orders: g.count })) };
  }

  async recentOrders(limit = 10) {
    const orders = await this.prisma.order.findMany({
      where: { deletedAt: null, ...(await this.nonTestOrderWhere()) }, include: { items: true, user: { select: { id: true, fullName: true, mobile: true } } },
      orderBy: { createdAt: 'desc' }, take: Math.min(50, limit),
    });
    return orders.map(presentOrder);
  }

  async recentActivities(limit = 20) {
    return this.prisma.auditLog.findMany({
      include: { actor: { select: { id: true, fullName: true } } },
      orderBy: { createdAt: 'desc' }, take: Math.min(100, limit),
    });
  }

  async topProducts(limit = 10, range: Prisma.OrderWhereInput = {}) {
    // Revenue/quantity from real order items of paid, non-canceled orders only.
    const orderWhere: Prisma.OrderWhereInput = {
      paymentStatus: 'PAID', deletedAt: null,
      status: { notIn: ['CANCELED', 'REFUNDED'] }, ...range,
      ...(await this.nonTestOrderWhere()),
    };
    const [grouped, allItems] = await Promise.all([
      this.prisma.orderItem.groupBy({
        by: ['productId'],
        where: { order: orderWhere },
        _sum: { quantity: true, lineTotal: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: Math.min(500, limit),
      }),
      this.prisma.orderItem.aggregate({ where: { order: orderWhere }, _sum: { lineTotal: true } }),
    ]);
    const totalRevenue = Number(allItems._sum.lineTotal ?? 0n);
    const products = await this.prisma.product.findMany({
      where: { id: { in: grouped.map((g) => g.productId).filter((id): id is string => Boolean(id)) } },
      select: { id: true, name: true, slug: true, deletedAt: true },
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    return grouped.map((g) => ({
      productId: g.productId,
      name: (g.productId ? byId.get(g.productId)?.name : undefined) ?? 'محصول حذف‌شده',
      title: (g.productId ? byId.get(g.productId)?.name : undefined) ?? 'محصول حذف‌شده',
      slug: g.productId ? byId.get(g.productId)?.slug ?? null : null,
      quantity: g._sum.quantity ?? 0, revenue: Number(g._sum.lineTotal ?? 0n),
      // Deleted products keep their paid history so shares reconcile to the
      // paid total; the flag lets the UI label them instead of hiding revenue.
      productDeleted: Boolean(g.productId && byId.get(g.productId)?.deletedAt),
      sharePercent: totalRevenue ? Math.round((Number(g._sum.lineTotal ?? 0n) / totalRevenue) * 1000) / 10 : 0,
    }));
  }

  async reports(query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where: Prisma.OrderWhereInput = { paymentStatus: 'PAID', deletedAt: null, status: { notIn: ['CANCELED', 'REFUNDED'] }, ...dateRangeWhere(q), ...(await this.nonTestOrderWhere()) };
    const customerWhere = { type: 'CUSTOMER' as const, deletedAt: null, status: { not: 'DELETED' as const } };
    const [agg, orderCount, newCustomers, totalCustomers, top] = await Promise.all([
      this.prisma.order.aggregate({ where, _sum: { total: true, subtotal: true, discountTotal: true, shippingCost: true } }),
      this.prisma.order.count({ where }),
      this.prisma.user.count({ where: { ...customerWhere, ...dateRangeWhere(q) } }),
      this.prisma.user.count({ where: customerWhere }),
      // All products (not a top-N slice) so productSales reconciles.
      this.topProducts(500, dateRangeWhere(q)),
    ]);
    const orders = await this.prisma.order.findMany({ where, select: { createdAt: true, total: true } });
    return {
      salesTotal: Number(agg._sum.total ?? 0n),
      subtotal: Number(agg._sum.subtotal ?? 0n),
      discountTotal: Number(agg._sum.discountTotal ?? 0n),
      shippingTotal: Number(agg._sum.shippingCost ?? 0n),
      orderCount,
      averageCart: orderCount ? Math.round(Number(agg._sum.total ?? 0n) / orderCount) : 0,
      newCustomers,
      totalCustomers,
      // Sum of paid order-item lineTotals in range; sharePercent in
      // productSales is revenue / productSalesTotal. Reconciliation:
      // salesTotal = productSalesTotal - discountTotal + shippingTotal
      // (when subtotal = sum of lineTotals, as checkout writes it).
      productSalesTotal: top.reduce((a, r) => a + r.revenue, 0),
      productSalesQuantity: top.reduce((a, r) => a + r.quantity, 0),
      productSales: top,
      definitions: {
        salesTotal: 'paid non-canceled orders in range, sum of order.total (incl. shipping, after discount)',
        productSales: 'all products from paid non-canceled orders in range, revenue = sum of item lineTotal',
        sharePercent: 'product revenue / productSalesTotal',
        newCustomers: 'non-deleted customers created in range',
        totalCustomers: 'all non-deleted customers (ACTIVE + BLOCKED)',
      },
      jalaliMonthly: groupByJalali(orders.map((o) => ({ date: o.createdAt, total: Number(o.total) })), 'month', (r) => r.total),
    };
  }

  async reportsXlsx(query: Record<string, unknown>): Promise<Buffer> {
    const report = await this.reports(query);
    return buildXlsx('گزارش فروش', [
      { header: 'محصول', key: 'name', width: 36 }, { header: 'تعداد', key: 'quantity' },
      { header: 'درآمد (تومان)', key: 'revenue' }, { header: 'سهم ٪', key: 'sharePercent' },
    ], report.productSales as unknown as Array<Record<string, unknown>>);
  }

  // ----- Orders (admin can edit everything; audit + totals + stock in transaction) -----
  async listOrders(query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const nonTest = await this.nonTestOrderWhere();
    const where: Prisma.OrderWhereInput = {
      deletedAt: null, ...dateRangeWhere(q),
      ...(q.status ? { status: q.status as Prisma.EnumOrderStatusFilter['equals'] } : {}),
      userId: nonTest.userId,
      AND: [
        ...(nonTest.AND as Prisma.OrderWhereInput[]),
        ...(q.q ? [{
          OR: [
            { number: { contains: q.q } },
            { user: { fullName: { contains: q.q, mode: 'insensitive' as const } } },
            { user: { mobile: { contains: q.q } } },
          ],
        }] : []),
      ],
    };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where, include: { items: true, user: { select: { id: true, fullName: true, mobile: true } } },
        orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items: items.map(presentOrder), meta: pageMeta(q.page, q.limit, total) };
  }

  async orderDetail(idOrCode: string) {
    const order = await this.prisma.order.findFirst({
      where: { deletedAt: null, OR: [{ id: idOrCode }, { number: idOrCode }, { number: `#${idOrCode}` }] },
      include: {
        items: true, history: { orderBy: { createdAt: 'asc' } }, payments: true,
        user: { select: { id: true, fullName: true, mobile: true, email: true } }, coupon: true, shippingMethod: true,
      },
    });
    if (!order) throw err.notFound('سفارش');
    return { ...presentOrder(order), history: order.history, payments: order.payments, coupon: order.coupon };
  }

  async updateOrderStatus(idOrCode: string, status: string, note: string | undefined, actor: AuthUser) {
    const order = await this.prisma.order.findFirst({
      where: { OR: [{ id: idOrCode }, { number: idOrCode }, { number: `#${idOrCode}` }] },
      include: { items: true, user: true },
    });
    if (!order) throw err.notFound('سفارش');
    const valid = ['PENDING_REVIEW', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELED', 'REFUNDED'];
    if (!valid.includes(status)) throw err.validation('وضعیت سفارش معتبر نیست');
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.order.update({
        where: { id: order.id },
        data: {
          status: status as Prisma.OrderUpdateInput['status'],
          paymentStatus: status === 'PAID' ? 'PAID' : status === 'REFUNDED' ? 'REFUNDED' : undefined,
        },
        include: { items: true, user: { select: { id: true, fullName: true, mobile: true } } },
      });
      await tx.orderStatusHistory.create({
        data: { orderId: order.id, fromStatus: order.status, toStatus: status as never, note, actorId: actor.id },
      });
      if ((status === 'CANCELED' || status === 'REFUNDED') && order.status !== status) {
        // Wallet-paid order: credit the amount back to the customer's wallet
        // in the same transaction (idempotent via the REFUND ledger entry).
        const refunded = await this.wallet.refundOrderInTx(tx, {
          userId: order.userId, orderId: order.id, orderNumber: order.number, actorId: actor.id,
        });
        if (refunded !== null) {
          await tx.order.update({ where: { id: order.id }, data: { paymentStatus: 'REFUNDED' } });
          row.paymentStatus = 'REFUNDED';
          await tx.payment.updateMany({
            where: { orderId: order.id, gateway: 'WALLET', status: 'PAID' },
            data: { status: 'REFUNDED' },
          });
        }
      }
      if (status === 'CANCELED' && order.status !== 'CANCELED') {
        await this.core.releaseReservations(tx, order.id, 'RELEASED');
        if (order.paymentStatus === 'PAID') {
          // paid order cancelled: return stock to warehouse via kardex and
          // unwind salesCount so best-sellers reflect real paid sales.
          for (const item of order.items) {
            if (item.productId) {
              await tx.product.updateMany({
                where: { id: item.productId, salesCount: { gte: item.quantity } },
                data: { salesCount: { decrement: item.quantity } },
              });
            }
            if (item.variantId) {
              await this.core.moveStock(tx, {
                variantId: item.variantId, delta: item.quantity, reason: 'CANCEL',
                refType: 'ORDER', refId: order.id, actorId: actor.id,
              });
            }
          }
        }
      }
      await this.core.audit(actor.id, 'orders.status', 'Order', order.id, { from: order.status, to: status }, undefined, tx);
      return row;
    });
    return presentOrder(updated);
  }

  async editOrder(idOrCode: string, body: Record<string, unknown>, actor: AuthUser) {
    const order = await this.prisma.order.findFirst({
      where: { OR: [{ id: idOrCode }, { number: idOrCode }, { number: `#${idOrCode}` }] },
      include: { items: true },
    });
    if (!order) throw err.notFound('سفارش');
    const updated = await this.prisma.$transaction(async (tx) => {
      const data: Prisma.OrderUpdateInput = {};
      if (typeof body.note === 'string') data.note = body.note;
      if (body.addressSnapshot && typeof body.addressSnapshot === 'object') {
        data.addressSnapshot = body.addressSnapshot as Prisma.InputJsonValue;
      }
      if (typeof body.shippingCost === 'number') {
        data.shippingCost = BigInt(Math.trunc(body.shippingCost));
        data.total = order.subtotal - order.discountTotal + BigInt(Math.trunc(body.shippingCost));
      }
      if (typeof body.discountTotal === 'number') {
        data.discountTotal = BigInt(Math.trunc(body.discountTotal));
        data.total = order.subtotal - BigInt(Math.trunc(body.discountTotal)) + order.shippingCost;
      }
      const row = await tx.order.update({
        where: { id: order.id }, data,
        include: { items: true, user: { select: { id: true, fullName: true, mobile: true } } },
      });
      await this.core.audit(actor.id, 'orders.update', 'Order', order.id, { keys: Object.keys(body) }, undefined, tx);
      return row;
    });
    return presentOrder(updated);
  }

  async orderPrintHtml(idOrCode: string): Promise<string> {
    const order = await this.orderDetail(idOrCode);
    const addr = (order.addressSnapshot ?? {}) as Record<string, string>;
    return printableHtml({
      title: 'سفارش', number: order.number, date: new Date(order.createdAt),
      storeName: await this.core.setting('storeName', 'الماس اخوان'),
      storePhone: await this.core.setting<string | undefined>('phone', undefined),
      storeAddress: await this.core.setting<string | undefined>('address', undefined),
      customerName: order.customerName, customerMobile: order.customerMobile,
      customerAddress: [addr.province, addr.city, addr.fullAddress, addr.postalCode].filter(Boolean).join('، '),
      items: order.items.map((i) => ({
        description: `${i.title} — ${i.weightKg} کیلوگرم`, quantity: i.quantity,
        unitPrice: BigInt(i.unitPrice), lineTotal: BigInt(i.lineTotal),
      })),
      subtotal: BigInt(order.subtotal), discount: BigInt(order.discountTotal),
      shipping: BigInt(order.shippingCost), total: BigInt(order.total),
    });
  }

  async ordersXlsx(query: Record<string, unknown>): Promise<Buffer> {
    const { items } = await this.listOrders({ ...query, page: '1', limit: '100' });
    return buildXlsx('سفارش‌ها', [
      { header: 'شماره', key: 'number' }, { header: 'مشتری', key: 'customerName', width: 24 },
      { header: 'موبایل', key: 'customerMobile' }, { header: 'وضعیت', key: 'status' },
      { header: 'جمع (تومان)', key: 'total' }, { header: 'تاریخ', key: 'createdAt' },
    ], items as unknown as Array<Record<string, unknown>>);
  }

  // ----- Products (variants edited together) -----
  /**
   * Categories are hardcoded (برنج، زعفران، چای، هل). Accept a hardcoded slug
   * (or a legacy variety slug, mapped to برنج) and ensure its DB row exists;
   * anything else is rejected. Existing legacy rows/products are untouched.
   */
  private async resolveHardcodedCategory(
    client: { category: { upsert: (args: never) => Promise<{ id: string }> } },
    raw: unknown,
  ): Promise<{ id: string }> {
    const value = String(raw ?? '');
    const slug = isHardcodedCategorySlug(value) ? value : normalizeCategorySlug(value);
    if (!slug) throw err.validation('دسته‌بندی محصول معتبر نیست؛ دسته‌بندی‌ها ثابت هستند: برنج، زعفران، چای، هل');
    const def = HARDCODED_CATEGORIES.find((c) => c.slug === slug)!;
    const sortOrder = HARDCODED_CATEGORIES.findIndex((c) => c.slug === slug);
    return client.category.upsert({
      where: { slug },
      create: { name: def.name, slug, sortOrder, status: 'ACTIVE' },
      update: { name: def.name, sortOrder, status: 'ACTIVE', deletedAt: null },
    } as never);
  }

  /**
   * Variant SKU is globally unique in the schema, including soft-deleted
   * rows. Without this check, reusing the SKU of a deleted product (the
   * normal test-and-recreate flow) died as an unhandled Prisma P2002 ->
   * HTTP 500, and the admin UI swallowed it as a fake success. Rules:
   * - SKU held by a live variant -> clear Persian 409 conflict.
   * - SKU held only by a soft-deleted variant/product -> release it by
   *   renaming the dead row (`<sku>#deleted-<id>`, history preserved),
   *   so the SKU can be reused immediately.
   * Runs inside the caller's transaction.
   */
  private async claimVariantSkus(
    tx: Prisma.TransactionClient,
    skus: string[],
    excludeVariantIds: string[] = [],
  ): Promise<void> {
    const wanted = [...new Set(skus.map((s) => s.trim()).filter(Boolean))];
    if (wanted.length !== skus.filter((s) => s.trim()).length) {
      throw err.validation('کد SKU واریانت‌ها نمی‌تواند تکراری باشد');
    }
    if (wanted.length === 0) return;
    const holders = await tx.productVariant.findMany({
      where: { sku: { in: wanted } },
      include: { product: { select: { deletedAt: true } } },
    });
    for (const holder of holders) {
      if (excludeVariantIds.includes(holder.id)) continue;
      const dead = Boolean(holder.deletedAt) || Boolean(holder.product?.deletedAt);
      if (!dead) {
        throw err.conflict(
          'SKU_DUPLICATE',
          `کد SKU «${holder.sku}» قبلاً برای محصول دیگری استفاده شده است؛ کد دیگری انتخاب کنید`,
        );
      }
      await tx.productVariant.update({
        where: { id: holder.id },
        data: { sku: `${holder.sku}#deleted-${holder.id}` },
      });
    }
  }

  /**
   * Same soft-delete trap as SKU, for the product slug: recreating slug
   * `test` after deleting it silently became `test-2`, so /products/test
   * 404'd. A dead holder releases the slug (`<slug>#deleted-<id>`); a
   * live holder keeps the usual `-2`, `-3` suffixing.
   */
  private async claimProductSlug(
    tx: Prisma.TransactionClient,
    desired: string,
    excludeProductId?: string,
  ): Promise<string> {
    const root = slugify(desired);
    for (let i = 1; i < 1000; i += 1) {
      const candidate = i === 1 ? root : `${root}-${i}`;
      const holder = await tx.product.findUnique({ where: { slug: candidate } });
      if (!holder || holder.id === excludeProductId) return candidate;
      if (holder.deletedAt) {
        await tx.product.update({
          where: { id: holder.id },
          data: { slug: `${candidate}#deleted-${holder.id}` },
        });
        return candidate;
      }
    }
    return `${root}-${Date.now()}`;
  }


  // ----- Product description / specs / variant fields (round 5) -----
  // The description tab is fully admin-customizable: longDescription
  // (multi-paragraph), descriptionImage, and ویژگی‌ها rows (ProductSpec).
  // Variant title is the authoritative display label; weightGrams is the
  // pack weight. Previously neither was stored — the form's «۵ کیلوگرم»
  // label was dropped and every pill re-derived «۱ کیلوگرم» from weightKg.

  private normalizeLongDescription(raw: unknown): string {
    if (raw === undefined || raw === null) return '';
    const text = String(raw);
    if (text.length > 20000) throw err.validation('توضیحات کامل محصول بیش از حد طولانی است');
    return text;
  }

  private normalizeDescriptionImage(raw: unknown): string | null {
    if (raw === undefined || raw === null || (typeof raw === 'string' && !raw.trim())) return null;
    return validateProductImageUrl(raw, 'descriptionImage');
  }

  private normalizeSpecs(raw: unknown): Array<{ key: string; value: string; sortOrder: number }> {
    if (!Array.isArray(raw)) throw err.validation('ویژگی‌های محصول معتبر نیست');
    if (raw.length > 30) throw err.validation('حداکثر ۳۰ ویژگی برای هر محصول مجاز است');
    const rows: Array<{ key: string; value: string; sortOrder: number }> = [];
    for (const entry of raw as Array<Record<string, unknown>>) {
      const key = String(entry?.key ?? '').trim();
      const value = String(entry?.value ?? '').trim();
      if (!key && !value) continue;
      if (!key || !value) throw err.validation('هر ویژگی باید عنوان و مقدار داشته باشد');
      if (key.length > 80 || value.length > 500) throw err.validation('ویژگی محصول بیش از حد طولانی است');
      rows.push({ key, value, sortOrder: rows.length });
    }
    return rows;
  }

  // سوالات متداول per product (ProductFaq): admin-manual Q/A rows,
  // replaced wholesale on save exactly like ویژگی‌ها. The model existed
  // since the start (seed writes two per seeded product) but update
  // ignored body.faqs and create stored them unvalidated, while the
  // storefront rendered hardcoded category FAQs — so admin had no way
  // to control the tab.
  private normalizeFaqs(raw: unknown): Array<{ question: string; answer: string; sortOrder: number }> {
    if (!Array.isArray(raw)) throw err.validation('سوالات متداول محصول معتبر نیست');
    if (raw.length > 20) throw err.validation('حداکثر ۲۰ سوال متداول برای هر محصول مجاز است');
    const rows: Array<{ question: string; answer: string; sortOrder: number }> = [];
    for (const entry of raw as Array<Record<string, unknown>>) {
      const question = String(entry?.question ?? '').trim();
      const answer = String(entry?.answer ?? '').trim();
      if (!question && !answer) continue;
      if (!question || !answer) throw err.validation('هر سوال متداول باید پرسش و پاسخ داشته باشد');
      if (question.length > 300 || answer.length > 2000) throw err.validation('سوال متداول محصول بیش از حد طولانی است');
      rows.push({ question, answer, sortOrder: rows.length });
    }
    return rows;
  }

  /** Variant write fields: title + grams authoritative, weightKg mirrored. */
  private variantWriteFields(v: Record<string, unknown>): { title: string | null; weightGrams: number; weightKg: number } {
    const rawGrams = v.weightGrams ?? v.weightValue;
    const grams = rawGrams !== undefined && rawGrams !== null && Number(rawGrams) > 0
      ? Math.round(Number(rawGrams))
      : Math.max(1, Math.round(Number(v.weightKg ?? 5))) * 1000;
    if (!Number.isFinite(grams) || grams <= 0 || grams > 1000000) {
      throw err.validation('وزن واریانت معتبر نیست');
    }
    const rawTitle = v.title ?? v.weightLabel;
    const title = rawTitle === undefined || rawTitle === null ? null : String(rawTitle).trim() || null;
    if (title && title.length > 80) throw err.validation('عنوان واریانت بیش از حد طولانی است');
    return { title, weightGrams: grams, weightKg: Math.max(1, Math.round(grams / 1000)) };
  }

  async createProduct(body: Record<string, unknown>, actor: AuthUser) {
    const name = normalizeText(String(body.name ?? body.title ?? ''));
    if (!name) throw err.validation('نام محصول الزامی است');
    const category = await this.resolveHardcodedCategory(this.prisma as never, body.categoryId ?? body.categorySlug);
    const desiredSlug = String(body.slug ?? name);
    const variants = Array.isArray(body.variants) && body.variants.length
      ? (body.variants as Array<Record<string, unknown>>)
      : [{ weightKg: Number(body.weightKg ?? 5), price: Number(body.price ?? 0), compareAtPrice: body.compareAtPrice, stock: Number(body.stock ?? 0) }];
    const variantSkus = variants.map((v) =>
      String(v.sku ?? `${slugify(desiredSlug)}-${Number(v.weightKg ?? 5)}kg`).trim());
    const product = await this.prisma.$transaction(async (tx) => {
      const slug = await this.claimProductSlug(tx, desiredSlug);
      await this.claimVariantSkus(tx, variantSkus);
      const created = await tx.product.create({
        data: {
          name, slug, description: String(body.description ?? ''),
          longDescription: this.normalizeLongDescription(body.longDescription ?? body.descriptionBody),
          descriptionImage: this.normalizeDescriptionImage(body.descriptionImage),
          categoryId: category.id,
          status: (body.status as never) ?? 'DRAFT',
          qualityGrade: (body.qualityGrade as never) ?? 'GRADE_1',
          badges: Array.isArray(body.badges) ? (body.badges as string[]) : [],
          saleUnit: String(body.saleUnit ?? 'bag'),
          manageStock: body.manageStock !== false,
          variants: {
            create: variants.map((v, i) => ({
              ...this.variantWriteFields(v),
              sku: variantSkus[i] as string,
              price: BigInt(Math.trunc(Number(v.price ?? 0))),
              compareAtPrice: v.compareAtPrice ? BigInt(Math.trunc(Number(v.compareAtPrice))) : null,
              stock: Number(v.stock ?? 0),
              lowStockThreshold: Number(v.lowStockThreshold ?? 5),
              active: v.active !== false, isDefault: Boolean(v.isDefault) || i === 0,
            })),
          },
          // Validated gallery (url/alt/max-count); dense sortOrder, first = primary.
          images: body.images !== undefined
            ? { create: normalizeCreateImages(body.images) }
            : undefined,
          specs: body.specs !== undefined || body.attributes !== undefined
            ? { create: this.normalizeSpecs(body.specs ?? body.attributes) }
            : undefined,
          faqs: body.faqs !== undefined
            ? { create: this.normalizeFaqs(body.faqs) }
            : undefined,
        },
        include: { variants: true, images: { orderBy: { sortOrder: 'asc' } }, category: true, specs: { orderBy: { sortOrder: 'asc' } }, faqs: { orderBy: { sortOrder: 'asc' } } },
      });
      // opening stock goes through the kardex like every other movement
      for (const variant of created.variants) {
        if (variant.stock !== 0) {
          await tx.stockMovement.create({
            data: { variantId: variant.id, delta: variant.stock, balanceAfter: variant.stock, reason: 'ADJUSTMENT', refType: 'OPENING', actorId: actor.id, note: 'موجودی اولیه' },
          });
        }
      }
      await this.core.audit(actor.id, 'products.create', 'Product', created.id, { name }, undefined, tx);
      return created;
    });
    return product;
  }

  async updateProduct(id: string, body: Record<string, unknown>, actor: AuthUser) {
    const existing = await this.prisma.product.findFirst({ where: { id, deletedAt: null }, include: { variants: true } });
    if (!existing) throw err.notFound('محصول');
    const product = await this.prisma.$transaction(async (tx) => {
      const data: Prisma.ProductUpdateInput = {};
      if (body.name || body.title) data.name = normalizeText(String(body.name ?? body.title));
      if (body.description !== undefined) data.description = String(body.description);
      if (body.longDescription !== undefined || body.descriptionBody !== undefined) {
        data.longDescription = this.normalizeLongDescription(body.longDescription ?? body.descriptionBody);
      }
      if (body.descriptionImage !== undefined) {
        data.descriptionImage = this.normalizeDescriptionImage(body.descriptionImage);
      }
      if (body.status) data.status = body.status as never;
      if (body.qualityGrade) data.qualityGrade = body.qualityGrade as never;
      if (Array.isArray(body.badges)) data.badges = body.badges as string[];
      if (body.manageStock !== undefined) data.manageStock = Boolean(body.manageStock);
      if (body.categoryId || body.categorySlug) {
        const category = await this.resolveHardcodedCategory(tx as never, body.categoryId ?? body.categorySlug);
        data.category = { connect: { id: category.id } };
      }
      if (body.slug && String(body.slug) !== existing.slug) {
        data.slug = await this.claimProductSlug(tx, String(body.slug), id);
      }
      await tx.product.update({ where: { id }, data });
      if (body.specs !== undefined || body.attributes !== undefined) {
        // ویژگی‌ها are replaced as a whole (add/remove/reorder in one save).
        const specs = this.normalizeSpecs(body.specs ?? body.attributes);
        await tx.productSpec.deleteMany({ where: { productId: id } });
        if (specs.length > 0) {
          await tx.productSpec.createMany({ data: specs.map((s) => ({ ...s, productId: id })) });
        }
      }
      if (body.faqs !== undefined) {
        // سوالات متداول are replaced as a whole (add/remove/reorder in
        // one save); an empty array clears the tab. Omitting the field
        // leaves existing FAQs untouched.
        const faqs = this.normalizeFaqs(body.faqs);
        await tx.productFaq.deleteMany({ where: { productId: id } });
        if (faqs.length > 0) {
          await tx.productFaq.createMany({ data: faqs.map((row) => ({ ...row, productId: id })) });
        }
      }
      if (Array.isArray(body.variants)) {
        // Same SKU rules as create: live duplicates -> 409, dead holders
        // release the SKU. This product's own variants are excluded.
        const incoming = body.variants as Array<Record<string, unknown>>;
        await this.claimVariantSkus(
          tx,
          incoming.map((v) => String(v.sku ?? '').trim()).filter(Boolean),
          existing.variants.map((v) => v.id),
        );
        for (const v of body.variants as Array<Record<string, unknown>>) {
          if (v.id) {
            const current = existing.variants.find((x) => x.id === v.id);
            await tx.productVariant.update({
              where: { id: String(v.id) },
              data: {
                ...(v.title !== undefined || v.weightLabel !== undefined
                  || v.weightGrams !== undefined || v.weightValue !== undefined
                  || v.weightKg !== undefined
                  ? this.variantWriteFields({
                      ...v,
                      // Keep the stored title when only weight changed.
                      title: v.title ?? v.weightLabel
                        ?? existing.variants.find((x) => x.id === v.id)?.title
                        ?? undefined,
                    })
                  : {}),
                sku: v.sku ? String(v.sku).trim() : undefined,
                price: v.price !== undefined ? BigInt(Math.trunc(Number(v.price))) : undefined,
                compareAtPrice: v.compareAtPrice === null ? null : v.compareAtPrice !== undefined ? BigInt(Math.trunc(Number(v.compareAtPrice))) : undefined,
                lowStockThreshold: v.lowStockThreshold !== undefined ? Number(v.lowStockThreshold) : undefined,
                active: v.active !== undefined ? Boolean(v.active) : undefined,
                isDefault: v.isDefault !== undefined ? Boolean(v.isDefault) : undefined,
              },
            });
            if (v.stock !== undefined && current && Number(v.stock) !== current.stock) {
              await this.core.moveStock(tx, {
                variantId: current.id, delta: Number(v.stock) - current.stock, reason: 'ADJUSTMENT',
                refType: 'ADMIN_EDIT', actorId: actor.id, note: 'اصلاح موجودی از فرم محصول',
              });
            }
          } else {
            const createdVariant = await tx.productVariant.create({
              data: {
                productId: id, ...this.variantWriteFields(v),
                sku: String(v.sku ?? `${existing.slug}-${Number(v.weightKg ?? 5)}kg-${Date.now()}`).trim(),
                price: BigInt(Math.trunc(Number(v.price ?? 0))),
                compareAtPrice: v.compareAtPrice ? BigInt(Math.trunc(Number(v.compareAtPrice))) : null,
                stock: 0, lowStockThreshold: Number(v.lowStockThreshold ?? 5), active: v.active !== false,
              },
            });
            if (Number(v.stock ?? 0) > 0) {
              await this.core.moveStock(tx, {
                variantId: createdVariant.id, delta: Number(v.stock), reason: 'ADJUSTMENT',
                refType: 'OPENING', actorId: actor.id,
              });
            }
          }
        }
      }
      await this.core.audit(actor.id, 'products.update', 'Product', id, { keys: Object.keys(body) }, undefined, tx);
      return tx.product.findUniqueOrThrow({
        where: { id },
        include: { variants: { where: { deletedAt: null } }, images: { orderBy: { sortOrder: 'asc' } }, category: true, specs: { orderBy: { sortOrder: 'asc' } }, faqs: { orderBy: { sortOrder: 'asc' } } },
      });
    });
    return product;
  }

  // ----- Product images (gallery; sortOrder 0 = primary) -----
  // NOTE: updateProduct deliberately ignores body.images — the gallery is
  // managed only through these methods, so a product PATCH can never wipe
  // or silently reorder images. Every mutation leaves sortOrder dense
  // (0..n-1), which also repairs legacy duplicates/gaps (e.g. rows created
  // when the schema default 0 was used for every image).

  private async requireProduct(tx: Prisma.TransactionClient, productId: string) {
    const product = await tx.product.findFirst({ where: { id: productId, deletedAt: null }, select: { id: true } });
    if (!product) throw err.notFound('محصول');
    return product;
  }

  /** Current gallery in canonical order (sortOrder, then createdAt/id). */
  private async gallery(tx: Prisma.TransactionClient, productId: string) {
    const rows = await tx.productImage.findMany({ where: { productId } });
    return rows.sort(compareProductImages);
  }

  /** Rewrite sortOrder as 0..n-1 in the given order (only changed rows). */
  private async reindexImages(tx: Prisma.TransactionClient, orderedIds: string[]) {
    for (const [index, imageId] of orderedIds.entries()) {
      await tx.productImage.updateMany({
        where: { id: imageId, sortOrder: { not: index } },
        data: { sortOrder: index },
      });
    }
  }

  async addProductImage(productId: string, input: ProductImageInput, actor: AuthUser) {
    const normalized = normalizeProductImageInput(input);
    return this.prisma.$transaction(async (tx) => {
      await this.requireProduct(tx, productId);
      const existing = await this.gallery(tx, productId);
      if (existing.length >= MAX_PRODUCT_IMAGES) {
        throw err.validation(`هر محصول حداکثر ${MAX_PRODUCT_IMAGES} تصویر می‌تواند داشته باشد`);
      }
      // Default appends after the current maximum (dense: index = count).
      // An explicit sortOrder inserts at that position, shifting the rest
      // down — sortOrder 0 therefore makes the new image primary.
      const position = normalized.sortOrder === undefined
        ? existing.length
        : Math.min(normalized.sortOrder, existing.length);
      const image = await tx.productImage.create({
        data: {
          productId, url: normalized.url, thumbUrl: normalized.thumbUrl,
          alt: normalized.alt, sortOrder: position,
        },
      });
      const orderedIds = existing.map((img) => img.id);
      orderedIds.splice(position, 0, image.id);
      await this.reindexImages(tx, orderedIds);
      await this.core.audit(actor.id, 'products.image.create', 'Product', productId, { imageId: image.id, sortOrder: position }, undefined, tx);
      return { ...image, sortOrder: position };
    });
  }

  /**
   * PATCH /admin/products/:id/images/order — imageIds must be exactly the
   * product's current image ids (no duplicates, missing, or foreign ids);
   * sortOrder becomes the array index, so imageIds[0] is the primary image.
   */
  async reorderProductImages(productId: string, imageIds: string[], actor: AuthUser) {
    if (!Array.isArray(imageIds) || imageIds.some((id) => typeof id !== 'string' || !id)) {
      throw err.validation('فهرست ترتیب تصاویر معتبر نیست');
    }
    if (new Set(imageIds).size !== imageIds.length) {
      throw err.validation('تصویر تکراری در فهرست ترتیب وجود دارد');
    }
    return this.prisma.$transaction(async (tx) => {
      await this.requireProduct(tx, productId);
      const existing = await this.gallery(tx, productId);
      const existingIds = new Set(existing.map((img) => img.id));
      if (imageIds.length !== existing.length || imageIds.some((id) => !existingIds.has(id))) {
        throw err.validation('فهرست ترتیب باید شامل همه تصاویر همین محصول باشد');
      }
      await this.reindexImages(tx, imageIds);
      await this.core.audit(actor.id, 'products.image.reorder', 'Product', productId, { imageIds }, undefined, tx);
      const images = await this.gallery(tx, productId);
      return { productId, images, image: images[0]?.url ?? null, gallery: images.map((img) => img.url) };
    });
  }

  async deleteProductImage(productId: string, imageId: string, actor: AuthUser) {
    const deleted = await this.prisma.$transaction(async (tx) => {
      await this.requireProduct(tx, productId);
      const existing = await this.gallery(tx, productId);
      const target = existing.find((img) => img.id === imageId);
      if (!target) throw err.notFound('تصویر محصول');
      await tx.productImage.delete({ where: { id: imageId } });
      // Compact: deleting the primary promotes the next image to sortOrder 0.
      const remaining = existing.filter((img) => img.id !== imageId);
      await this.reindexImages(tx, remaining.map((img) => img.id));
      await this.core.audit(actor.id, 'products.image.delete', 'Product', productId, { imageId }, undefined, tx);
      const images = await this.gallery(tx, productId);
      return { target, images };
    });
    await this.cleanupImageStorage(deleted.target);
    return {
      id: imageId, deleted: true, productId,
      images: deleted.images, image: deleted.images[0]?.url ?? null,
    };
  }

  /**
   * Best-effort storage cleanup after the row is gone: only objects this
   * service produced (keyFromUrl), and only when nothing else references
   * the same URL (other product images, banners, blog covers, categories).
   * External/bundled URLs are never touched.
   */
  private async cleanupImageStorage(image: { url: string; thumbUrl: string | null }) {
    try {
      for (const url of [image.url, image.thumbUrl]) {
        if (!url) continue;
        const key = this.storage.keyFromUrl(url);
        if (!key) continue;
        const [productImages, banners, blogPosts, categories, descriptionImages] = await Promise.all([
          this.prisma.productImage.count({ where: { OR: [{ url }, { thumbUrl: url }] } }),
          this.prisma.product.count({ where: { descriptionImage: url } }),
          this.prisma.banner.count({ where: { imageUrl: url } }),
          this.prisma.blogPost.count({ where: { featuredImage: url } }),
          this.prisma.category.count({ where: { imageUrl: url } }),
        ]);
        if (productImages + banners + blogPosts + categories + descriptionImages === 0) {
          await this.storage.delete(key);
        }
      }
    } catch { /* orphaned object is harmless; never fail the delete */ }
  }

  // ----- Inventory (shared warehouse) -----
  async inventory(query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where: Prisma.ProductVariantWhereInput = {
      deletedAt: null, product: { deletedAt: null },
      ...(q.q ? { OR: [{ sku: { contains: q.q, mode: 'insensitive' } }, { product: { name: { contains: q.q, mode: 'insensitive' } } }] } : {}),
      ...(query.lowStock === 'true' ? { stock: { lte: 5 } } : {}),
    };
    const [variants, total] = await Promise.all([
      this.prisma.productVariant.findMany({
        where, include: { product: { select: { id: true, name: true, slug: true } }, movements: { orderBy: { createdAt: 'desc' }, take: 1 } },
        orderBy: { product: { name: 'asc' } }, skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.productVariant.count({ where }),
    ]);
    return {
      items: variants.map((v) => ({
        variantId: v.id, productId: v.productId, productName: v.product.name, sku: v.sku,
        title: v.title ?? null, weightGrams: v.weightGrams ?? v.weightKg * 1000,
        weightLabel: variantLabel(v),
        weightKg: v.weightKg, price: Number(v.price),
        stock: v.stock, currentStock: v.stock, reservedStock: v.reservedStock,
        availableStock: Math.max(0, v.stock - v.reservedStock),
        lowStockThreshold: v.lowStockThreshold,
        lowStock: v.stock - v.reservedStock <= v.lowStockThreshold,
        lastMovementAt: v.movements[0]?.createdAt ?? null,
      })),
      meta: pageMeta(q.page, q.limit, total),
    };
  }

  async variantMovements(variantId: string, query: Record<string, unknown>) {
    const q = parseListQuery(query);
    // Accept a productId as well as a variantId (kardex is viewed per product).
    const variant = await this.prisma.productVariant.findUnique({ where: { id: variantId }, select: { id: true } });
    // Ledger rows are never deleted, but the kardex view must not surface
    // test-data movements (soft-deleted variant/product, DEEPTEST note /
    // name / SKU, or a ref to a test order/invoice/purchase): a deleted
    // variant/product id returns an empty page, not its history.
    const where: Prisma.StockMovementWhereInput = {
      ...(await this.kardexWhere(variant ? { id: variantId } : { productId: variantId })),
      ...dateRangeWhere(q),
    };
    const [items, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);
    return {
      items: items.map((m) => ({ ...m, stockAfter: m.balanceAfter, type: m.reason, isOpening: m.refType === 'OPENING', jalaliDate: jalaliKey(m.createdAt, 'day') })),
      meta: pageMeta(q.page, q.limit, total),
    };
  }

  /** Global kardex (POS inventory tab): same test-data exclusion as above. */
  async allMovements(query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = await this.kardexWhere();
    const [items, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        include: { variant: { include: { product: { select: { id: true, name: true } } } } },
        orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);
    return {
      items: items.map((m) => ({
        ...m, stockAfter: m.balanceAfter, type: m.reason,
        productId: m.variant.productId, productName: m.variant.product.name,
        sku: m.variant.sku, isOpening: m.refType === 'OPENING',
        jalaliDate: jalaliKey(m.createdAt, 'day'),
      })),
      meta: pageMeta(q.page, q.limit, total),
    };
  }

  async inventoryAdjustment(body: { variantId: string; delta: number; reason: string; note?: string }, actor: AuthUser) {
    if (!body.reason?.trim()) throw err.validation('دلیل اصلاح موجودی الزامی است');
    return this.prisma.$transaction(async (tx) => {
      const result = await this.core.moveStock(tx, {
        variantId: body.variantId, delta: body.delta, reason: 'ADJUSTMENT',
        refType: 'MANUAL', note: body.note ?? body.reason, actorId: actor.id,
      });
      await this.core.audit(actor.id, 'inventory.adjust', 'ProductVariant', body.variantId, { delta: body.delta, reason: body.reason }, undefined, tx);
      return { variantId: body.variantId, ...result, availableStock: Math.max(0, result.stock - result.reservedStock) };
    });
  }

  async inventoryXlsx(query: Record<string, unknown>): Promise<Buffer> {
    const { items } = await this.inventory({ ...query, page: '1', limit: '100' });
    return buildXlsx('موجودی انبار', [
      { header: 'محصول', key: 'productName', width: 32 }, { header: 'SKU', key: 'sku' },
      { header: 'وزن (kg)', key: 'weightKg' }, { header: 'موجودی', key: 'stock' },
      { header: 'رزرو', key: 'reservedStock' }, { header: 'قابل فروش', key: 'availableStock' },
      { header: 'قیمت (تومان)', key: 'price' },
    ], items as unknown as Array<Record<string, unknown>>);
  }

  sanitizePost(body: Record<string, unknown>, opts: { generateSlug?: boolean } = {}): Record<string, unknown> {
    const out = { ...body };
    const html = String(body.bodyHtml ?? body.content ?? '');
    if (html) {
      out.bodyHtml = sanitizeBlogHtml(html);
      out.readingMinutes = readingMinutes(html);
      delete out.content;
    }
    // Slug is generated from the title ONLY on create. A title-only PATCH
    // must never regenerate it or published URLs break (deep-test #5).
    if (body.slug) out.slug = slugify(String(body.slug));
    else if (opts.generateSlug && body.title) out.slug = slugify(String(body.title));
    else delete out.slug;
    if (body.status === 'PUBLISHED' && !body.publishedAt) out.publishedAt = new Date().toISOString();
    return out;
  }
}
