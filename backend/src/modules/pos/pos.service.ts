import { Injectable, Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CoreService } from '../core/core.service';
import { canTransitionCheque, chequeReminderDue, type ChequeStatusLike } from '../../common/domain';
import { groupByJalali, formatJalali, startOfDayTehran, startOfMonthTehran } from '../../common/jalali';
import { err } from '../../common/errors';
import { normalizeMobile, normalizeText } from '../../common/normalize';
import { buildXlsx, printableHtml } from '../core/export';
import { SmsService } from '../core/adapters';
import type { AuthUser } from '../../common/auth';

export interface LineInput {
  variantId?: string; description?: string; productName?: string;
  weightKg?: number; quantity: number; unitPrice: number;
}

function invoiceStatus(payable: bigint, paid: bigint): 'SETTLED' | 'PENDING' | 'UNPAID' {
  if (paid >= payable) return 'SETTLED';
  if (paid > 0n) return 'PENDING';
  return 'UNPAID';
}

@Injectable()
export class PosService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CoreService) private readonly core: CoreService,
    @Inject(SmsService) private readonly sms: SmsService,
  ) {}

  async dashboard() {
    const now = new Date();
    // Tehran calendar day/month: UTC midnight is 03:30 local and skewed the
    // "today" KPIs (sales between 00:00-03:30 Tehran were dropped).
    const startToday = startOfDayTehran(now);
    const startMonth = startOfMonthTehran(now);
    const [activeCustomers, todayPayments, pendingCheques, todaySales, upcoming, monthSales, monthPayments, totals, lastAdmin] =
      await Promise.all([
        this.prisma.party.count({ where: { isActive: true, deletedAt: null, type: { in: ['CUSTOMER', 'BOTH'] } } }),
        this.prisma.paymentDoc.aggregate({ where: { deletedAt: null, date: { gte: startToday }, status: 'RECORDED', direction: 'RECEIPT_FROM_CUSTOMER' }, _sum: { amount: true } }),
        this.prisma.cheque.count({ where: { status: 'PENDING', deletedAt: null } }),
        this.prisma.salesInvoice.aggregate({ where: { deletedAt: null, date: { gte: startToday }, status: { not: 'CANCELED' } }, _sum: { payable: true }, _count: true }),
        this.prisma.cheque.findMany({
          where: { status: 'PENDING', deletedAt: null, dueDate: { gte: startToday } },
          include: { owner: { select: { id: true, name: true, mobile: true } } },
          orderBy: { dueDate: 'asc' }, take: 10,
        }),
        this.prisma.salesInvoice.findMany({ where: { deletedAt: null, date: { gte: startMonth }, status: { not: 'CANCELED' } }, select: { date: true, payable: true } }),
        this.prisma.paymentDoc.findMany({ where: { deletedAt: null, date: { gte: startMonth }, status: 'RECORDED' }, select: { date: true, amount: true } }),
        this.prisma.salesInvoice.aggregate({ where: { deletedAt: null, status: { not: 'CANCELED' } }, _sum: { payable: true, paidAmount: true }, _count: true }),
        this.prisma.user.findFirst({ where: { type: 'ADMIN', deletedAt: null, status: 'ACTIVE' }, orderBy: { lastLoginAt: 'desc' }, select: { fullName: true, lastLoginAt: true } }),
      ]);
    const chequesReceived = await this.prisma.cheque.aggregate({
      where: { direction: 'RECEIVED', status: 'PENDING', deletedAt: null }, _sum: { amount: true },
    });
    // Receivable = what customers owe us (positive balance of CUSTOMER/BOTH
    // parties). Supplier advances are not receivables; amounts we owe
    // suppliers are reported separately as payables.
    const parties = await this.prisma.party.findMany({
      where: { deletedAt: null }, select: { id: true, type: true },
    });
    let customerDebts = 0n;
    let supplierPayables = 0n;
    for (const p of parties) {
      const balance = await this.core.partyBalance(p.id);
      if (balance > 0n && p.type !== 'SUPPLIER') customerDebts += balance;
      if (balance < 0n && p.type !== 'CUSTOMER') supplierPayables += -balance;
    }
    return {
      activeCustomers,
      todayPayments: Number(todayPayments._sum.amount ?? 0n),
      pendingCheques,
      // Clearly named pair: today = Tehran calendar day, total = all time.
      // Both exclude CANCELED and soft-deleted invoices.
      todaySales: Number(todaySales._sum.payable ?? 0n),
      todaySalesCount: todaySales._count,
      todaySalesTehran: Number(todaySales._sum.payable ?? 0n),
      monthSales: monthSales.reduce((a, s) => a + Number(s.payable), 0),
      monthSalesCount: monthSales.length,
      totalSales: Number(totals._sum.payable ?? 0n),
      totalSalesCount: totals._count,
      definitions: {
        todaySales: 'non-canceled POS invoices dated today (Asia/Tehran), sum of payable',
        monthSales: 'non-canceled POS invoices in the current Tehran month, sum of payable',
        totalSales: 'non-canceled POS invoices, all time, sum of payable',
        activeCustomers: 'active non-deleted CUSTOMER/BOTH parties',
      },
      upcomingCheques: upcoming,
      monthlySalesVsPayments: {
        sales: groupByJalali(monthSales.map((s) => ({ date: s.date, v: Number(s.payable) })), 'day', (r) => r.v),
        payments: groupByJalali(monthPayments.map((s) => ({ date: s.date, v: Number(s.amount) })), 'day', (r) => r.v),
      },
      accountStatus: {
        totalSales: Number(totals._sum.payable ?? 0n),
        paid: Number(totals._sum.paidAmount ?? 0n),
        chequesReceived: Number(chequesReceived._sum.amount ?? 0n),
        customerDebts: Number(customerDebts),
        totalReceivables: Number(customerDebts),
        totalPayables: Number(supplierPayables),
      },
      lastLogin: lastAdmin,
    };
  }

  async partyWithBalance(partyId: string) {
    const party = await this.prisma.party.findFirst({ where: { id: partyId, deletedAt: null }, include: { user: { select: { id: true, mobile: true } } } });
    if (!party) throw err.notFound('طرف حساب');
    const balance = await this.core.partyBalance(partyId);
    return {
      ...party, openingBalance: Number(party.openingBalance), balance: Number(balance),
      balanceType: balance > 0n ? 'DEBTOR' : balance < 0n ? 'CREDITOR' : 'SETTLED',
    };
  }

  async partyHistory(partyId: string) {
    await this.partyWithBalance(partyId);
    const entries = await this.prisma.ledgerEntry.findMany({ where: { partyId }, orderBy: { date: 'asc' } });
    let running = 0n;
    const party = await this.prisma.party.findUniqueOrThrow({ where: { id: partyId } });
    running = party.openingBalanceType === 'DEBTOR' ? party.openingBalance : party.openingBalanceType === 'CREDITOR' ? -party.openingBalance : 0n;
    return entries.map((e) => {
      running += e.debit - e.credit;
      return {
        id: e.id, date: e.date, jalaliDate: formatJalali(e.date), refType: e.refType, refId: e.refId,
        debit: Number(e.debit), credit: Number(e.credit), balanceAfter: Number(running), note: e.note,
      };
    });
  }

  private async resolveParty(tx: Prisma.TransactionClient, input: {
    partyId?: string; customerId?: string; newCustomer?: Record<string, unknown>; supplierId?: string;
  }): Promise<string> {
    const id = input.partyId ?? input.customerId ?? input.supplierId;
    if (id) {
      const party = await tx.party.findFirst({ where: { id, deletedAt: null } });
      if (!party) throw err.notFound('طرف حساب');
      return party.id;
    }
    if (input.newCustomer) {
      const nc = input.newCustomer;
      const mobile = nc.mobile ? normalizeMobile(String(nc.mobile)) : null;
      if (nc.mobile && !mobile) throw err.validation('شماره موبایل مشتری معتبر نیست');
      if (mobile) {
        const existing = await tx.party.findFirst({ where: { mobile, deletedAt: null } });
        if (existing) return existing.id;
      }
      const created = await tx.party.create({
        data: {
          type: 'CUSTOMER', name: normalizeText(String(nc.name ?? nc.fullName ?? 'مشتری')),
          mobile, nationalId: nc.nationalId ? String(nc.nationalId) : undefined,
          address: nc.address ? String(nc.address) : undefined,
        },
      });
      return created.id;
    }
    throw err.validation('مشتری / طرف حساب الزامی است');
  }

  async createSalesInvoice(body: Record<string, unknown>, actor: AuthUser) {
    const items = (body.items as LineInput[] | undefined) ?? [];
    if (!items.length) throw err.validation('فاکتور باید دست‌کم یک قلم داشته باشد');
    const subtotal = items.reduce((a, it) => a + BigInt(Math.trunc(it.unitPrice)) * BigInt(it.quantity), 0n);
    const discount = BigInt(Math.trunc(Number(body.discount ?? 0)));
    const payable = subtotal - discount;
    if (payable < 0n) throw err.validation('تخفیف از جمع فاکتور بیشتر است');
    const paidAmount = BigInt(Math.trunc(Number(body.paidAmount ?? (body.paymentMethod === 'CREDIT' ? 0 : payable))));
    return this.prisma.$transaction(async (tx) => {
      const partyId = await this.resolveParty(tx, body as never);
      const number = await this.core.invoiceNumber(tx);
      const invoice = await tx.salesInvoice.create({
        data: {
          number, partyId, date: body.date ? new Date(String(body.date)) : new Date(),
          subtotal, discount, payable, paidAmount: paidAmount > payable ? payable : paidAmount,
          paymentMethod: (body.paymentMethod as never) ?? 'CASH',
          status: invoiceStatus(payable, paidAmount),
          internalNote: body.internalNote ? String(body.internalNote) : body.note ? String(body.note) : undefined,
          items: {
            create: await Promise.all(items.map(async (it) => {
              let description = it.description ?? it.productName ?? '';
              let weightKg = it.weightKg;
              if (it.variantId && !description) {
                const variant = await tx.productVariant.findUnique({ where: { id: it.variantId }, include: { product: true } });
                description = variant ? variant.product.name : 'محصول';
                weightKg = variant?.weightKg;
              }
              return {
                variantId: it.variantId, description, weightKg,
                quantity: it.quantity, unitPrice: BigInt(Math.trunc(it.unitPrice)),
                lineTotal: BigInt(Math.trunc(it.unitPrice)) * BigInt(it.quantity),
              };
            })),
          },
        },
        include: { items: true, party: true },
      });
      // Ledger: debit payable; initial settlement credits the party.
      await this.core.postLedger(tx, { partyId, refType: 'SALES_INVOICE', refId: invoice.id, debit: payable, note: `فاکتور فروش ${number}` });
      if (paidAmount > 0n) {
        await this.core.postLedger(tx, {
          partyId, refType: 'SALES_INVOICE_PAYMENT', refId: invoice.id,
          credit: paidAmount > payable ? payable : paidAmount, note: `تسویه هنگام صدور ${number}`,
        });
      }
      for (const it of items) {
        if (it.variantId) {
          await this.core.moveStock(tx, {
            variantId: it.variantId, delta: -it.quantity, reason: 'POS_SALE',
            refType: 'SALES_INVOICE', refId: invoice.id, actorId: actor.id,
          });
        }
      }
      await this.core.audit(actor.id, 'pos.sales.create', 'SalesInvoice', invoice.id, { number, payable: Number(payable) }, undefined, tx);
      return { ...invoice, code: invoice.number, total: Number(invoice.payable) };
    });
  }

  async settleInvoice(invoiceId: string, amount: number, method: string, actor: AuthUser) {
    const invoice = await this.prisma.salesInvoice.findFirst({ where: { OR: [{ id: invoiceId }, { number: invoiceId }], deletedAt: null } });
    if (!invoice) throw err.notFound('فاکتور');
    if (invoice.status === 'CANCELED') throw err.conflict('INVOICE_CANCELED', 'فاکتور لغوشده قابل تسویه نیست');
    const amountBig = BigInt(Math.trunc(amount));
    if (amountBig <= 0n) throw err.validation('مبلغ تسویه باید مثبت باشد');
    return this.prisma.$transaction(async (tx) => {
      const number = await this.core.paymentDocNumber(tx);
      const doc = await tx.paymentDoc.create({
        data: {
          number, direction: 'RECEIPT_FROM_CUSTOMER', partyId: invoice.partyId, amount: amountBig,
          method: (method as never) ?? 'CASH', invoiceId: invoice.id, description: `تسویه فاکتور ${invoice.number}`,
        },
      });
      await this.core.postLedger(tx, { partyId: invoice.partyId, refType: 'PAYMENT_DOC', refId: doc.id, credit: amountBig, note: `دریافت ${number}` });
      const paid = invoice.paidAmount + amountBig;
      const updated = await tx.salesInvoice.update({
        where: { id: invoice.id },
        data: { paidAmount: paid, status: invoiceStatus(invoice.payable, paid) },
        include: { items: true, party: true },
      });
      await this.core.audit(actor.id, 'pos.sales.settle', 'SalesInvoice', invoice.id, { amount, doc: number }, undefined, tx);
      return { invoice: { ...updated, code: updated.number }, paymentDoc: doc };
    });
  }

  async cancelSalesInvoice(invoiceId: string, actor: AuthUser) {
    const invoice = await this.prisma.salesInvoice.findFirst({
      where: { OR: [{ id: invoiceId }, { number: invoiceId }] }, include: { items: true },
    });
    if (!invoice) throw err.notFound('فاکتور');
    if (invoice.status === 'CANCELED') return invoice;
    return this.prisma.$transaction(async (tx) => {
      await this.core.reverseLedger(tx, 'SALES_INVOICE', invoice.id, `برگشت لغو فاکتور ${invoice.number}`);
      await this.core.reverseLedger(tx, 'SALES_INVOICE_PAYMENT', invoice.id, `برگشت تسویه فاکتور ${invoice.number}`);
      // Settle payment docs linked to this invoice must not outlive it: reverse
      // their ledger entries and cancel the docs so the party balance nets to
      // zero instead of keeping a phantom credit (deep-test failure #2).
      const settleDocs = await tx.paymentDoc.findMany({
        where: { invoiceId: invoice.id, status: 'RECORDED', deletedAt: null },
      });
      for (const doc of settleDocs) {
        await this.core.reverseLedger(tx, 'PAYMENT_DOC', doc.id, `برگشت سند تسویه ${doc.number} به دلیل لغو فاکتور ${invoice.number}`);
        await tx.paymentDoc.update({ where: { id: doc.id }, data: { status: 'CANCELED' } });
        await this.core.audit(actor.id, 'pos.payments.cancel', 'PaymentDoc', doc.id, { reason: 'invoice-cancel', invoice: invoice.number }, undefined, tx);
      }
      for (const item of invoice.items) {
        if (item.variantId) {
          await this.core.moveStock(tx, {
            variantId: item.variantId, delta: item.quantity, reason: 'CANCEL',
            refType: 'SALES_INVOICE', refId: invoice.id, actorId: actor.id,
          });
        }
      }
      const updated = await tx.salesInvoice.update({ where: { id: invoice.id }, data: { status: 'CANCELED', paidAmount: 0n }, include: { items: true } });
      await this.core.audit(actor.id, 'pos.sales.cancel', 'SalesInvoice', invoice.id, undefined, undefined, tx);
      return updated;
    });
  }

  async createPurchase(body: Record<string, unknown>, actor: AuthUser) {
    const items = (body.items as LineInput[] | undefined) ?? [];
    if (!items.length) throw err.validation('خرید باید دست‌کم یک قلم داشته باشد');
    const subtotal = items.reduce((a, it) => a + BigInt(Math.trunc(it.unitPrice)) * BigInt(it.quantity), 0n);
    const shippingCost = BigInt(Math.trunc(Number(body.shippingCost ?? 0)));
    const total = subtotal + shippingCost;
    const paidAmount = BigInt(Math.trunc(Number(body.paidAmount ?? 0)));
    const updateInventory = body.updateInventory !== false;
    const receiptStatus = String(body.receiptStatus ?? body.deliveryStatus ?? 'RECEIVED').toUpperCase();
    const normalizedReceipt = receiptStatus === 'READY' ? 'PENDING' : receiptStatus;
    return this.prisma.$transaction(async (tx) => {
      const supplierId = await this.resolveParty(tx, body as never);
      const number = await this.core.purchaseNumber(tx);
      const purchase = await tx.purchase.create({
        data: {
          number, supplierId, date: body.date ? new Date(String(body.date)) : new Date(),
          supplierInvoiceNo: body.supplierInvoiceNo ? String(body.supplierInvoiceNo) : body.supplierInvoiceNumber ? String(body.supplierInvoiceNumber) : undefined,
          shippingCost, receiptStatus: normalizedReceipt as never,
          settlementMethod: (body.settlementMethod as never) ?? 'CREDIT',
          bagCount: Number(body.bagCount ?? items.reduce((a, i) => a + i.quantity, 0)),
          subtotal, total, paidAmount, updateInventory,
          inventoryApplied: false,
          note: body.note ? String(body.note) : undefined,
          items: {
            create: items.map((it) => ({
              variantId: it.variantId, description: it.description ?? it.productName ?? 'برنج',
              weightKg: it.weightKg, quantity: it.quantity,
              unitPrice: BigInt(Math.trunc(it.unitPrice)),
              lineTotal: BigInt(Math.trunc(it.unitPrice)) * BigInt(it.quantity),
            })),
          },
        },
        include: { items: true, supplier: true },
      });
      // Ledger mirror: purchase credits supplier (we owe them), payment debits.
      await this.core.postLedger(tx, { partyId: supplierId, refType: 'PURCHASE', refId: purchase.id, credit: total, note: `خرید ${number}` });
      if (paidAmount > 0n) {
        await this.core.postLedger(tx, { partyId: supplierId, refType: 'PURCHASE_PAYMENT', refId: purchase.id, debit: paidAmount, note: `پرداخت خرید ${number}` });
      }
      let applied = false;
      if (updateInventory && normalizedReceipt === 'RECEIVED') {
        for (const it of items) {
          if (it.variantId) {
            await this.core.moveStock(tx, {
              variantId: it.variantId, delta: it.quantity, reason: 'PURCHASE',
              refType: 'PURCHASE', refId: purchase.id, actorId: actor.id,
            });
          }
        }
        applied = true;
        await tx.purchase.update({ where: { id: purchase.id }, data: { inventoryApplied: true } });
      }
      await this.core.audit(actor.id, 'pos.purchases.create', 'Purchase', purchase.id, { number, total: Number(total), inventoryApplied: applied }, undefined, tx);
      return { ...purchase, code: purchase.number, inventoryApplied: applied };
    });
  }

  async updatePurchase(id: string, body: Record<string, unknown>, actor: AuthUser) {
    const purchase = await this.prisma.purchase.findFirst({ where: { OR: [{ id }, { number: id }] }, include: { items: true } });
    if (!purchase) throw err.notFound('خرید');
    return this.prisma.$transaction(async (tx) => {
      const receipt = body.receiptStatus ? String(body.receiptStatus).toUpperCase() : undefined;
      const updated = await tx.purchase.update({
        where: { id: purchase.id },
        data: {
          receiptStatus: receipt as never,
          note: body.note !== undefined ? String(body.note) : undefined,
          supplierInvoiceNo: body.supplierInvoiceNo !== undefined ? String(body.supplierInvoiceNo) : undefined,
        },
        include: { items: true, supplier: true },
      });
      if (receipt === 'RECEIVED' && purchase.updateInventory && !purchase.inventoryApplied) {
        for (const item of purchase.items) {
          if (item.variantId) {
            await this.core.moveStock(tx, {
              variantId: item.variantId, delta: item.quantity, reason: 'PURCHASE',
              refType: 'PURCHASE', refId: purchase.id, actorId: actor.id,
            });
          }
        }
        await tx.purchase.update({ where: { id: purchase.id }, data: { inventoryApplied: true } });
        updated.inventoryApplied = true;
      }
      await this.core.audit(actor.id, 'pos.purchases.update', 'Purchase', purchase.id, { keys: Object.keys(body) }, undefined, tx);
      return { ...updated, code: updated.number };
    });
  }

  async createPaymentDoc(body: Record<string, unknown>, actor: AuthUser) {
    const direction = String(body.direction ?? (body.partyType === 'supplier' ? 'PAYMENT_TO_SUPPLIER' : 'RECEIPT_FROM_CUSTOMER'));
    const amount = BigInt(Math.trunc(Number(body.amount ?? 0)));
    if (amount <= 0n) throw err.validation('مبلغ باید مثبت باشد');
    return this.prisma.$transaction(async (tx) => {
      const partyId = await this.resolveParty(tx, body as never);
      const number = await this.core.paymentDocNumber(tx);
      const doc = await tx.paymentDoc.create({
        data: {
          number, direction: direction as never, partyId, amount,
          date: body.date ? new Date(String(body.date)) : new Date(),
          method: (String(body.method ?? 'CASH').toUpperCase() === 'POS' ? 'POS_CARD' : String(body.method ?? 'CASH').toUpperCase()) as never,
          status: (body.status as never) ?? 'RECORDED',
          trackingNo: body.trackingNo ? String(body.trackingNo) : body.trackingNumber ? String(body.trackingNumber) : undefined,
          description: body.description ? String(body.description) : undefined,
          receiptImage: body.receiptImage ? String(body.receiptImage) : body.receiptImageUrl ? String(body.receiptImageUrl) : undefined,
          chequeId: body.chequeId ? String(body.chequeId) : undefined,
          invoiceId: body.invoiceId ? String(body.invoiceId) : undefined,
          purchaseId: body.purchaseId ? String(body.purchaseId) : undefined,
          postToAccount: body.postToAccount !== false && body.appliedToBalance !== false,
        },
        include: { party: true },
      });
      if (doc.postToAccount && doc.status === 'RECORDED') {
        await this.core.postLedger(tx, {
          partyId, refType: 'PAYMENT_DOC', refId: doc.id,
          credit: direction === 'RECEIPT_FROM_CUSTOMER' ? amount : 0n,
          debit: direction === 'PAYMENT_TO_SUPPLIER' ? amount : 0n,
          note: `سند ${number}`,
        });
      }
      if (doc.invoiceId) {
        const invoice = await tx.salesInvoice.findUnique({ where: { id: doc.invoiceId } });
        if (invoice && direction === 'RECEIPT_FROM_CUSTOMER') {
          const paid = invoice.paidAmount + amount;
          await tx.salesInvoice.update({
            where: { id: invoice.id },
            data: { paidAmount: paid, status: invoiceStatus(invoice.payable, paid) },
          });
        }
      }
      if (doc.purchaseId) {
        const purchase = await tx.purchase.findUnique({ where: { id: doc.purchaseId } });
        if (purchase && direction === 'PAYMENT_TO_SUPPLIER') {
          await tx.purchase.update({ where: { id: purchase.id }, data: { paidAmount: purchase.paidAmount + amount } });
        }
      }
      await this.core.audit(actor.id, 'pos.payments.create', 'PaymentDoc', doc.id, { number, amount: Number(amount) }, undefined, tx);
      return { ...doc, code: doc.number };
    });
  }

  async cancelPaymentDoc(id: string, actor: AuthUser) {
    const doc = await this.prisma.paymentDoc.findFirst({ where: { OR: [{ id }, { number: id }] } });
    if (!doc) throw err.notFound('سند پرداخت');
    if (doc.status === 'CANCELED') return doc;
    return this.prisma.$transaction(async (tx) => {
      await this.core.reverseLedger(tx, 'PAYMENT_DOC', doc.id, `برگشت لغو سند ${doc.number}`);
      if (doc.invoiceId && doc.direction === 'RECEIPT_FROM_CUSTOMER') {
        const invoice = await tx.salesInvoice.findUnique({ where: { id: doc.invoiceId } });
        if (invoice && invoice.status !== 'CANCELED') {
          const paid = invoice.paidAmount - doc.amount;
          await tx.salesInvoice.update({
            where: { id: invoice.id },
            data: { paidAmount: paid < 0n ? 0n : paid, status: invoiceStatus(invoice.payable, paid < 0n ? 0n : paid) },
          });
        }
      }
      if (doc.purchaseId && doc.direction === 'PAYMENT_TO_SUPPLIER') {
        const purchase = await tx.purchase.findUnique({ where: { id: doc.purchaseId } });
        if (purchase) {
          const paid = purchase.paidAmount - doc.amount;
          await tx.purchase.update({ where: { id: purchase.id }, data: { paidAmount: paid < 0n ? 0n : paid } });
        }
      }
      const updated = await tx.paymentDoc.update({ where: { id: doc.id }, data: { status: 'CANCELED' } });
      await this.core.audit(actor.id, 'pos.payments.cancel', 'PaymentDoc', doc.id, undefined, undefined, tx);
      return updated;
    });
  }

  async transitionCheque(id: string, to: string, actor: AuthUser) {
    const cheque = await this.prisma.cheque.findUnique({ where: { id }, include: { owner: true } });
    if (!cheque) throw err.notFound('چک');
    const target = (to === 'CASHED' ? 'CLEARED' : to) as ChequeStatusLike;
    if (!canTransitionCheque(cheque.status as ChequeStatusLike, target)) {
      throw err.conflict('INVALID_CHEQUE_TRANSITION', `تغییر وضعیت چک از ${cheque.status} به ${target} مجاز نیست`);
    }
    return this.prisma.$transaction(async (tx) => {
      if (target === 'CLEARED' && cheque.status !== 'CLEARED') {
        // Clearing posts the payment entry and settles the linked invoice.
        await this.core.postLedger(tx, {
          partyId: cheque.ownerPartyId, refType: 'CHEQUE', refId: cheque.id,
          credit: cheque.direction === 'RECEIVED' ? cheque.amount : 0n,
          debit: cheque.direction === 'ISSUED' ? cheque.amount : 0n,
          note: `وصول چک ${cheque.number}`,
        });
        if (cheque.relatedInvoiceId && cheque.direction === 'RECEIVED') {
          const invoice = await tx.salesInvoice.findUnique({ where: { id: cheque.relatedInvoiceId } });
          if (invoice) {
            const paid = invoice.paidAmount + cheque.amount;
            await tx.salesInvoice.update({
              where: { id: invoice.id },
              data: { paidAmount: paid, status: invoiceStatus(invoice.payable, paid) },
            });
          }
        }
      }
      if ((target === 'BOUNCED' || target === 'UNPAID') && cheque.status === 'CLEARED') {
        await this.core.reverseLedger(tx, 'CHEQUE', cheque.id, `برگشت چک ${cheque.number}`);
        if (cheque.relatedInvoiceId && cheque.direction === 'RECEIVED') {
          const invoice = await tx.salesInvoice.findUnique({ where: { id: cheque.relatedInvoiceId } });
          if (invoice) {
            const paid = invoice.paidAmount - cheque.amount;
            await tx.salesInvoice.update({
              where: { id: invoice.id },
              data: { paidAmount: paid < 0n ? 0n : paid, status: invoiceStatus(invoice.payable, paid < 0n ? 0n : paid) },
            });
          }
        }
      }
      const updated = await tx.cheque.update({
        where: { id }, data: { status: target }, include: { owner: true },
      });
      await this.core.audit(actor.id, 'pos.cheques.transition', 'Cheque', id, { from: cheque.status, to: target }, undefined, tx);
      return updated;
    });
  }

  async remindCheque(id: string) {
    const cheque = await this.prisma.cheque.findUnique({ where: { id }, include: { owner: true } });
    if (!cheque) throw err.notFound('چک');
    let sent = false;
    if (cheque.owner.mobile) {
      sent = await this.sms.sendTemplate(cheque.owner.mobile, 'cheque-reminder', {
        name: cheque.owner.name, dueDate: formatJalali(cheque.dueDate),
        amount: Number(cheque.amount).toLocaleString('fa-IR'),
      });
    }
    await this.core.notifyAdmins('CHEQUE_REMINDER', 'یادآوری چک', `چک ${cheque.number} — ${cheque.owner.name}`, '/pos/cheques');
    if (sent) await this.prisma.cheque.update({ where: { id }, data: { reminderSentAt: new Date() } });
    return { ok: sent, dueSoon: chequeReminderDue(cheque) };
  }

  async convertLead(leadId: string, actor: AuthUser) {
    const lead = await this.prisma.wholesaleLead.findFirst({ where: { id: leadId, deletedAt: null } });
    if (!lead) throw err.notFound('درخواست عمده');
    if (lead.convertedPartyId) {
      const existing = await this.prisma.party.findUnique({ where: { id: lead.convertedPartyId } });
      return { lead, party: existing };
    }
    return this.prisma.$transaction(async (tx) => {
      let party = await tx.party.findFirst({ where: { mobile: lead.mobile, deletedAt: null } });
      if (!party) {
        const user = await tx.user.findUnique({ where: { mobile: lead.mobile } });
        party = await tx.party.create({
          data: {
            type: 'CUSTOMER', name: lead.shopOrCompany ? `${lead.name} — ${lead.shopOrCompany}` : lead.name,
            mobile: lead.mobile, address: lead.city, userId: user?.id,
            notes: [lead.productsOfInterest, lead.estimatedQuantity, lead.message].filter(Boolean).join(' | '),
          },
        });
      }
      const updatedLead = await tx.wholesaleLead.update({
        where: { id: leadId }, data: { status: 'CONVERTED', convertedPartyId: party.id },
      });
      await this.core.audit(actor.id, 'pos.leads.convert', 'WholesaleLead', leadId, { partyId: party.id }, undefined, tx);
      return { lead: updatedLead, party };
    });
  }

  async reports(kind: string, query: Record<string, unknown>) {
    const from = query.from ? new Date(String(query.from)) : new Date(Date.now() - 30 * 86400_000);
    // Cheques are due-date documents: the default window must look ahead, not
    // stop at now, or every future-due cheque vanishes from the report (#6).
    const to = query.to ? new Date(String(query.to))
      : new Date(Date.now() + (kind === 'cheques' ? 365 : 0) * 86400_000);
    const dateWhere = { gte: from, lte: to };
    if (kind === 'sales') {
      const rows = await this.prisma.salesInvoice.findMany({
        where: { deletedAt: null, date: dateWhere, status: { not: 'CANCELED' } },
        include: { party: { select: { name: true } } }, orderBy: { date: 'desc' },
      });
      return {
        kind, from, to,
        total: rows.reduce((a, r) => a + Number(r.payable), 0),
        paid: rows.reduce((a, r) => a + Number(r.paidAmount), 0),
        count: rows.length,
        jalaliMonthly: groupByJalali(rows.map((r) => ({ date: r.date, v: Number(r.payable) })), 'month', (r) => r.v),
        rows: rows.map((r) => ({ number: r.number, party: r.party.name, date: r.date, jalaliDate: formatJalali(r.date), payable: Number(r.payable), paidAmount: Number(r.paidAmount), status: r.status })),
      };
    }
    if (kind === 'purchases') {
      const rows = await this.prisma.purchase.findMany({
        where: { deletedAt: null, date: dateWhere }, include: { supplier: { select: { name: true } } }, orderBy: { date: 'desc' },
      });
      return {
        kind, from, to, total: rows.reduce((a, r) => a + Number(r.total), 0), count: rows.length,
        jalaliMonthly: groupByJalali(rows.map((r) => ({ date: r.date, v: Number(r.total) })), 'month', (r) => r.v),
        rows: rows.map((r) => ({ number: r.number, supplier: r.supplier.name, date: r.date, jalaliDate: formatJalali(r.date), total: Number(r.total), paidAmount: Number(r.paidAmount), receiptStatus: r.receiptStatus })),
      };
    }
    if (kind === 'cheques') {
      const rows = await this.prisma.cheque.findMany({
        where: { deletedAt: null, dueDate: dateWhere }, include: { owner: { select: { name: true } } }, orderBy: { dueDate: 'asc' },
      });
      return {
        kind, from, to, count: rows.length,
        totalPending: rows.filter((r) => r.status === 'PENDING').reduce((a, r) => a + Number(r.amount), 0),
        rows: rows.map((r) => ({ number: r.number, owner: r.owner.name, amount: Number(r.amount), dueDate: r.dueDate, jalaliDueDate: formatJalali(r.dueDate), status: r.status, direction: r.direction })),
      };
    }
    if (kind === 'payments') {
      const rows = await this.prisma.paymentDoc.findMany({
        where: { deletedAt: null, date: dateWhere, status: 'RECORDED' },
        include: { party: { select: { name: true } } }, orderBy: { date: 'desc' },
      });
      return {
        kind, from, to,
        received: rows.filter((r) => r.direction === 'RECEIPT_FROM_CUSTOMER').reduce((a, r) => a + Number(r.amount), 0),
        paid: rows.filter((r) => r.direction === 'PAYMENT_TO_SUPPLIER').reduce((a, r) => a + Number(r.amount), 0),
        count: rows.length,
        rows: rows.map((r) => ({ number: r.number, party: r.party.name, amount: Number(r.amount), date: r.date, jalaliDate: formatJalali(r.date), direction: r.direction, method: r.method })),
      };
    }
    // balances
    const parties = await this.prisma.party.findMany({ where: { deletedAt: null, isActive: true }, orderBy: { name: 'asc' } });
    const rows = await Promise.all(parties.map(async (p) => {
      const balance = await this.core.partyBalance(p.id);
      return {
        partyId: p.id, name: p.name, mobile: p.mobile, type: p.type,
        balance: Number(balance), balanceType: balance > 0n ? 'DEBTOR' : balance < 0n ? 'CREDITOR' : 'SETTLED',
      };
    }));
    return {
      kind: 'balances', from, to,
      totalDebtors: rows.filter((r) => r.balance > 0).reduce((a, r) => a + r.balance, 0),
      totalCreditors: rows.filter((r) => r.balance < 0).reduce((a, r) => a + Math.abs(r.balance), 0),
      rows,
    };
  }

  async reportXlsx(kind: string, query: Record<string, unknown>): Promise<Buffer> {
    const report = await this.reports(kind, query);
    const rows = (report.rows ?? []) as Array<Record<string, unknown>>;
    const keys = rows.length ? Object.keys(rows[0] ?? {}) : ['number'];
    return buildXlsx(`گزارش ${kind}`, keys.map((k) => ({ header: k, key: k, width: 20 })), rows);
  }

  async invoicePrintHtml(invoiceId: string): Promise<string> {
    const invoice = await this.prisma.salesInvoice.findFirst({
      where: { OR: [{ id: invoiceId }, { number: invoiceId }] }, include: { items: true, party: true },
    });
    if (!invoice) throw err.notFound('فاکتور');
    const settings = await this.prisma.siteSetting.findMany({ where: { group: 'pos' } });
    const map: Record<string, unknown> = {};
    for (const s of settings) map[s.key] = s.value;
    return printableHtml({
      title: 'فاکتور فروش', number: invoice.number, date: invoice.date,
      storeName: await this.core.setting('storeName', 'الماس اخوان'),
      storePhone: await this.core.setting<string | undefined>('phone', undefined),
      storeAddress: await this.core.setting<string | undefined>('address', undefined),
      customerName: invoice.party.name, customerMobile: invoice.party.mobile ?? undefined,
      customerAddress: invoice.party.address ?? undefined,
      items: invoice.items.map((i) => ({
        description: i.weightKg ? `${i.description} — ${i.weightKg} کیلوگرم` : i.description,
        quantity: i.quantity, unitPrice: i.unitPrice, lineTotal: i.lineTotal,
      })),
      subtotal: invoice.subtotal, discount: invoice.discount, total: invoice.payable,
      footer: typeof map.invoiceFooter === 'string' ? map.invoiceFooter : undefined,
      showPhone: map.showPhoneOnInvoice !== false, showAddress: map.showAddressOnInvoice !== false,
    });
  }
}
