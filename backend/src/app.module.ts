import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import { loadEnv } from './config/env';
import { PrismaService } from './prisma/prisma.service';
import { EnvelopeInterceptor, AllExceptionsFilter } from './common/http';
import { JwtAuthGuard } from './common/auth';
import { CoreService } from './modules/core/core.service';
import { CrudService } from './modules/core/crud';
import { SmsService, PaymentService } from './modules/core/adapters';
import { StorageService } from './modules/core/storage';
import { JobsService } from './modules/core/jobs';
import { HealthController, AliasController } from './modules/core/alias.controller';
import { AuthService } from './modules/auth/auth.service';
import { AuthController, AdminMeController } from './modules/auth/auth.controller';
import { AdminAccountService } from './modules/auth/admin-account.service';
import { AdminAccountController } from './modules/auth/admin-account.controller';
import { CatalogService } from './modules/catalog/catalog.service';
import { PublicController } from './modules/content/public.controller';
import { CommerceService } from './modules/commerce/commerce.service';
import { CustomerController } from './modules/commerce/customer.controller';
import { WalletService } from './modules/commerce/wallet.service';
import { WalletController } from './modules/commerce/wallet.controller';
import { AdminService } from './modules/admin/admin.service';
import { AdminController } from './modules/admin/admin.controller';
import { PosService } from './modules/pos/pos.service';
import { PosController, InStoreController } from './modules/pos/pos.controller';

/**
 * Modular monolith: feature folders under src/modules/*, one Nest module wiring
 * them together (controllers stay thin, logic lives in services, Prisma is the
 * repository layer). Split into per-feature Nest modules if the team grows.
 */
@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: loadEnv().LOG_LEVEL,
        genReqId: (req) => (req.headers['x-request-id'] as string) ?? randomUUID(),
        redact: {
          paths: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password', 'req.body.code', 'res.headers["set-cookie"]'],
          censor: '[redacted]',
        },
        autoLogging: loadEnv().NODE_ENV !== 'test',
        transport: loadEnv().NODE_ENV === 'development'
          ? undefined // plain JSON logs everywhere; pipe through pino-pretty locally if wanted
          : undefined,
      },
    }),
    JwtModule.register({ secret: loadEnv().JWT_ACCESS_SECRET, signOptions: { expiresIn: '15m' } }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
  ],
  controllers: [
    HealthController, AliasController,
    AuthController, AdminMeController, AdminAccountController,
    PublicController, CustomerController, WalletController,
    AdminController, PosController, InStoreController,
  ],
  providers: [
    PrismaService, CoreService, CrudService, SmsService, PaymentService, StorageService, JobsService,
    AuthService, AdminAccountService, CatalogService, CommerceService, WalletService, AdminService, PosService,
    AdminController, // also a provider so AliasController reuses its inventory handlers
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_INTERCEPTOR, useClass: EnvelopeInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
