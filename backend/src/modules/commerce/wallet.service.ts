import { Injectable, HttpStatus, Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentService } from '../core/adapters';
import { AppError, err } from '../../common/errors';
import { loadEnv } from '../../config/env';

type Tx = Prisma.TransactionClient;

export const WALLET_DEPOSIT_MIN = 1_000;
export const WALLET_DEPOSIT_MAX = 100_000_000;

export interface WalletTxRow {
  id: string; type: string; status: string; amount: bigint; balanceAfter: bigint;
  refType: string | null; refId: string | null; orderId: string | null;
  gateway: string | null; gatewayRefId: string | null; description: string | null;
  createdAt: Date; completedAt: Date | null;
}

export function presentWalletTx(tx: WalletTxRow) {
  return {
    id: tx.id, type: tx.type, status: tx.status,
    amount: Number(tx.amount), balanceAfter: Number(tx.balanceAfter),
    refType: tx.refType, refId: tx.refId, orderId: tx.orderId,
    gateway: tx.gateway, gatewayRefId: tx.gatewayRefId,
    description: tx.description, createdAt: tx.createdAt, completedAt: tx.completedAt,
  };
}

/** Browser landing URL after a wallet-deposit gateway callback. */
export function buildWalletCallbackRedirectUrl(
  frontendUrl: string,
  status: 'paid' | 'failed' | 'canceled',
): string {
  const base = frontendUrl.replace(/\/+$/, '');
  return `${base}/account/wallet?deposit=${status}`;
}

/**
 * Customer wallet: a balance row plus a signed ledger (WalletTransaction).
 * Invariants: balance >= 0 always (conditional/atomic updates only), and for
 * COMPLETED rows sum(amount) == balance with balanceAfter chaining each entry.
 * Deposits credit ONLY on a verified gateway callback, exactly once.
 */
@Injectable()
export class WalletService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(PaymentService) private readonly payments: PaymentService,
  ) {}

  async getOrCreateWallet(userId: string) {
    return this.prisma.wallet.upsert({
      where: { userId }, create: { userId }, update: {},
    });
  }

  async getWallet(userId: string) {
    const wallet = await this.getOrCreateWallet(userId);
    const transactions = await this.prisma.walletTransaction.findMany({
      where: { walletId: wallet.id }, orderBy: { createdAt: 'desc' }, take: 50,
    });
    return {
      balance: Number(wallet.balance), currency: 'IRT',
      transactions: transactions.map(presentWalletTx),
    };
  }

  /** Admin view of a customer's wallet (balance + recent ledger). */
  async adminGetWallet(userId: string) {
    const user = await this.prisma.user.findFirst({ where: { id: userId, type: 'CUSTOMER' } });
    if (!user) throw err.notFound('مشتری');
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    const transactions = wallet
      ? await this.prisma.walletTransaction.findMany({
          where: { walletId: wallet.id }, orderBy: { createdAt: 'desc' }, take: 50,
        })
      : [];
    return {
      userId, balance: Number(wallet?.balance ?? 0n), currency: 'IRT',
      transactions: transactions.map(presentWalletTx),
    };
  }

  /**
   * Start a deposit: PENDING ledger row + gateway request. The balance is NOT
   * touched here; credit happens in depositCallback after verification.
   */
  async startDeposit(userId: string, amount: number, idempotencyKey?: string) {
    if (!Number.isInteger(amount) || amount < WALLET_DEPOSIT_MIN || amount > WALLET_DEPOSIT_MAX) {
      throw err.validation(
        `مبلغ شارژ کیف پول باید بین ${WALLET_DEPOSIT_MIN.toLocaleString('fa-IR')} تا ${WALLET_DEPOSIT_MAX.toLocaleString('fa-IR')} تومان باشد`,
      );
    }
    if (idempotencyKey) {
      const existing = await this.prisma.walletTransaction.findUnique({ where: { idempotencyKey } });
      if (existing) {
        if (existing.userId !== userId) throw err.conflict('IDEMPOTENCY_CONFLICT', 'کلید یکتایی قبلاً استفاده شده است');
        return this.depositRedirect(existing.id);
      }
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw err.notFound('کاربر');
    const wallet = await this.getOrCreateWallet(userId);
    const gateway = await this.payments.gateway();
    const tx = await this.prisma.walletTransaction.create({
      data: {
        walletId: wallet.id, userId, type: 'DEPOSIT', status: 'PENDING',
        amount: BigInt(amount), balanceAfter: wallet.balance,
        refType: 'GATEWAY', gateway: gateway.name, idempotencyKey,
        description: 'شارژ کیف پول',
      },
    });
    const callbackUrl = this.depositCallbackUrl(tx.id);
    const req = await gateway.request({
      amountToman: BigInt(amount),
      description: 'شارژ کیف پول — الماس اخوان',
      callbackUrl, mobile: user.mobile, email: user.email ?? undefined,
    });
    await this.prisma.walletTransaction.update({
      where: { id: tx.id }, data: { authority: req.authority },
    });
    return {
      paymentId: tx.id, authority: req.authority, amount,
      redirectUrl: req.redirectUrl, balance: Number(wallet.balance),
    };
  }

  private depositCallbackUrl(txId: string): string {
    // Derive from the order-payment callback so one env var configures both:
    // .../api/v1/payments/callback -> .../api/v1/account/wallet/deposit/callback
    const base = loadEnv().PAYMENT_CALLBACK_URL;
    const url = base.includes('/payments/callback')
      ? base.replace('/payments/callback', '/account/wallet/deposit/callback')
      : `${base.replace(/\/+$/, '')}/wallet-deposit`;
    return `${url}${url.includes('?') ? '&' : '?'}paymentId=${txId}`;
  }

  private async depositRedirect(txId: string) {
    const tx = await this.prisma.walletTransaction.findUnique({ where: { id: txId } });
    if (!tx) throw err.notFound('پرداخت');
    const wallet = await this.prisma.wallet.findUnique({ where: { id: tx.walletId } });
    if (tx.status === 'COMPLETED') {
      return { paymentId: tx.id, authority: tx.authority, amount: Number(tx.amount), redirectUrl: null, balance: Number(wallet?.balance ?? 0n), alreadyVerified: true };
    }
    const gateway = await this.payments.gateway();
    const redirectUrl = tx.authority
      ? gateway.name === 'SANDBOX'
        ? `${this.depositCallbackUrl(tx.id)}&Authority=${tx.authority}&Status=OK`
        : `https://${(gateway.sandbox ?? loadEnv().ZARINPAL_SANDBOX) ? 'sandbox' : 'payment'}.zarinpal.com/pg/StartPay/${tx.authority}`
      : null;
    return { paymentId: tx.id, authority: tx.authority, amount: Number(tx.amount), redirectUrl, balance: Number(wallet?.balance ?? 0n) };
  }

  /** Idempotent, verified-only deposit credit. Safe to call repeatedly. */
  async depositCallback(input: { paymentId?: string; authority?: string; status?: string }) {
    const tx = input.paymentId
      ? await this.prisma.walletTransaction.findUnique({ where: { id: input.paymentId } })
      : input.authority
        ? await this.prisma.walletTransaction.findUnique({ where: { authority: input.authority } })
        : null;
    if (!tx || tx.type !== 'DEPOSIT') throw err.notFound('پرداخت شارژ کیف پول');
    if (tx.status === 'COMPLETED') {
      const wallet = await this.prisma.wallet.findUnique({ where: { id: tx.walletId } });
      return { ok: true, alreadyVerified: true, amount: Number(tx.amount), balance: Number(wallet?.balance ?? tx.balanceAfter) };
    }
    if (input.status && !['OK', 'ok'].includes(input.status)) {
      await this.prisma.walletTransaction.updateMany({
        where: { id: tx.id, status: 'PENDING' }, data: { status: 'FAILED' },
      });
      return { ok: false, amount: Number(tx.amount) };
    }
    if (!tx.authority) throw err.validation('شناسه پرداخت (authority) وجود ندارد');
    if (input.authority && input.authority !== tx.authority) {
      return { ok: false, amount: Number(tx.amount) };
    }
    const gateway = await this.payments.gateway();
    const verified = await gateway.verify({ authority: tx.authority, amountToman: tx.amount });
    if (!verified.ok) {
      await this.prisma.walletTransaction.updateMany({
        where: { id: tx.id, status: 'PENDING' },
        data: { status: 'FAILED', rawResponse: verified.raw as Prisma.InputJsonValue },
      });
      return { ok: false, amount: Number(tx.amount) };
    }
    const result = await this.prisma.$transaction(async (db) => {
      // Claim the PENDING row first: concurrent callbacks serialize here and
      // only the winner credits the wallet.
      const claimed = await db.walletTransaction.updateMany({
        where: { id: tx.id, status: 'PENDING' },
        data: { status: 'COMPLETED', completedAt: new Date(), gatewayRefId: verified.refId ?? null, refId: verified.refId ?? null, rawResponse: verified.raw as Prisma.InputJsonValue },
      });
      const walletBefore = await db.wallet.findUnique({ where: { id: tx.walletId } });
      if (claimed.count === 0) {
        return { alreadyVerified: true, balance: walletBefore?.balance ?? tx.balanceAfter };
      }
      const wallet = await db.wallet.update({
        where: { id: tx.walletId }, data: { balance: { increment: tx.amount } },
      });
      await db.walletTransaction.update({
        where: { id: tx.id }, data: { balanceAfter: wallet.balance },
      });
      return { alreadyVerified: false, balance: wallet.balance };
    });
    return { ok: true, alreadyVerified: result.alreadyVerified, amount: Number(tx.amount), balance: Number(result.balance) };
  }

  /**
   * Debit the wallet inside the caller's transaction (checkout). Atomic
   * conditional decrement: insufficient balance throws and rolls the whole
   * order back, so no order/payment/stock side effects survive.
   */
  async debitInTx(
    db: Tx,
    input: { userId: string; amount: bigint; orderId: string; orderNumber: string },
  ): Promise<{ balanceAfter: bigint; transactionId: string }> {
    const wallet = await db.wallet.upsert({
      where: { userId: input.userId }, create: { userId: input.userId }, update: {},
    });
    const debited = await db.wallet.updateMany({
      where: { id: wallet.id, balance: { gte: input.amount } },
      data: { balance: { decrement: input.amount } },
    });
    if (debited.count === 0) {
      throw new AppError(
        'WALLET_INSUFFICIENT_BALANCE',
        'موجودی کیف پول برای پرداخت این سفارش کافی نیست؛ کیف پول را شارژ کنید یا روش پرداخت دیگری انتخاب کنید',
        HttpStatus.CONFLICT,
        { balance: Number(wallet.balance), required: Number(input.amount) },
      );
    }
    const after = await db.wallet.findUnique({ where: { id: wallet.id } });
    const balanceAfter = after?.balance ?? wallet.balance - input.amount;
    const entry = await db.walletTransaction.create({
      data: {
        walletId: wallet.id, userId: input.userId, type: 'PAYMENT', status: 'COMPLETED',
        amount: -input.amount, balanceAfter,
        refType: 'ORDER', refId: input.orderId, orderId: input.orderId,
        description: `پرداخت سفارش ${input.orderNumber} از کیف پول`,
        completedAt: new Date(),
      },
    });
    return { balanceAfter, transactionId: entry.id };
  }

  /**
   * Refund a wallet-paid order inside the caller's transaction (admin cancel /
   * refund). Idempotent: a second call finds the REFUND entry and no-ops.
   * Returns the refunded amount, or null when the order was not wallet-paid.
   */
  async refundOrderInTx(
    db: Tx,
    input: { userId: string; orderId: string; orderNumber: string; actorId?: string },
  ): Promise<bigint | null> {
    const payment = await db.walletTransaction.findFirst({
      where: { orderId: input.orderId, type: 'PAYMENT', status: 'COMPLETED' },
    });
    if (!payment) return null;
    const existing = await db.walletTransaction.findFirst({
      where: { orderId: input.orderId, type: 'REFUND', status: 'COMPLETED' },
    });
    if (existing) return existing.amount;
    const amount = -payment.amount;
    const wallet = await db.wallet.upsert({
      where: { userId: input.userId }, create: { userId: input.userId }, update: {},
    });
    const after = await db.wallet.update({
      where: { id: wallet.id }, data: { balance: { increment: amount } },
    });
    await db.walletTransaction.create({
      data: {
        walletId: wallet.id, userId: input.userId, type: 'REFUND', status: 'COMPLETED',
        amount, balanceAfter: after.balance,
        refType: 'ORDER', refId: input.orderId, orderId: input.orderId,
        description: `بازگشت مبلغ سفارش ${input.orderNumber} به کیف پول`,
        completedAt: new Date(),
      },
    });
    return amount;
  }

  /** Admin manual adjustment (signed, never drives the balance negative). */
  async adminAdjust(userId: string, amount: number, note: string | undefined, actorId: string) {
    if (!Number.isInteger(amount) || amount === 0) throw err.validation('مبلغ اصلاح کیف پول معتبر نیست');
    const user = await this.prisma.user.findFirst({ where: { id: userId, type: 'CUSTOMER' } });
    if (!user) throw err.notFound('مشتری');
    return this.prisma.$transaction(async (db) => {
      const wallet = await db.wallet.upsert({
        where: { userId }, create: { userId }, update: {},
      });
      const delta = BigInt(amount);
      const updated = await db.wallet.updateMany({
        where: { id: wallet.id, balance: { gte: delta < 0n ? -delta : 0n } },
        data: { balance: { increment: delta } },
      });
      if (updated.count === 0) {
        throw new AppError('WALLET_INSUFFICIENT_BALANCE', 'موجودی کیف پول برای این اصلاح کافی نیست', HttpStatus.CONFLICT);
      }
      const after = await db.wallet.findUnique({ where: { id: wallet.id } });
      const entry = await db.walletTransaction.create({
        data: {
          walletId: wallet.id, userId, type: 'ADJUSTMENT', status: 'COMPLETED',
          amount: delta, balanceAfter: after?.balance ?? wallet.balance + delta,
          refType: 'ADMIN', refId: actorId,
          description: note?.trim() || 'اصلاح موجودی توسط مدیریت',
          completedAt: new Date(),
        },
      });
      return { balance: Number(entry.balanceAfter), transaction: presentWalletTx(entry) };
    });
  }
}
