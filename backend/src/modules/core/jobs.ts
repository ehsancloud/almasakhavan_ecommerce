import { Injectable, Logger, OnModuleDestroy, OnModuleInit, Inject } from '@nestjs/common';
import { Queue, Worker, JobsOptions } from 'bullmq';
import IORedis from 'ioredis';
import { loadEnv } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { SmsService } from './adapters';
import { CoreService } from './core.service';
import { chequeReminderDue } from '../../common/domain';
import { formatJalali } from '../../common/jalali';

export const QUEUES = ['sms', 'cheque-reminders', 'reservation-expiry', 'report-exports', 'newsletter'] as const;
export type QueueName = (typeof QUEUES)[number];

/**
 * BullMQ wiring that degrades gracefully: without REDIS_URL (or QUEUES_ENABLED=false)
 * jobs run inline / on local timers, so local dev and tests never crash on boot.
 * With Redis, repeatable jobs drive cheque reminders (daily) and reservation expiry (every minute).
 */
@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private connection?: IORedis;
  private queues = new Map<QueueName, Queue>();
  private workers: Worker[] = [];
  private timers: NodeJS.Timeout[] = [];
  readonly redisEnabled: boolean;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SmsService) private readonly sms: SmsService,
    @Inject(CoreService) private readonly core: CoreService,
  ) {
    const env = loadEnv();
    this.redisEnabled = Boolean(env.REDIS_URL) && env.QUEUES_ENABLED && env.NODE_ENV !== 'test';
  }

  async onModuleInit(): Promise<void> {
    const env = loadEnv();
    if (env.NODE_ENV === 'test') return;
    if (!this.redisEnabled) {
      this.logger.warn('Redis not configured — queues disabled, using inline execution + local timers');
      this.timers.push(setInterval(() => void this.expireReservations().catch(() => undefined), 60_000));
      this.timers.push(setInterval(() => void this.sendChequeReminders().catch(() => undefined), 6 * 3600_000));
      return;
    }
    try {
      this.connection = new IORedis(env.REDIS_URL as string, { maxRetriesPerRequest: null, enableReadyCheck: false });
      this.connection.on('error', (e) => this.logger.warn(`Redis error: ${e.message}`));
      for (const name of QUEUES) {
        this.queues.set(name, new Queue(name, { connection: this.connection }));
      }
      const handlers: Record<QueueName, (data: Record<string, unknown>) => Promise<void>> = {
        sms: async (d) => { await this.sms.sendTemplate(String(d.mobile), String(d.templateKey), (d.vars as Record<string, string>) ?? {}); },
        'cheque-reminders': async () => { await this.sendChequeReminders(); },
        'reservation-expiry': async () => { await this.expireReservations(); },
        'report-exports': async (d) => { this.logger.log(`Report export job ${String(d.reportKey ?? '')} requested by ${String(d.requestedBy ?? '')} (generated on demand by API)`); },
        newsletter: async (d) => { await this.sendNewsletter(String(d.subject ?? ''), String(d.body ?? '')); },
      };
      for (const name of QUEUES) {
        const worker = new Worker(name, async (job) => handlers[name](job.data as Record<string, unknown>), { connection: this.connection });
        worker.on('failed', (job, e) => this.logger.error(`Job ${name}/${job?.id} failed: ${e.message}`));
        this.workers.push(worker);
      }
      await this.queues.get('cheque-reminders')?.add('daily', {}, { repeat: { pattern: '0 8 * * *' }, jobId: 'cheque-reminders-daily' });
      await this.queues.get('reservation-expiry')?.add('minutely', {}, { repeat: { every: 60_000 }, jobId: 'reservation-expiry-minutely' });
      this.logger.log('BullMQ queues started (sms, cheque-reminders, reservation-expiry, report-exports, newsletter)');
    } catch (e) {
      this.logger.warn(`BullMQ startup failed, falling back to inline: ${(e as Error).message}`);
      this.queues.clear();
    }
  }

  async onModuleDestroy(): Promise<void> {
    for (const t of this.timers) clearInterval(t);
    await Promise.allSettled(this.workers.map((w) => w.close()));
    await Promise.allSettled([...this.queues.values()].map((q) => q.close()));
    this.connection?.disconnect();
  }

  async enqueue(name: QueueName, data: Record<string, unknown>, opts?: JobsOptions): Promise<void> {
    const queue = this.queues.get(name);
    if (queue) {
      await queue.add(name, data, { attempts: 3, backoff: { type: 'exponential', delay: 5000 }, removeOnComplete: 100, ...opts });
      return;
    }
    // Inline fallback (dev/test/no-Redis): SMS must not block the request path for long,
    // but correctness matters more than latency locally.
    if (name === 'sms') await this.sms.sendTemplate(String(data.mobile), String(data.templateKey), (data.vars as Record<string, string>) ?? {});
    else if (name === 'cheque-reminders') await this.sendChequeReminders();
    else if (name === 'reservation-expiry') await this.expireReservations();
    else if (name === 'newsletter') await this.sendNewsletter(String(data.subject ?? ''), String(data.body ?? ''));
  }

  /** Release stock reservations whose TTL passed and cancel still-unpaid orders. */
  async expireReservations(now = new Date()): Promise<number> {
    const expired = await this.prisma.stockReservation.findMany({
      where: { status: 'ACTIVE', expiresAt: { lte: now } },
      select: { orderId: true },
      distinct: ['orderId'],
    }).catch(() => []);
    let released = 0;
    for (const { orderId } of expired) {
      if (!orderId) continue;
      await this.prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({ where: { id: orderId } });
        await this.core.releaseReservations(tx, orderId, 'EXPIRED');
        if (order && order.paymentStatus !== 'PAID' && order.status === 'PENDING_REVIEW') {
          await tx.order.update({ where: { id: orderId }, data: { status: 'CANCELED' } });
          await tx.orderStatusHistory.create({
            data: { orderId, fromStatus: order.status, toStatus: 'CANCELED', note: 'انقضای رزرو موجودی / عدم تکمیل پرداخت' },
          });
          // restore coupon usage if redeemed
          if (order.couponId) {
            const redemption = await tx.couponRedemption.findUnique({ where: { orderId } });
            if (redemption) {
              await tx.couponRedemption.delete({ where: { orderId } });
              await tx.coupon.update({ where: { id: order.couponId }, data: { usedCount: { decrement: 1 } } });
            }
          }
        }
      }).catch((e: Error) => this.logger.warn(`expireReservations ${orderId}: ${e.message}`));
      released++;
    }
    return released;
  }

  /** Daily: SMS cheque owners N days before due date (editable template) + admin notification. */
  async sendChequeReminders(now = new Date()): Promise<number> {
    const env = loadEnv();
    const cheques = await this.prisma.cheque.findMany({
      where: { status: 'PENDING', reminderEnabled: true, reminderSentAt: null, deletedAt: null },
      include: { owner: true },
    }).catch(() => []);
    let sent = 0;
    for (const cheque of cheques) {
      if (!chequeReminderDue(cheque, now, env.CHEQUE_REMINDER_DAYS)) continue;
      if (cheque.owner.mobile) {
        await this.sms.sendTemplate(cheque.owner.mobile, 'cheque-reminder', {
          name: cheque.owner.name,
          dueDate: formatJalali(cheque.dueDate),
          amount: Number(cheque.amount).toLocaleString('fa-IR'),
        }).catch(() => false);
      }
      await this.core.notifyAdmins(
        'CHEQUE_REMINDER', 'یادآوری سررسید چک',
        `چک ${cheque.number} (${cheque.owner.name}) در ${formatJalali(cheque.dueDate)} سررسید می‌شود`,
        '/pos/cheques',
      );
      await this.prisma.cheque.update({ where: { id: cheque.id }, data: { reminderSentAt: now } }).catch(() => undefined);
      sent++;
    }
    return sent;
  }

  async sendNewsletter(subject: string, body: string): Promise<number> {
    const subscribers = await this.prisma.newsletterSubscriber.findMany({ where: { status: 'ACTIVE' } }).catch(() => []);
    let sent = 0;
    for (const sub of subscribers) {
      if (sub.mobile) {
        const ok = await this.sms.sendRaw(sub.mobile, `${subject}\n${body}`).catch(() => false);
        if (ok) sent++;
      }
    }
    this.logger.log(`Newsletter "${subject}" sent via SMS to ${sent}/${subscribers.length} subscribers (email provider not configured)`);
    return sent;
  }
}
