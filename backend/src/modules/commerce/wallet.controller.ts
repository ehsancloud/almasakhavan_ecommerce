import {
  Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Res, Inject,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { WalletService, buildWalletCallbackRedirectUrl } from './wallet.service';
import { CoreService } from '../core/core.service';
import {
  AdminOnly, CurrentUser, Public, RequirePermissions, type AuthUser,
} from '../../common/auth';
import { RawResponse, zodBody } from '../../common/http';
import { loadEnv } from '../../config/env';

interface RedirectReplyLike {
  status: (code: number) => RedirectReplyLike;
  header: (k: string, v: string) => RedirectReplyLike;
  send: (body?: unknown) => void;
}

@ApiTags('wallet')
@ApiBearerAuth()
@Controller()
export class WalletController {
  constructor(
    @Inject(WalletService) private readonly wallet: WalletService,
    @Inject(CoreService) private readonly core: CoreService,
  ) {}

  // ----- Customer wallet (auth required; balance is never client-supplied) -----
  @Get('account/wallet')
  @ApiOperation({ summary: 'موجودی و گردش کیف پول مشتری' })
  getWallet(@CurrentUser() user: AuthUser) { return this.wallet.getWallet(user.id); }

  @Get('me/wallet')
  getWalletAlias(@CurrentUser() user: AuthUser) { return this.wallet.getWallet(user.id); }

  @Post('account/wallet/deposit') @HttpCode(201)
  @ApiOperation({ summary: 'شروع شارژ کیف پول از درگاه (اعتبار فقط پس از تأیید درگاه)' })
  deposit(
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body(zodBody(z.object({ amount: z.number().int().positive() })))
    body: { amount: number },
  ) { return this.wallet.startDeposit(user.id, body.amount, idempotencyKey); }

  @Post('me/wallet/deposit') @HttpCode(201)
  depositAlias(
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body(zodBody(z.object({ amount: z.number().int().positive() })))
    body: { amount: number },
  ) { return this.wallet.startDeposit(user.id, body.amount, idempotencyKey); }

  // Browser landing from the gateway: always 302 to the account wallet page.
  @RawResponse() @Public() @Get('account/wallet/deposit/callback')
  @ApiOperation({ summary: 'بازگشت از درگاه شارژ کیف پول (idempotent) — ریدایرکت به حساب کاربری' })
  async depositCallback(@Query() query: Record<string, string>, @Res() res: RedirectReplyLike) {
    let frontendUrl = 'http://localhost:3000';
    try { frontendUrl = loadEnv().FRONTEND_URL; } catch { /* keep default */ }
    let status: 'paid' | 'failed' | 'canceled' = 'failed';
    try {
      const result = await this.wallet.depositCallback({
        paymentId: query.paymentId,
        authority: query.Authority ?? query.authority,
        status: query.Status ?? query.status,
      });
      status = result.ok
        ? 'paid'
        : query.Status && !['OK', 'ok'].includes(query.Status) ? 'canceled' : 'failed';
    } catch { status = 'failed'; }
    res.status(302).header('location', buildWalletCallbackRedirectUrl(frontendUrl, status)).send();
  }

  @Public() @Post('account/wallet/deposit/verify') @HttpCode(200)
  @ApiOperation({ summary: 'تأیید شارژ کیف پول برای فراخوان‌های API (idempotent)' })
  depositVerify(@Body(zodBody(z.object({
    authority: z.string().min(1).optional(),
    status: z.enum(['OK', 'NOK', 'CANCEL']).optional(),
    paymentId: z.string().optional(),
  }))) body: { authority?: string; status?: string; paymentId?: string }) {
    return this.wallet.depositCallback(body);
  }

  // ----- Admin visibility / adjustment -----
  @AdminOnly() @RequirePermissions('customers.read')
  @Get('admin/customers/:id/wallet')
  @ApiOperation({ summary: 'موجودی و گردش کیف پول مشتری (مدیریت)' })
  adminWallet(@Param('id') id: string) { return this.wallet.adminGetWallet(id); }

  @AdminOnly() @RequirePermissions('customers.write')
  @Post('admin/customers/:id/wallet/adjust') @HttpCode(201)
  @ApiOperation({ summary: 'اصلاح دستی موجودی کیف پول مشتری (مدیریت، با ثبت در دفتر)' })
  async adminAdjust(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body(zodBody(z.object({
      amount: z.number().int().refine((v) => v !== 0, 'مبلغ نمی‌تواند صفر باشد'),
      note: z.string().max(500).optional(),
    }))) body: { amount: number; note?: string },
  ) {
    const result = await this.wallet.adminAdjust(id, body.amount, body.note, actor.id);
    await this.core.audit(actor.id, 'wallet.adjust', 'Wallet', id, { amount: body.amount });
    return result;
  }
}
