import { Injectable, OnModuleDestroy, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/** Prisma client. Connection is lazy: boot does not crash when Postgres is briefly down;
 *  /ready reports DB status. Queries themselves fail fast if DB is unreachable. */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
    } catch (e) {
      this.logger.warn(`Database not reachable at boot (will retry per-query): ${(e as Error).message}`);
    }
  }
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect().catch(() => undefined);
  }
  async isReady(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
