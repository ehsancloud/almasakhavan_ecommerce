import { Body, Controller, Get, HttpCode, Post, Query, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminService } from '../admin/admin.service';
import { AdminController } from '../admin/admin.controller';
import { AdminOnly, CurrentUser, Public, RequirePermissions, type AuthUser } from '../../common/auth';
import { zodBody } from '../../common/http';
import { normalizeMobile } from '../../common/normalize';
import { JobsService } from './jobs';

/** Health/readiness (no auth, no envelope surprises for load balancers). */
@ApiTags('health')
@Public()
@Controller()
export class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService, @Inject(JobsService) private readonly jobs: JobsService) {}
  @Get('health')
  health() {
    return { status: 'ok', uptimeSeconds: Math.round(process.uptime()), timestamp: new Date().toISOString() };
  }
  @Get('ready')
  async ready() {
    const db = await this.prisma.isReady();
    return { status: db ? 'ready' : 'not-ready', database: db, redisQueues: this.jobs.redisEnabled };
  }
}

/**
 * Top-level alias routes the companion frontend's live adapter calls
 * (see docs/FRONTEND-INTEGRATION.md). Canonical spec routes live under /admin and /pos.
 */
@ApiTags('admin')
@ApiBearerAuth()
@AdminOnly()
@Controller()
export class AliasController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AdminService) private readonly adminService: AdminService,
    @Inject(AdminController) private readonly adminController: AdminController,
  ) {}

  @RequirePermissions('customers.read') @Get('customers')
  customers(@Query() query: Record<string, unknown>) {
    return this.adminController.listCustomers(query);
  }

  @RequirePermissions('customers.read') @Get('customers/lookup')
  async customerLookup(@Query('mobile') mobileRaw?: string) {
    const mobile = mobileRaw ? normalizeMobile(mobileRaw) : null;
    if (!mobile) return null;
    const user = await this.prisma.user.findFirst({
      where: { mobile, type: 'CUSTOMER', deletedAt: null }, include: { party: true },
    });
    if (!user) {
      const party = await this.prisma.party.findFirst({ where: { mobile, deletedAt: null } });
      return party ? { partyId: party.id, fullName: party.name, mobile: party.mobile, channels: ['in_store'] } : null;
    }
    return {
      id: user.id, fullName: user.fullName, full_name: user.fullName, mobile: user.mobile,
      email: user.email, partyId: user.party?.id ?? null, channels: ['online'],
    };
  }

  @RequirePermissions('inventory.read') @Get('inventory/levels')
  inventoryLevels(@Query() query: Record<string, unknown>) { return this.adminService.inventory(query); }

  @RequirePermissions('inventory.read') @Get('inventory/movements')
  inventoryMovements(@Query() query: Record<string, unknown>) {
    return this.adminController.allMovements(query);
  }

  @RequirePermissions('inventory.write') @Post('inventory/adjust') @HttpCode(200)
  async inventoryAdjust(
    @CurrentUser() user: AuthUser,
    @Body(zodBody(z.object({
      variantId: z.string().min(1), productId: z.string().optional(),
      delta: z.number().int(), reason: z.string().min(2),
    }))) body: { variantId: string; delta: number; reason: string },
  ) {
    await this.adminService.inventoryAdjustment(body, user);
    return { ok: true };
  }
}
