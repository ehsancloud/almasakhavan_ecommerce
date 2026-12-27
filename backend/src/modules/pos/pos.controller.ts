// POS / in-person wholesale panel (/pos, aliased as /in-store for the companion frontend).
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Res, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PosService } from './pos.service';
import { AdminService } from '../admin/admin.service';
import { CrudService, CrudConfig } from '../core/crud';
import { PrismaService } from '../../prisma/prisma.service';
import { CoreService } from '../core/core.service';
import { AdminOnly, CurrentUser, RequirePermissions, type AuthUser } from '../../common/auth';
import { zodBody, RawResponse } from '../../common/http';
import { parseListQuery, pageMeta, dateRangeWhere } from '../../common/pagination';
import { err } from '../../common/errors';
import { normalizeMobile, normalizeText } from '../../common/normalize';

const bodySchema = z.record(z.unknown());
type Body = Record<string, unknown>;
interface ReplyLike { header: (k: string, v: string) => ReplyLike; send: (b: unknown) => void }
function sendXlsx(res: ReplyLike, buf: Buffer, filename: string): void {
  res.header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.header('content-disposition', `attachment; filename="${filename}"`);
  res.send(buf);
}

abstract class PosBase {
  constructor(
    @Inject(PosService) protected readonly pos: PosService,
    @Inject(AdminService) protected readonly admin: AdminService,
    @Inject(CrudService) protected readonly crud: CrudService,
    @Inject(PrismaService) protected readonly prisma: PrismaService,
    @Inject(CoreService) protected readonly core: CoreService,
  ) {}

  protected cfg(name: string): CrudConfig {
    const configs: Record<string, CrudConfig> = {
      parties: { model: 'party', entity: 'Party', searchFields: ['name', 'mobile', 'nationalId'], sortFields: ['createdAt', 'name'],
        writable: ['type', 'name', 'mobile', 'nationalId', 'landline', 'groupName', 'address', 'openingBalance', 'openingBalanceType', 'notes', 'isActive', 'userId'],
        moneyFields: ['openingBalance'],
        transformCreate: (d) => ({ ...d, name: normalizeText(String(d.name ?? '')), mobile: d.mobile ? normalizeMobile(String(d.mobile)) : undefined, groupName: d.groupName ?? d.group }) },
      cheques: { model: 'cheque', entity: 'Cheque', searchFields: ['number', 'bank'], sortFields: ['dueDate', 'createdAt'], statusField: 'status',
        writable: ['number', 'direction', 'ownerPartyId', 'amount', 'bank', 'accountNumber', 'dueDate', 'status', 'reminderEnabled', 'reminderDaysBefore', 'description', 'imageUrl', 'relatedInvoiceId'],
        moneyFields: ['amount'], dateFields: ['dueDate'],
        transformCreate: (d) => ({ ...d,
          number: d.number ?? d.checkNumber, ownerPartyId: d.ownerPartyId ?? d.ownerId ?? d.partyId,
          direction: d.direction ?? (d.type === 'payable' ? 'ISSUED' : 'RECEIVED'),
          reminderDaysBefore: d.reminderDaysBefore ?? d.reminderDays ?? 3 }) },
      leads: { model: 'wholesaleLead', entity: 'WholesaleLead', searchFields: ['name', 'mobile', 'city', 'shopOrCompany'], sortFields: ['createdAt'], statusField: 'status',
        writable: ['name', 'shopOrCompany', 'mobile', 'city', 'productsOfInterest', 'estimatedQuantity', 'message', 'status', 'internalNotes'] },
    };
    const found = configs[name];
    if (!found) throw new Error(`unknown pos crud config ${name}`);
    return found;
  }

  @RequirePermissions('pos.dashboard.read') @Get('dashboard')
  dashboard() { return this.pos.dashboard(); }

  // Parties
  @RequirePermissions('pos.parties.read') @Get('parties')
  async listParties(@Query() query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const result = await this.crud.list(this.cfg('parties'), q,
      query.type ? { type: String(query.type) } : {});
    const items = await Promise.all(result.items.map(async (p) => {
      const balance = await this.core.partyBalance(String(p.id));
      return { ...p, openingBalance: Number(p.openingBalance as bigint), balance: Number(balance),
        balanceType: balance > 0n ? 'DEBTOR' : balance < 0n ? 'CREDITOR' : 'SETTLED' };
    }));
    return { items, meta: result.meta };
  }
  @RequirePermissions('pos.parties.read') @Get('parties/:id')
  partyDetail(@Param('id') id: string) { return this.pos.partyWithBalance(id); }
  @RequirePermissions('pos.parties.read') @Get('parties/:id/balance')
  async partyBalance(@Param('id') id: string) {
    const party = await this.pos.partyWithBalance(id);
    return { partyId: id, balance: party.balance, balanceType: party.balanceType };
  }
  @RequirePermissions('pos.parties.read') @Get('parties/:id/history')
  partyHistory(@Param('id') id: string) { return this.pos.partyHistory(id); }
  @RequirePermissions('pos.parties.write') @Post('parties') @HttpCode(201)
  createParty(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) {
    return this.crud.create(this.cfg('parties'), body, user);
  }
  @RequirePermissions('pos.parties.write') @Patch('parties/:id')
  updateParty(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.crud.update(this.cfg('parties'), id, body, user);
  }
  @RequirePermissions('pos.parties.write') @Put('parties/:id')
  putParty(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.crud.update(this.cfg('parties'), id, body, user);
  }
  @RequirePermissions('pos.parties.write') @Delete('parties/:id')
  deleteParty(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.crud.remove(this.cfg('parties'), id, user);
  }
  // frontend aliases: customers/suppliers are parties
  @RequirePermissions('pos.parties.read') @Get('customers')
  listPosCustomers(@Query() query: Record<string, unknown>) { return this.listParties({ ...query, type: 'CUSTOMER' }); }
  @RequirePermissions('pos.parties.read') @Get('suppliers')
  listSuppliers(@Query() query: Record<string, unknown>) { return this.listParties({ ...query, type: 'SUPPLIER' }); }

  // Sales invoices
  @RequirePermissions('pos.sales.read') @Get('sales-invoices')
  listSales(@Query() query: Record<string, unknown>) { return this.listInvoices(query); }
  @RequirePermissions('pos.sales.read') @Get('invoices')
  listSalesAlias(@Query() query: Record<string, unknown>) { return this.listInvoices(query); }
  @RequirePermissions('pos.sales.read') @Get('sales')
  listSalesAlias2(@Query() query: Record<string, unknown>) { return this.listInvoices(query); }
  protected async listInvoices(query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = { deletedAt: null, ...dateRangeWhere(q, 'date'),
      ...(q.status ? { status: q.status as never } : {}),
      ...(q.q ? { OR: [{ number: { contains: q.q } }, { party: { name: { contains: q.q, mode: 'insensitive' as const } } }] } : {}) };
    const [items, total] = await Promise.all([
      this.prisma.salesInvoice.findMany({ where, include: { items: true, party: true }, orderBy: { date: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.salesInvoice.count({ where }),
    ]);
    return { items: items.map((i) => ({ ...i, code: i.number, total: Number(i.payable), customerId: i.partyId, customerName: i.party.name })), meta: pageMeta(q.page, q.limit, total) };
  }
  @RequirePermissions('pos.sales.read') @Get('sales-invoices/:id')
  salesDetail(@Param('id') id: string) { return this.invoiceDetail(id); }
  @RequirePermissions('pos.sales.read') @Get('invoices/:id')
  salesDetailAlias(@Param('id') id: string) { return this.invoiceDetail(id); }
  protected async invoiceDetail(id: string) {
    const invoice = await this.prisma.salesInvoice.findFirst({
      where: { OR: [{ id }, { number: id }], deletedAt: null }, include: { items: true, party: true, paymentDocs: true, cheques: true },
    });
    if (!invoice) throw err.notFound('فاکتور');
    return { ...invoice, code: invoice.number, total: Number(invoice.payable), balance: Number(await this.core.partyBalance(invoice.partyId)) };
  }
  @RequirePermissions('pos.sales.write') @Post('sales-invoices') @HttpCode(201)
  createSales(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.pos.createSalesInvoice(body, user); }
  @RequirePermissions('pos.sales.write') @Post('invoices') @HttpCode(201)
  createSalesAlias(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.pos.createSalesInvoice(body, user); }
  @RequirePermissions('pos.sales.write') @Patch('sales-invoices/:id')
  async updateSales(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    if (body.status === 'CANCELED') return this.pos.cancelSalesInvoice(id, user);
    const invoice = await this.prisma.salesInvoice.findFirst({ where: { OR: [{ id }, { number: id }] } });
    if (!invoice) throw err.notFound('فاکتور');
    const updated = await this.prisma.salesInvoice.update({
      where: { id: invoice.id },
      data: { internalNote: body.internalNote !== undefined ? String(body.internalNote) : body.note !== undefined ? String(body.note) : undefined,
        paymentMethod: (body.paymentMethod as never) ?? undefined },
      include: { items: true, party: true },
    });
    await this.core.audit(user.id, 'pos.sales.update', 'SalesInvoice', invoice.id, { keys: Object.keys(body) });
    return { ...updated, code: updated.number };
  }
  @RequirePermissions('pos.sales.write') @Delete('sales-invoices/:id')
  cancelSales(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.pos.cancelSalesInvoice(id, user); }
  @RequirePermissions('pos.sales.write') @Post('sales-invoices/:id/settle') @HttpCode(200)
  settleSales(@CurrentUser() user: AuthUser, @Param('id') id: string,
    @Body(zodBody(z.object({ amount: z.number().int().positive(), method: z.string().default('CASH') })))
    body: { amount: number; method: string }) {
    return this.pos.settleInvoice(id, body.amount, body.method, user);
  }
  @RequirePermissions('pos.sales.write') @Post('invoices/:id/settle') @HttpCode(200)
  settleSalesAlias(@CurrentUser() user: AuthUser, @Param('id') id: string,
    @Body(zodBody(z.object({ amount: z.number().int().positive(), method: z.string().default('CASH') })))
    body: { amount: number; method: string }) {
    return this.pos.settleInvoice(id, body.amount, body.method, user);
  }
  @RawResponse() @RequirePermissions('pos.sales.read') @Get('sales-invoices/:id/print')
  async salesPrint(@Param('id') id: string, @Res() res: ReplyLike) {
    res.header('content-type', 'text/html; charset=utf-8');
    res.send(await this.pos.invoicePrintHtml(id));
  }
  @RawResponse() @RequirePermissions('pos.sales.read') @Get('invoices/:id/print')
  async salesPrintAlias(@Param('id') id: string, @Res() res: ReplyLike) {
    res.header('content-type', 'text/html; charset=utf-8');
    res.send(await this.pos.invoicePrintHtml(id));
  }

  // Purchases
  @RequirePermissions('pos.purchases.read') @Get('purchases')
  async listPurchases(@Query() query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = { deletedAt: null, ...dateRangeWhere(q, 'date'),
      ...(q.status ? { receiptStatus: q.status as never } : {}),
      ...(q.q ? { OR: [{ number: { contains: q.q } }, { supplier: { name: { contains: q.q, mode: 'insensitive' as const } } }] } : {}) };
    const [items, total] = await Promise.all([
      this.prisma.purchase.findMany({ where, include: { items: true, supplier: true }, orderBy: { date: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.purchase.count({ where }),
    ]);
    return { items: items.map((p) => ({ ...p, code: p.number, supplierName: p.supplier.name })), meta: pageMeta(q.page, q.limit, total) };
  }
  @RequirePermissions('pos.purchases.read') @Get('purchases/:id')
  async purchaseDetail(@Param('id') id: string) {
    const purchase = await this.prisma.purchase.findFirst({
      where: { OR: [{ id }, { number: id }], deletedAt: null }, include: { items: true, supplier: true, paymentDocs: true },
    });
    if (!purchase) throw err.notFound('خرید');
    return { ...purchase, code: purchase.number };
  }
  @RequirePermissions('pos.purchases.write') @Post('purchases') @HttpCode(201)
  createPurchase(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.pos.createPurchase(body, user); }
  @RequirePermissions('pos.purchases.write') @Patch('purchases/:id')
  updatePurchase(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.pos.updatePurchase(id, body, user);
  }
  @RequirePermissions('pos.purchases.write') @Put('purchases/:id')
  putPurchase(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.pos.updatePurchase(id, body, user);
  }
  @RequirePermissions('pos.purchases.write') @Delete('purchases/:id')
  async deletePurchase(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const purchase = await this.prisma.purchase.findFirst({ where: { OR: [{ id }, { number: id }] }, include: { items: true } });
    if (!purchase) throw err.notFound('خرید');
    await this.prisma.$transaction(async (tx) => {
      await this.core.reverseLedger(tx, 'PURCHASE', purchase.id, `برگشت لغو خرید ${purchase.number}`);
      await this.core.reverseLedger(tx, 'PURCHASE_PAYMENT', purchase.id, `برگشت پرداخت خرید ${purchase.number}`);
      if (purchase.inventoryApplied) {
        for (const item of purchase.items) {
          if (item.variantId) {
            await this.core.moveStock(tx, { variantId: item.variantId, delta: -item.quantity, reason: 'CANCEL', refType: 'PURCHASE', refId: purchase.id, actorId: user.id });
          }
        }
      }
      await tx.purchase.update({ where: { id: purchase.id }, data: { deletedAt: new Date(), receiptStatus: 'CANCELED' } });
      await this.core.audit(user.id, 'pos.purchases.delete', 'Purchase', purchase.id, undefined, undefined, tx);
    });
    return { id: purchase.id, deleted: true };
  }

  // Cheques
  @RequirePermissions('pos.cheques.read') @Get('cheques')
  listCheques(@Query() query: Record<string, unknown>) { return this.listChequesImpl(query); }
  @RequirePermissions('pos.cheques.read') @Get('checks')
  listChecksAlias(@Query() query: Record<string, unknown>) { return this.listChequesImpl(query); }
  protected async listChequesImpl(query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = { deletedAt: null, ...dateRangeWhere(q, 'dueDate'),
      ...(q.status ? { status: (q.status === 'cashed' ? 'CLEARED' : q.status.toUpperCase()) as never } : {}),
      ...(q.q ? { OR: [{ number: { contains: q.q } }, { owner: { name: { contains: q.q, mode: 'insensitive' as const } } }] } : {}) };
    const [items, total] = await Promise.all([
      this.prisma.cheque.findMany({ where, include: { owner: true }, orderBy: { dueDate: 'asc' }, skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.cheque.count({ where }),
    ]);
    return { items: items.map((c) => ({ ...c, checkNumber: c.number, ownerName: c.owner.name, mobile: c.owner.mobile })), meta: pageMeta(q.page, q.limit, total) };
  }
  @RequirePermissions('pos.cheques.read') @Get('cheques/upcoming')
  async upcomingCheques(@Query('days') days?: string) {
    const horizon = new Date(Date.now() + Number(days ?? 30) * 86400_000);
    return this.prisma.cheque.findMany({
      where: { status: 'PENDING', deletedAt: null, dueDate: { lte: horizon } },
      include: { owner: true }, orderBy: { dueDate: 'asc' }, take: 100,
    });
  }
  @RequirePermissions('pos.cheques.read') @Get('cheques/:id')
  async chequeDetail(@Param('id') id: string) {
    const cheque = await this.prisma.cheque.findFirst({ where: { id, deletedAt: null }, include: { owner: true, relatedInvoice: true } });
    if (!cheque) throw err.notFound('چک');
    return cheque;
  }
  @RequirePermissions('pos.cheques.write') @Post('cheques') @HttpCode(201)
  createCheque(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('cheques'), body, user); }
  @RequirePermissions('pos.cheques.write') @Post('checks') @HttpCode(201)
  createCheckAlias(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.crud.create(this.cfg('cheques'), body, user); }
  @RequirePermissions('pos.cheques.write') @Patch('cheques/:id')
  async updateCheque(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    if (typeof body.status === 'string') {
      const { status, ...rest } = body;
      if (Object.keys(rest).length) await this.crud.update(this.cfg('cheques'), id, rest, user);
      return this.pos.transitionCheque(id, status.toUpperCase(), user);
    }
    return this.crud.update(this.cfg('cheques'), id, body, user);
  }
  @RequirePermissions('pos.cheques.write') @Put('cheques/:id')
  putCheque(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.updateCheque(user, id, body);
  }
  @RequirePermissions('pos.cheques.write') @Post('cheques/:id/transition') @HttpCode(200)
  chequeTransition(@CurrentUser() user: AuthUser, @Param('id') id: string,
    @Body(zodBody(z.object({ status: z.string().min(1) }))) body: { status: string }) {
    return this.pos.transitionCheque(id, body.status.toUpperCase(), user);
  }
  @RequirePermissions('pos.cheques.write') @Post('cheques/:id/remind') @HttpCode(200)
  chequeRemind(@Param('id') id: string) { return this.pos.remindCheque(id); }
  @RequirePermissions('pos.cheques.write') @Post('checks/:id/remind') @HttpCode(200)
  checkRemindAlias(@Param('id') id: string) { return this.pos.remindCheque(id); }
  @RequirePermissions('pos.cheques.write') @Delete('cheques/:id')
  deleteCheque(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('cheques'), id, user); }

  // Payment docs
  @RequirePermissions('pos.payments.read') @Get('payment-docs')
  listPayments(@Query() query: Record<string, unknown>) { return this.listPaymentsImpl(query); }
  @RequirePermissions('pos.payments.read') @Get('payments')
  listPaymentsAlias(@Query() query: Record<string, unknown>) { return this.listPaymentsImpl(query); }
  protected async listPaymentsImpl(query: Record<string, unknown>) {
    const q = parseListQuery(query);
    const where = { deletedAt: null, ...dateRangeWhere(q, 'date'),
      ...(q.status ? { status: q.status as never } : {}),
      ...(q.q ? { OR: [{ number: { contains: q.q } }, { party: { name: { contains: q.q, mode: 'insensitive' as const } } }] } : {}) };
    const [items, total] = await Promise.all([
      this.prisma.paymentDoc.findMany({ where, include: { party: true }, orderBy: { date: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.paymentDoc.count({ where }),
    ]);
    return { items: items.map((d) => ({ ...d, code: d.number, partyName: d.party.name })), meta: pageMeta(q.page, q.limit, total) };
  }
  @RequirePermissions('pos.payments.read') @Get('payment-docs/:id')
  async paymentDetail(@Param('id') id: string) {
    const doc = await this.prisma.paymentDoc.findFirst({
      where: { OR: [{ id }, { number: id }], deletedAt: null }, include: { party: true, cheque: true, invoice: true },
    });
    if (!doc) throw err.notFound('سند پرداخت');
    return { ...doc, code: doc.number };
  }
  @RequirePermissions('pos.payments.write') @Post('payment-docs') @HttpCode(201)
  createPayment(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.pos.createPaymentDoc(body, user); }
  @RequirePermissions('pos.payments.write') @Post('payments') @HttpCode(201)
  createPaymentAlias(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.pos.createPaymentDoc(body, user); }
  @RequirePermissions('pos.payments.write') @Patch('payment-docs/:id')
  async updatePayment(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    if (body.status === 'CANCELED') return this.pos.cancelPaymentDoc(id, user);
    const doc = await this.paymentDetail(id);
    const updated = await this.prisma.paymentDoc.update({
      where: { id: doc.id },
      data: { description: body.description !== undefined ? String(body.description) : undefined,
        trackingNo: body.trackingNo !== undefined ? String(body.trackingNo) : undefined },
    });
    await this.core.audit(user.id, 'pos.payments.update', 'PaymentDoc', doc.id, { keys: Object.keys(body) });
    return updated;
  }
  @RequirePermissions('pos.payments.write') @Delete('payment-docs/:id')
  cancelPayment(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.pos.cancelPaymentDoc(id, user); }

  // Wholesale leads
  @RequirePermissions('pos.leads.read') @Get('wholesale-leads')
  listLeads(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('leads'), parseListQuery(query)); }
  @RequirePermissions('pos.leads.read') @Get('wholesale-requests')
  listLeadsAlias(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('leads'), parseListQuery(query)); }
  @RequirePermissions('pos.leads.read') @Get('wholesale')
  listLeadsAlias2(@Query() query: Record<string, unknown>) { return this.crud.list(this.cfg('leads'), parseListQuery(query)); }
  @RequirePermissions('pos.leads.read') @Get('wholesale-leads/:id')
  leadDetail(@Param('id') id: string) { return this.crud.get(this.cfg('leads'), id); }
  @RequirePermissions('pos.leads.write') @Patch('wholesale-leads/:id')
  updateLead(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.crud.update(this.cfg('leads'), id, body, user);
  }
  @RequirePermissions('pos.leads.write') @Patch('wholesale-requests/:id')
  updateLeadAlias(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body(zodBody(bodySchema)) body: Body) {
    return this.crud.update(this.cfg('leads'), id, body, user);
  }
  @RequirePermissions('pos.leads.write') @Post('wholesale-leads/:id/convert') @HttpCode(200)
  convertLead(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.pos.convertLead(id, user); }
  @RequirePermissions('pos.leads.write') @Post('wholesale-requests/:id/convert') @HttpCode(200)
  convertLeadAlias(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.pos.convertLead(id, user); }
  @RequirePermissions('pos.leads.write') @Delete('wholesale-leads/:id')
  deleteLead(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.crud.remove(this.cfg('leads'), id, user); }

  // Inventory (same shared warehouse as admin)
  @RequirePermissions('inventory.read') @Get('inventory')
  inventory(@Query() query: Record<string, unknown>) { return this.admin.inventory(query); }
  @RequirePermissions('inventory.read') @Get('inventory/variants/:id/movements')
  variantMovements(@Param('id') id: string, @Query() query: Record<string, unknown>) { return this.admin.variantMovements(id, query); }
  @RequirePermissions('inventory.write') @Post('inventory/adjustments') @HttpCode(201)
  inventoryAdjustment(@CurrentUser() user: AuthUser,
    @Body(zodBody(z.object({ variantId: z.string().min(1), delta: z.number().int(), reason: z.string().min(2), note: z.string().optional() })))
    body: { variantId: string; delta: number; reason: string; note?: string }) {
    return this.admin.inventoryAdjustment(body, user);
  }
  @RawResponse() @RequirePermissions('inventory.read') @Get('inventory/export')
  async inventoryExport(@Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.admin.inventoryXlsx(query), 'inventory.xlsx');
  }

  // Reports (computed live, Jalali grouping, xlsx + printable HTML)
  @RequirePermissions('pos.reports.read') @Get('reports')
  reportsIndex() { return { kinds: ['sales', 'purchases', 'cheques', 'payments', 'balances'] }; }
  @RequirePermissions('pos.reports.read') @Get('reports/:kind')
  report(@Param('kind') kind: string, @Query() query: Record<string, unknown>) { return this.pos.reports(kind, query); }
  @RawResponse() @RequirePermissions('pos.reports.read') @Get('reports/:kind/export')
  async reportExport(@Param('kind') kind: string, @Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    sendXlsx(res, await this.pos.reportXlsx(kind, query), `pos-${kind}-report.xlsx`);
  }
  @RawResponse() @RequirePermissions('pos.reports.read') @Get('reports/:kind/print')
  async reportPrint(@Param('kind') kind: string, @Query() query: Record<string, unknown>, @Res() res: ReplyLike) {
    const report = await this.pos.reports(kind, query);
    const rows = (report.rows ?? []) as Array<Record<string, unknown>>;
    const keys = rows.length ? Object.keys(rows[0] ?? {}) : [];
    const { printableHtml } = await import('../core/export');
    res.header('content-type', 'text/html; charset=utf-8');
    res.send(printableHtml({
      title: `گزارش ${kind}`, number: kind, date: new Date(),
      storeName: await this.core.setting('storeName', 'الماس اخوان'),
      items: rows.slice(0, 200).map((r) => ({
        description: keys.map((k) => `${k}: ${String(r[k] ?? '')}`).join(' | '),
        quantity: 1, unitPrice: 0n, lineTotal: 0n,
      })),
      subtotal: 0n, total: 0n,
    }));
  }

  // POS settings (store info, currency, invoice prefix/footer, reminders, notifications)
  @RequirePermissions('pos.settings.read') @Get('settings')
  async posSettings() {
    const rows = await this.prisma.siteSetting.findMany({ where: { group: 'pos' } });
    const out: Record<string, unknown> = {
      currency: 'IRT', invoicePrefix: 'F-', showPhoneOnInvoice: true, showAddressOnInvoice: true,
      chequeReminderDays: 3, notificationsEnabled: true,
    };
    for (const row of rows) out[row.key.replace(/^pos\./, '')] = row.value;
    return out;
  }
  @RequirePermissions('pos.settings.write') @Put('settings')
  savePosSettings(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.writePosSettings(body, user); }
  @RequirePermissions('pos.settings.write') @Patch('settings')
  patchPosSettings(@CurrentUser() user: AuthUser, @Body(zodBody(bodySchema)) body: Body) { return this.writePosSettings(body, user); }
  protected async writePosSettings(body: Body, user: AuthUser) {
    await this.prisma.$transaction(async (tx) => {
      for (const [key, value] of Object.entries(body)) {
        const fullKey = key.startsWith('pos.') ? key : `pos.${key}`;
        await tx.siteSetting.upsert({
          where: { key: fullKey }, create: { key: fullKey, value: value as never, group: 'pos' },
          update: { value: value as never, group: 'pos' },
        });
      }
      await this.core.audit(user.id, 'pos.settings.update', 'SiteSetting', 'pos', { keys: Object.keys(body) }, undefined, tx);
    });
    return this.posSettings();
  }
}

@ApiTags('pos')
@ApiBearerAuth()
@AdminOnly()
@Controller('pos')
export class PosController extends PosBase {}

@ApiTags('pos')
@ApiBearerAuth()
@AdminOnly()
@Controller('in-store')
export class InStoreController extends PosBase {}
