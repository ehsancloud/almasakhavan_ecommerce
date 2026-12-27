import { Injectable, Inject } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CoreService } from './core.service';
import { ListQuery, dateRangeWhere, orderByFromSort, pageMeta } from '../../common/pagination';
import { err } from '../../common/errors';
import { serializeBigInt } from '../../common/http';
import { buildXlsx } from './export';
import { AuthUser } from '../../common/auth';

/**
 * Typed generic CRUD over a Prisma delegate for admin/POS tables that share the
 * list contract (page, limit<=100, q, status, from, to, sort), soft delete and
 * audit logging. Domain logic (checkout, payment, ledger, stock, auth) does NOT
 * use this — those live in explicit services.
 */
export interface CrudConfig {
  model: string; // prisma delegate name, e.g. 'banner'
  entity: string; // audit entity label
  searchFields: string[];
  sortFields: string[];
  statusField?: string;
  softDelete?: boolean;
  include?: Record<string, unknown>;
  /** Whitelist of writable fields; anything else in the body is dropped. */
  writable: string[];
  /** Fields that must be converted to BigInt (money). */
  moneyFields?: string[];
  dateFields?: string[];
  transformCreate?: (data: Record<string, unknown>) => Promise<Record<string, unknown>> | Record<string, unknown>;
  transformUpdate?: (data: Record<string, unknown>, existing: Record<string, unknown>) => Promise<Record<string, unknown>> | Record<string, unknown>;
}

interface Delegate {
  findMany: (args: Record<string, unknown>) => Promise<Array<Record<string, unknown>>>;
  findFirst: (args: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
  count: (args: Record<string, unknown>) => Promise<number>;
  create: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  update: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  delete: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

@Injectable()
export class CrudService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService, @Inject(CoreService) private readonly core: CoreService) {}

  private delegate(cfg: CrudConfig): Delegate {
    const d = (this.prisma as unknown as Record<string, unknown>)[cfg.model];
    if (!d) throw new Error(`Unknown prisma model ${cfg.model}`);
    return d as Delegate;
  }

  private pick(cfg: CrudConfig, body: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const field of cfg.writable) {
      if (body[field] === undefined) continue;
      let v: unknown = body[field];
      if (cfg.moneyFields?.includes(field) && v !== null) v = BigInt(Math.trunc(Number(v)));
      if (cfg.dateFields?.includes(field) && typeof v === 'string') v = new Date(v);
      out[field] = v;
    }
    return out;
  }

  private where(cfg: CrudConfig, q: ListQuery, extra: Record<string, unknown> = {}): Record<string, unknown> {
    const where: Record<string, unknown> = { ...extra, ...dateRangeWhere(q) };
    if (cfg.softDelete !== false) where.deletedAt = null;
    if (q.status && cfg.statusField) where[cfg.statusField] = q.status;
    if (q.q && cfg.searchFields.length) {
      where.OR = cfg.searchFields.map((f) => ({ [f]: { contains: q.q, mode: 'insensitive' } }));
    }
    return where;
  }

  async list(cfg: CrudConfig, q: ListQuery, extra: Record<string, unknown> = {}) {
    const d = this.delegate(cfg);
    const where = this.where(cfg, q, extra);
    const [items, total] = await Promise.all([
      d.findMany({
        where,
        orderBy: orderByFromSort(q.sort, cfg.sortFields),
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        include: cfg.include,
      }),
      d.count({ where }),
    ]);
    return { items, meta: pageMeta(q.page, q.limit, total) };
  }

  async get(cfg: CrudConfig, id: string): Promise<Record<string, unknown>> {
    const row = await this.delegate(cfg).findFirst({
      where: { id, ...(cfg.softDelete !== false ? { deletedAt: null } : {}) },
      include: cfg.include,
    });
    if (!row) throw err.notFound();
    return row;
  }

  async create(cfg: CrudConfig, body: Record<string, unknown>, actor?: AuthUser): Promise<Record<string, unknown>> {
    let data = this.pick(cfg, body);
    if (cfg.transformCreate) data = await cfg.transformCreate(data);
    const row = await this.delegate(cfg).create({ data, include: cfg.include });
    await this.core.audit(actor?.id ?? null, `${cfg.entity}.create`, cfg.entity, String(row.id), { keys: Object.keys(data) });
    return row;
  }

  async update(cfg: CrudConfig, id: string, body: Record<string, unknown>, actor?: AuthUser): Promise<Record<string, unknown>> {
    const existing = await this.get(cfg, id);
    let data = this.pick(cfg, body);
    if (cfg.transformUpdate) data = await cfg.transformUpdate(data, existing);
    const row = await this.delegate(cfg).update({ where: { id }, data, include: cfg.include });
    await this.core.audit(actor?.id ?? null, `${cfg.entity}.update`, cfg.entity, id, { keys: Object.keys(data) });
    return row;
  }

  async remove(cfg: CrudConfig, id: string, actor?: AuthUser): Promise<{ id: string; deleted: boolean }> {
    await this.get(cfg, id);
    if (cfg.softDelete !== false) {
      await this.delegate(cfg).update({ where: { id }, data: { deletedAt: new Date() } });
    } else {
      await this.delegate(cfg).delete({ where: { id } });
    }
    await this.core.audit(actor?.id ?? null, `${cfg.entity}.delete`, cfg.entity, id);
    return { id, deleted: true };
  }

  async exportXlsx(cfg: CrudConfig, q: ListQuery, extra: Record<string, unknown> = {}): Promise<Buffer> {
    const d = this.delegate(cfg);
    const rows = await d.findMany({
      where: this.where(cfg, q, extra),
      orderBy: orderByFromSort(q.sort, cfg.sortFields),
      take: 5000,
      include: cfg.include,
    });
    const serialized = serializeBigInt(rows) as Array<Record<string, unknown>>;
    const keys = serialized.length ? Object.keys(serialized[0] ?? {}).filter((k) => typeof serialized[0]?.[k] !== 'object') : ['id'];
    return buildXlsx(cfg.entity, keys.map((k) => ({ header: k, key: k })), serialized);
  }
}
