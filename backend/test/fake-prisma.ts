/* In-memory Prisma fake for tests (no Postgres/Redis/Docker needed locally).
 * Supports the delegate surface the services use: CRUD, where matching
 * (eq/OR/AND/contains/gte/lte/lt/in/not), orderBy, skip/take, include for the
 * relations below, aggregate/groupBy, upsert, $transaction, $queryRaw (stock lock).
 * Real DB behaviour is covered by running the same flows against docker-compose
 * Postgres (see README "Testing"). */
import { randomUUID } from 'node:crypto';

type Row = Record<string, unknown>;
const RELATIONS: Record<string, Record<string, { model: string; fk?: string; many?: boolean; inverseFk?: string }>> = {
  user: {
    role: { model: 'role', fk: 'roleId' }, party: { model: 'party', inverseFk: 'userId' },
    addresses: { model: 'address', inverseFk: 'userId', many: true },
    orders: { model: 'order', inverseFk: 'userId', many: true },
  },
  role: { permissions: { model: 'rolePermission', inverseFk: 'roleId', many: true } },
  rolePermission: { permission: { model: 'permission', fk: 'permissionId' }, role: { model: 'role', fk: 'roleId' } },
  category: { products: { model: 'product', inverseFk: 'categoryId', many: true } },
  product: {
    category: { model: 'category', fk: 'categoryId' },
    variants: { model: 'productVariant', inverseFk: 'productId', many: true },
    images: { model: 'productImage', inverseFk: 'productId', many: true },
    specs: { model: 'productSpec', inverseFk: 'productId', many: true },
    faqs: { model: 'productFaq', inverseFk: 'productId', many: true },
    reviews: { model: 'review', inverseFk: 'productId', many: true },
  },
  productVariant: {
    product: { model: 'product', fk: 'productId' },
    movements: { model: 'stockMovement', inverseFk: 'variantId', many: true },
  },
  cart: {
    coupon: { model: 'coupon', fk: 'couponId' },
    items: { model: 'cartItem', inverseFk: 'cartId', many: true },
    user: { model: 'user', fk: 'userId' },
  },
  cartItem: { variant: { model: 'productVariant', fk: 'variantId' }, cart: { model: 'cart', fk: 'cartId' } },
  order: {
    user: { model: 'user', fk: 'userId' }, coupon: { model: 'coupon', fk: 'couponId' },
    shippingMethod: { model: 'shippingMethod', fk: 'shippingMethodId' },
    items: { model: 'orderItem', inverseFk: 'orderId', many: true },
    history: { model: 'orderStatusHistory', inverseFk: 'orderId', many: true },
    payments: { model: 'payment', inverseFk: 'orderId', many: true },
  },
  orderItem: { order: { model: 'order', fk: 'orderId' }, product: { model: 'product', fk: 'productId' }, variant: { model: 'productVariant', fk: 'variantId' } },
  payment: { order: { model: 'order', fk: 'orderId' } },
  review: { product: { model: 'product', fk: 'productId' }, user: { model: 'user', fk: 'userId' } },
  ticket: {
    customer: { model: 'user', fk: 'customerId' },
    messages: { model: 'ticketMessage', inverseFk: 'ticketId', many: true },
    order: { model: 'order', fk: 'orderId' },
  },
  blogPost: { category: { model: 'blogCategory', fk: 'categoryId' } },
  blogCategory: { posts: { model: 'blogPost', inverseFk: 'categoryId', many: true } },
  party: {
    user: { model: 'user', fk: 'userId' },
    salesInvoices: { model: 'salesInvoice', inverseFk: 'partyId', many: true },
  },
  salesInvoice: {
    party: { model: 'party', fk: 'partyId' },
    items: { model: 'salesInvoiceItem', inverseFk: 'invoiceId', many: true },
    paymentDocs: { model: 'paymentDoc', inverseFk: 'invoiceId', many: true },
    cheques: { model: 'cheque', inverseFk: 'relatedInvoiceId', many: true },
  },
  purchase: {
    supplier: { model: 'party', fk: 'supplierId' },
    items: { model: 'purchaseItem', inverseFk: 'purchaseId', many: true },
    paymentDocs: { model: 'paymentDoc', inverseFk: 'purchaseId', many: true },
  },
  cheque: { owner: { model: 'party', fk: 'ownerPartyId' }, relatedInvoice: { model: 'salesInvoice', fk: 'relatedInvoiceId' } },
  paymentDoc: {
    party: { model: 'party', fk: 'partyId' }, cheque: { model: 'cheque', fk: 'chequeId' },
    invoice: { model: 'salesInvoice', fk: 'invoiceId' },
  },
  wishlistItem: { product: { model: 'product', fk: 'productId' }, user: { model: 'user', fk: 'userId' } },
  stockMovement: { variant: { model: 'productVariant', fk: 'variantId' } },
  refreshToken: { user: { model: 'user', fk: 'userId' } },
  couponRedemption: { coupon: { model: 'coupon', fk: 'couponId' }, order: { model: 'order', fk: 'orderId' } },
  wallet: { user: { model: 'user', fk: 'userId' }, transactions: { model: 'walletTransaction', inverseFk: 'walletId', many: true } },
  walletTransaction: { wallet: { model: 'wallet', fk: 'walletId' }, order: { model: 'order', fk: 'orderId' } },
  auditLog: { actor: { model: 'user', fk: 'actorId' } },
};


const DEFAULTS: Record<string, Row> = {
  cart: { status: 'ACTIVE', couponId: null, guestToken: null, userId: null },
  user: { status: 'ACTIVE', type: 'CUSTOMER', email: null, nationalId: null, roleId: null, failedLogins: 0, lockedUntil: null, lastLoginAt: null, passwordHash: null, notifySms: true, notifyEmail: true },
  product: { status: 'DRAFT', ratingAvg: 0, reviewCount: 0, salesCount: 0, badges: [], manageStock: true, saleUnit: 'bag' },
  productVariant: { reservedStock: 0, lowStockThreshold: 5, active: true, isDefault: false, compareAtPrice: null },
  order: { status: 'PENDING_REVIEW', paymentStatus: 'UNPAID', discountTotal: 0n, shippingCost: 0n, couponId: null, idempotencyKey: null },
  payment: { status: 'INITIATED', authority: null, refId: null, paidAt: null },
  coupon: { usedCount: 0, status: 'ACTIVE', oncePerCustomer: false, minOrderAmount: 0n },
  ticket: { status: 'IN_REVIEW', priority: 'NORMAL', section: 'OTHER', orderId: null },
  review: { status: 'PENDING' },
  party: { type: 'CUSTOMER', openingBalance: 0n, openingBalanceType: 'NONE', isActive: true, userId: null, mobile: null },
  salesInvoice: { status: 'UNPAID', discount: 0n, paidAmount: 0n, paymentMethod: 'CASH' },
  purchase: { receiptStatus: 'PENDING', paidAmount: 0n, shippingCost: 0n, updateInventory: true, inventoryApplied: false },
  cheque: { status: 'PENDING', reminderEnabled: true, reminderDaysBefore: 3, reminderSentAt: null, relatedInvoiceId: null },
  paymentDoc: { status: 'RECORDED', method: 'CASH', postToAccount: true, chequeId: null, invoiceId: null, purchaseId: null },
  wholesaleLead: { status: 'NEW', convertedPartyId: null },
  otpCode: { attempts: 0, consumedAt: null },
  refreshToken: { revokedAt: null },
  stockReservation: { status: 'ACTIVE' },
  address: { isDefault: false },
  category: { status: 'ACTIVE', sortOrder: 0 },
  banner: { status: 'DRAFT', sortOrder: 0, startsAt: null, endsAt: null },
  blogPost: { status: 'DRAFT', viewCount: 0, readingMinutes: 1, publishedAt: null },
  newsletterSubscriber: { status: 'ACTIVE', email: null, mobile: null },
  contactMessage: { status: 'NEW', ticketId: null },
  smsTemplate: { enabled: true },
  shippingMethod: { active: true, sortOrder: 0, freeShippingThreshold: null },
  faq: { active: true, sortOrder: 0 },
  homeSection: { enabled: true, sortOrder: 0 },
  pageContentBlock: { active: true, sortOrder: 0 },
  socialLink: { active: true, sortOrder: 0 },
  notification: { userId: null, readAt: null },
  ledgerEntry: { debit: 0n, credit: 0n },
  wallet: { balance: 0n },
  walletTransaction: { status: 'COMPLETED', refType: null, refId: null, orderId: null, gateway: null, authority: null, gatewayRefId: null, idempotencyKey: null, description: null, completedAt: null },
};

function matchValue(actual: unknown, expected: unknown): boolean {
  if (expected === null) return actual === null || actual === undefined;
  if (expected instanceof Date) return actual instanceof Date && actual.getTime() === expected.getTime();
  if (typeof expected === 'object') {
    const e = expected as Record<string, unknown>;
    if ('contains' in e) return String(actual ?? '').toLowerCase().includes(String(e.contains).toLowerCase());
    if ('in' in e) return (e.in as unknown[]).includes(actual);
    if ('notIn' in e) return !(e.notIn as unknown[]).includes(actual);
    if ('not' in e) return !matchValue(actual, e.not);
    if ('gte' in e && !(actual !== undefined && (actual as never) >= (e.gte as never))) return false;
    if ('lte' in e && !(actual !== undefined && (actual as never) <= (e.lte as never))) return false;
    if ('gt' in e && !(actual !== undefined && (actual as never) > (e.gt as never))) return false;
    if ('lt' in e && !(actual !== undefined && (actual as never) < (e.lt as never))) return false;
    if ('equals' in e) return actual === e.equals;
    if (Object.keys(e).every((k) => ['gte', 'lte', 'gt', 'lt', 'in', 'notIn', 'not', 'contains', 'mode', 'equals'].includes(k))) return true;
    return true; // relation filter handled by caller
  }
  return actual === expected;
}

export class FakePrisma {
  tables = new Map<string, Row[]>();
  [key: string]: unknown;

  constructor() {
    const models = [
      'role', 'permission', 'rolePermission', 'user', 'otpCode', 'refreshToken', 'address',
      'category', 'product', 'productVariant', 'productImage', 'productSpec', 'productFaq',
      'review', 'wishlistItem', 'cart', 'cartItem', 'shippingMethod', 'coupon', 'couponRedemption',
      'order', 'orderItem', 'orderStatusHistory', 'payment', 'stockReservation', 'stockMovement',
      'ticket', 'ticketMessage', 'contactMessage', 'blogCategory', 'blogPost', 'newsletterSubscriber',
      'banner', 'pageContentBlock', 'homeSection', 'faq', 'siteSetting', 'socialLink', 'paymentSetting',
      'smsTemplate', 'smsLog', 'wholesaleLead', 'notification', 'auditLog', 'idempotencyKey', 'sequenceCounter',
      'party', 'salesInvoice', 'salesInvoiceItem', 'purchase', 'purchaseItem', 'cheque', 'paymentDoc', 'ledgerEntry', 'wallet', 'walletTransaction',
    ];
    for (const model of models) {
      this.tables.set(model, []);
      (this as Record<string, unknown>)[model] = this.delegate(model);
    }
  }

  rows(model: string): Row[] { return this.tables.get(model) ?? []; }
  seed(model: string, rows: Row[]): Row[] {
    const created = rows.map((r) => this.insert(model, r));
    return created;
  }
  private insert(model: string, data: Row): Row {
    const row: Row = {
      ...(DEFAULTS[model] ?? {}),
      id: (data.id as string) ?? randomUUID(),
      createdAt: data.createdAt ?? new Date(),
      updatedAt: data.updatedAt ?? new Date(),
      deletedAt: data.deletedAt ?? null,
      ...data,
    };
    // nested creates: { items: { create: [...] } } / { messages: { create: {...} } }
    const nested: Array<[string, unknown]> = [];
    for (const [key, value] of Object.entries(row)) {
      if (value && typeof value === 'object' && !(value instanceof Date) && !Array.isArray(value) && 'create' in (value as Row)) {
        nested.push([key, (value as Row).create]);
        delete row[key];
      }
      if (value && typeof value === 'object' && 'connect' in (value as Row)) {
        row[`${key}Id`] = ((value as Row).connect as Row).id;
        delete row[key];
      }
    }
    this.rows(model).push(row);
    for (const [relName, createData] of nested) {
      const rel = RELATIONS[model]?.[relName];
      if (!rel) continue;
      const list = Array.isArray(createData) ? createData : [createData];
      for (const item of list) {
        this.insert(rel.model, { ...(item as Row), [rel.inverseFk as string]: row.id });
      }
    }
    return row;
  }

  private matches(model: string, row: Row, where: Row = {}): boolean {
    for (const [key, expected] of Object.entries(where)) {
      if (expected === undefined) continue;
      if (key === 'OR') {
        if (!(expected as Row[]).some((w) => this.matches(model, row, w))) return false;
        continue;
      }
      if (key === 'AND') {
        if (!(expected as Row[]).every((w) => this.matches(model, row, w))) return false;
        continue;
      }
      if (key === 'NOT') {
        if (this.matches(model, row, expected as Row)) return false;
        continue;
      }
      const rel = RELATIONS[model]?.[key];
      if (rel && expected && typeof expected === 'object') {
        const e = expected as Row;
        if (rel.many) {
          const children = this.rows(rel.model).filter((c) => c[rel.inverseFk as string] === row.id);
          if (e.some && !children.some((c) => this.matches(rel.model, c, e.some as Row))) return false;
          if (e.none && children.some((c) => this.matches(rel.model, c, e.none as Row))) return false;
          continue;
        }
        const parent = this.rows(rel.model).find((c) => c.id === row[rel.fk as string]);
        if (!parent || !this.matches(rel.model, parent, e)) return false;
        continue;
      }
      // composite unique where e.g. cartId_variantId: { cartId, variantId }
      if (expected && typeof expected === 'object' && !(expected instanceof Date) && key.includes('_')) {
        if (!Object.entries(expected as Row).every(([k, v]) => row[k] === v)) return false;
        continue;
      }
      if (!matchValue(row[key], expected)) return false;
    }
    return true;
  }

  private withInclude(model: string, row: Row, include?: Row, select?: Row): Row {
    let out: Row = { ...row };
    if (include) {
      for (const [relName, spec] of Object.entries(include)) {
        if (relName === '_count') {
          const countSpec = (spec as Row).select as Row;
          const counts: Row = {};
          for (const [counted, spec] of Object.entries(countSpec ?? {})) {
            const rel = RELATIONS[model]?.[counted];
            const where = spec && typeof spec === 'object' ? (spec as Row).where as Row | undefined : undefined;
            counts[counted] = rel
              ? this.rows(rel.model).filter((c) =>
                  c[rel.inverseFk as string] === row.id && (!where || this.matches(rel.model, c, where))).length
              : 0;
          }
          out._count = counts;
          continue;
        }
        const rel = RELATIONS[model]?.[relName];
        if (!rel) { out[relName] = relName.endsWith('s') ? [] : null; continue; }
        const specObj = spec === true ? {} : (spec as Row);
        if (rel.many) {
          let children = this.rows(rel.model).filter((c) => c[rel.inverseFk as string] === row.id);
          if (specObj.where) children = children.filter((c) => this.matches(rel.model, c, specObj.where as Row));
          children = this.sortRows(children, specObj.orderBy as Row | Row[] | undefined);
          if (specObj.take) children = children.slice(0, specObj.take as number);
          out[relName] = children.map((c) => this.withInclude(rel.model, c, specObj.include as Row | undefined, specObj.select as Row | undefined));
        } else {
          const parent = this.rows(rel.model).find((c) => c.id === row[rel.fk as string]);
          out[relName] = parent
            ? this.withInclude(rel.model, parent, specObj.include as Row | undefined, specObj.select as Row | undefined)
            : null;
        }
      }
    }
    if (select) {
      const picked: Row = {};
      for (const key of Object.keys(select)) if (key in out) picked[key] = out[key];
      out = picked;
    }
    return out;
  }

  private sortRows(rows: Row[], orderBy?: Row | Row[]): Row[] {
    if (!orderBy) return rows;
    const specs = Array.isArray(orderBy) ? orderBy : [orderBy];
    return [...rows].sort((a, b) => {
      for (const spec of specs) {
        for (const [field, dir] of Object.entries(spec)) {
          if (typeof dir === 'object') continue;
          const av = a[field] as never; const bv = b[field] as never;
          if (av < bv) return dir === 'desc' ? 1 : -1;
          if (av > bv) return dir === 'desc' ? -1 : 1;
        }
      }
      return 0;
    });
  }

  private applyData(row: Row, data: Row): Row {
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined) continue;
      if (value && typeof value === 'object' && !(value instanceof Date) && !Array.isArray(value)) {
        const v = value as Row;
        if ('increment' in v) { row[key] = ((row[key] as number) ?? 0) + (v.increment as number); continue; }
        if ('decrement' in v) { row[key] = ((row[key] as number) ?? 0) - (v.decrement as number); continue; }
        if ('connect' in v) { row[`${key}Id`] = (v.connect as Row).id; continue; }
        if ('create' in v) continue;
      }
      row[key] = value;
    }
    row.updatedAt = new Date();
    return row;
  }

  private delegate(model: string) {
    // Delegate methods are plain object methods, so capture the fake explicitly.
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    return {
      async findMany(args: Row = {}): Promise<Row[]> {
        let rows = self.rows(model).filter((r) => self.matches(model, r, (args.where as Row) ?? {}));
        if (args.distinct) {
          const fields = args.distinct as string[];
          const seen = new Set<string>();
          rows = rows.filter((r) => {
            const key = fields.map((f) => String(r[f])).join('|');
            if (seen.has(key)) return false;
            seen.add(key); return true;
          });
        }
        rows = self.sortRows(rows, args.orderBy as Row | Row[] | undefined);
        const skip = (args.skip as number) ?? 0;
        const take = args.take as number | undefined;
        rows = rows.slice(skip, take !== undefined ? skip + take : undefined);
        return rows.map((r) => self.withInclude(model, r, args.include as Row | undefined, args.select as Row | undefined));
      },
      async findFirst(args: Row = {}): Promise<Row | null> {
        const rows = await this.findMany({ ...args, take: 1 });
        return rows[0] ?? null;
      },
      async findUnique(args: Row): Promise<Row | null> {
        return this.findFirst(args);
      },
      async findUniqueOrThrow(args: Row): Promise<Row> {
        const row = await this.findFirst(args);
        if (!row) throw new Error(`${model} not found`);
        return row;
      },
      async count(args: Row = {}): Promise<number> {
        return self.rows(model).filter((r) => self.matches(model, r, (args.where as Row) ?? {})).length;
      },
      async create(args: Row): Promise<Row> {
        const row = self.insert(model, { ...(args.data as Row) });
        return self.withInclude(model, row, args.include as Row | undefined, args.select as Row | undefined);
      },
      async createMany(args: Row): Promise<{ count: number }> {
        const data = args.data as Row[];
        for (const d of data) self.insert(model, d);
        return { count: data.length };
      },
      async update(args: Row): Promise<Row> {
        const row = self.rows(model).find((r) => self.matches(model, r, args.where as Row));
        if (!row) throw new Error(`${model} to update not found`);
        self.applyData(row, args.data as Row);
        return self.withInclude(model, row, args.include as Row | undefined, args.select as Row | undefined);
      },
      async updateMany(args: Row): Promise<{ count: number }> {
        const rows = self.rows(model).filter((r) => self.matches(model, r, (args.where as Row) ?? {}));
        for (const row of rows) self.applyData(row, args.data as Row);
        return { count: rows.length };
      },
      async upsert(args: Row): Promise<Row> {
        const existing = self.rows(model).find((r) => self.matches(model, r, args.where as Row));
        if (existing) {
          self.applyData(existing, args.update as Row);
          return self.withInclude(model, existing, args.include as Row | undefined);
        }
        const row = self.insert(model, { ...(args.create as Row) });
        return self.withInclude(model, row, args.include as Row | undefined);
      },
      async delete(args: Row): Promise<Row> {
        const idx = self.rows(model).findIndex((r) => self.matches(model, r, args.where as Row));
        if (idx < 0) throw new Error(`${model} to delete not found`);
        const [removed] = self.rows(model).splice(idx, 1);
        return removed as Row;
      },
      async deleteMany(args: Row = {}): Promise<{ count: number }> {
        const before = self.rows(model).length;
        const kept = self.rows(model).filter((r) => !self.matches(model, r, (args.where as Row) ?? {}));
        self.tables.set(model, kept);
        return { count: before - kept.length };
      },
      async aggregate(args: Row): Promise<Row> {
        const rows = self.rows(model).filter((r) => self.matches(model, r, (args.where as Row) ?? {}));
        const out: Row = { _count: rows.length };
        if (args._sum) {
          const sums: Row = {};
          for (const field of Object.keys(args._sum as Row)) {
            sums[field] = rows.reduce((acc: bigint, r) => acc + BigInt((r[field] as bigint | number) ?? 0), 0n);
          }
          out._sum = sums;
        }
        return out;
      },
      async groupBy(args: Row): Promise<Row[]> {
        const rows = self.rows(model).filter((r) => self.matches(model, r, (args.where as Row) ?? {}));
        const by = args.by as string[];
        const groups = new Map<string, Row[]>();
        for (const row of rows) {
          const key = by.map((f) => String(row[f])).join('|');
          groups.set(key, [...(groups.get(key) ?? []), row]);
        }
        return [...groups.values()].map((group) => {
          const out: Row = {};
          for (const f of by) out[f] = group[0]?.[f];
          if (args._sum) {
            const sums: Row = {};
            for (const field of Object.keys(args._sum as Row)) {
              sums[field] = group.reduce((acc: number, r) => acc + Number(r[field] ?? 0), 0);
              if (typeof group[0]?.[field] === 'bigint') sums[field] = BigInt(sums[field] as number);
            }
            out._sum = sums;
          }
          out._count = group.length;
          return out;
        });
      },
    };
  }

  async $transaction<T>(fn: (tx: FakePrisma) => Promise<T> | T): Promise<T> {
    return fn(this);
  }
  async $queryRaw<T>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T> {
    const sql = strings.join('?');
    if (sql.includes('ProductVariant')) {
      const variantId = values.find((v) => typeof v === 'string');
      const variant = this.rows('productVariant').find((v) => v.id === variantId);
      if (!variant) return [] as T;
      return [{
        id: variant.id, stock: variant.stock, reservedStock: variant.reservedStock ?? 0,
        lowStockThreshold: variant.lowStockThreshold ?? 5, manageStock: true,
      }] as T;
    }
    if (sql.includes('SELECT 1')) return [{ '?column?': 1 }] as T;
    return [] as T;
  }
  async $connect(): Promise<void> { /* noop */ }
  async $disconnect(): Promise<void> { /* noop */ }
  async isReady(): Promise<boolean> { return true; }
}
