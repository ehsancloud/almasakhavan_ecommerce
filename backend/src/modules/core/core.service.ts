import { Injectable, Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { applyStockDelta, partyBalance } from '../../common/domain';
import { err } from '../../common/errors';

type Tx = Prisma.TransactionClient;

/** Cross-cutting domain services: sequences, audit, stock (kardex), ledger. */
@Injectable()
export class CoreService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Transactional human-readable numbers: order #10025, ticket #238, F-1042, P-205, R-308. */
  async nextNumber(tx: Tx, key: string, start: number, format: (n: number) => string): Promise<string> {
    const counter = await tx.sequenceCounter.upsert({
      where: { key },
      create: { key, value: start },
      update: { value: { increment: 1 } },
    });
    // On create, value=start is the first issued number; on update it was incremented.
    return format(counter.value);
  }
  orderNumber(tx: Tx): Promise<string> { return this.nextNumber(tx, 'order', 10001, (n) => `#${n}`); }
  ticketNumber(tx: Tx): Promise<string> { return this.nextNumber(tx, 'ticket', 201, (n) => `#${n}`); }
  async invoiceNumber(tx: Tx): Promise<string> {
    const prefix = await this.setting<string>('pos.invoicePrefix', 'F-');
    return this.nextNumber(tx, 'sales-invoice', 1001, (n) => `${prefix}${n}`);
  }
  purchaseNumber(tx: Tx): Promise<string> { return this.nextNumber(tx, 'purchase', 201, (n) => `P-${n}`); }
  paymentDocNumber(tx: Tx): Promise<string> { return this.nextNumber(tx, 'payment-doc', 301, (n) => `R-${n}`); }

  async setting<T>(key: string, fallback: T): Promise<T> {
    const row = await this.prisma.siteSetting.findUnique({ where: { key } }).catch(() => null);
    return row ? (row.value as T) : fallback;
  }

  async audit(actorId: string | null, action: string, entity: string, entityId?: string, meta?: unknown, ip?: string, tx?: Tx): Promise<void> {
    const client = tx ?? this.prisma;
    await client.auditLog.create({
      data: { actorId, action, entity, entityId, meta: (meta ?? undefined) as Prisma.InputJsonValue | undefined, ip },
    }).catch(() => undefined); // audit must never break the mutation it describes... within tx it is part of it
  }

  async notifyAdmins(type: string, title: string, body?: string, link?: string, tx?: Tx): Promise<void> {
    const client = tx ?? this.prisma;
    await client.notification.create({ data: { type, title, body, link } }).catch(() => undefined);
  }

  /**
   * The ONLY way stock changes. Row-locks the variant (SELECT ... FOR UPDATE),
   * refuses negative stock, writes the kardex movement with balanceAfter.
   */
  async moveStock(
    tx: Tx,
    input: { variantId: string; delta: number; reason: Prisma.StockMovementCreateInput['reason']; refType?: string; refId?: string; note?: string; actorId?: string },
  ): Promise<{ stock: number; reservedStock: number }> {
    const rows = await tx.$queryRaw<Array<{ id: string; stock: number; reservedStock: number; lowStockThreshold: number; manageStock: boolean }>>`
      SELECT v.id, v.stock, v."reservedStock", v."lowStockThreshold", p."manageStock"
      FROM "ProductVariant" v JOIN "Product" p ON p.id = v."productId"
      WHERE v.id = ${input.variantId} FOR UPDATE`;
    const variant = rows[0];
    if (!variant) throw err.notFound('تنوع محصول');
    if (!variant.manageStock && input.delta < 0) {
      // unmanaged stock: still record movement, do not block sale
      const balanceAfter = variant.stock + input.delta;
      await tx.productVariant.update({ where: { id: variant.id }, data: { stock: balanceAfter } });
      await tx.stockMovement.create({ data: { ...input, balanceAfter } });
      return { stock: balanceAfter, reservedStock: variant.reservedStock };
    }
    let balanceAfter: number;
    try {
      balanceAfter = applyStockDelta(variant.stock, input.delta);
    } catch {
      throw err.conflict('INSUFFICIENT_STOCK', 'موجودی انبار کافی نیست');
    }
    await tx.productVariant.update({ where: { id: variant.id }, data: { stock: balanceAfter } });
    await tx.stockMovement.create({ data: { ...input, balanceAfter } });
    if (balanceAfter - variant.reservedStock <= variant.lowStockThreshold) {
      await this.notifyAdmins('LOW_STOCK', 'هشدار کمبود موجودی', `موجودی یک تنوع محصول به ${balanceAfter} رسید`, '/admin/inventory', tx);
    }
    return { stock: balanceAfter, reservedStock: variant.reservedStock };
  }

  async reserveStock(tx: Tx, variantId: string, quantity: number, orderId: string, ttlMinutes: number): Promise<void> {
    const rows = await tx.$queryRaw<Array<{ stock: number; reservedStock: number }>>`
      SELECT stock, "reservedStock" FROM "ProductVariant" WHERE id = ${variantId} FOR UPDATE`;
    const v = rows[0];
    if (!v) throw err.notFound('تنوع محصول');
    if (v.stock - v.reservedStock < quantity) throw err.conflict('INSUFFICIENT_STOCK', 'موجودی کافی برای این محصول وجود ندارد');
    await tx.productVariant.update({ where: { id: variantId }, data: { reservedStock: { increment: quantity } } });
    await tx.stockReservation.create({
      data: { variantId, orderId, quantity, expiresAt: new Date(Date.now() + ttlMinutes * 60_000) },
    });
  }

  async releaseReservations(tx: Tx, orderId: string, status: 'RELEASED' | 'EXPIRED' | 'CONVERTED'): Promise<void> {
    const reservations = await tx.stockReservation.findMany({ where: { orderId, status: 'ACTIVE' } });
    for (const r of reservations) {
      await tx.productVariant.update({
        where: { id: r.variantId },
        data: { reservedStock: { decrement: r.quantity } },
      });
      await tx.stockReservation.update({ where: { id: r.id }, data: { status } });
    }
  }

  async postLedger(
    tx: Tx,
    input: { partyId: string; refType: string; refId?: string; debit?: bigint; credit?: bigint; note?: string; date?: Date },
  ): Promise<void> {
    await tx.ledgerEntry.create({
      data: {
        partyId: input.partyId, refType: input.refType, refId: input.refId,
        debit: input.debit ?? 0n, credit: input.credit ?? 0n, note: input.note, date: input.date ?? new Date(),
      },
    });
  }

  /** Reverse every ledger entry of a document (cancellation / cheque bounce). */
  async reverseLedger(tx: Tx, refType: string, refId: string, note: string): Promise<void> {
    const entries = await tx.ledgerEntry.findMany({ where: { refType, refId } });
    for (const e of entries) {
      await tx.ledgerEntry.create({
        data: { partyId: e.partyId, refType: 'REVERSAL', refId, debit: e.credit, credit: e.debit, note },
      });
    }
  }

  async partyBalance(partyId: string): Promise<bigint> {
    const party = await this.prisma.party.findUnique({ where: { id: partyId } });
    if (!party) throw err.notFound('طرف حساب');
    const agg = await this.prisma.ledgerEntry.aggregate({
      where: { partyId }, _sum: { debit: true, credit: true },
    });
    return partyBalance(party.openingBalance, party.openingBalanceType, [
      { debit: agg._sum.debit ?? 0n, credit: agg._sum.credit ?? 0n },
    ]);
  }
}
