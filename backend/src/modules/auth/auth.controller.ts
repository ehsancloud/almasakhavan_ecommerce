import { Body, Controller, Get, HttpCode, Post, Req, Res, Inject } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { AuthService, TokenPair } from './auth.service';
import { AdminOnly, CurrentUser, Public, type AuthUser, type AuthedRequest } from '../../common/auth';
import { zodBody } from '../../common/http';
import { loadEnv } from '../../config/env';
import { err } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';

const mobileSchema = z.object({ mobile: z.string().min(10) });
const registerSchema = z.object({
  mobile: z.string().min(10),
  fullName: z.string().min(2),
  termsAccepted: z.literal(true, { errorMap: () => ({ message: 'پذیرش قوانین الزامی است' }) }),
});
const verifySchema = z.object({
  mobile: z.string().min(10),
  code: z.string().regex(/^\d{6}$/, 'کد باید ۶ رقم باشد'),
  fullName: z.string().min(2).optional(),
});
const adminLoginSchema = z.object({ identifier: z.string().min(3), password: z.string().min(1) });
const adminVerifySchema = z.object({ identifier: z.string().min(3), code: z.string().regex(/^\d{6}$/) });
const refreshSchema = z.object({ refreshToken: z.string().optional() }).optional();

interface ReplyLike {
  setCookie: (name: string, value: string, opts: Record<string, unknown>) => void;
  clearCookie: (name: string, opts: Record<string, unknown>) => void;
}

function setAuthCookies(res: ReplyLike, tokens: TokenPair): void {
  const env = loadEnv();
  const base = { httpOnly: true, secure: env.COOKIE_SECURE, sameSite: 'lax' as const, path: '/' };
  res.setCookie('access_token', tokens.accessToken, { ...base, maxAge: tokens.expiresIn });
  res.setCookie('refresh_token', tokens.refreshToken, { ...base, path: '/api/v1/auth', maxAge: env.REFRESH_TTL_DAYS * 86400 });
}
function clearAuthCookies(res: ReplyLike): void {
  res.clearCookie('access_token', { path: '/' });
  res.clearCookie('refresh_token', { path: '/api/v1/auth' });
}
function cookieValue(req: AuthedRequest, name: string): string | undefined {
  const header = typeof req.headers.cookie === 'string' ? req.headers.cookie : '';
  const part = header.split(';').map((p) => p.trim()).find((p) => p.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : undefined;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService, @Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('otp/request') @HttpCode(200)
  @ApiOperation({ summary: 'درخواست کد ورود پیامکی مشتری' })
  requestOtp(@Body(zodBody(mobileSchema)) body: z.infer<typeof mobileSchema>, @Req() req: AuthedRequest) {
    return this.auth.requestOtp(body.mobile, 'CUSTOMER_LOGIN', req.ip);
  }

  // Companion-frontend alias paths
  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('customer/otp/request') @HttpCode(200)
  requestOtpAlias(@Body(zodBody(mobileSchema)) body: z.infer<typeof mobileSchema>, @Req() req: AuthedRequest) {
    return this.auth.requestOtp(body.mobile, 'CUSTOMER_LOGIN', req.ip);
  }

  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register') @HttpCode(200)
  @ApiOperation({ summary: 'ثبت‌نام مشتری (نام + موبایل) و ارسال کد' })
  async register(@Body(zodBody(registerSchema)) body: z.infer<typeof registerSchema>, @Req() req: AuthedRequest) {
    const otp = await this.auth.requestOtp(body.mobile, 'REGISTER', req.ip);
    return { ...otp, fullName: body.fullName };
  }

  @Public() @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('otp/verify') @HttpCode(200)
  @ApiOperation({ summary: 'تأیید کد ورود و صدور توکن' })
  async verify(
    @Body(zodBody(verifySchema)) body: z.infer<typeof verifySchema>,
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: ReplyLike,
  ) {
    // REGISTER purpose first (new users), then CUSTOMER_LOGIN.
    let purpose: 'REGISTER' | 'CUSTOMER_LOGIN' = 'CUSTOMER_LOGIN';
    try {
      await this.auth.verifyOtp(body.mobile, body.code, 'REGISTER');
      purpose = 'REGISTER';
    } catch (e) {
      if ((e as { code?: string }).code === 'OTP_INVALID' || (e as { code?: string }).code === 'OTP_EXPIRED') {
        await this.auth.verifyOtp(body.mobile, body.code, 'CUSTOMER_LOGIN');
      } else throw e;
    }
    void purpose;
    const { normalizeMobile } = await import('../../common/normalize');
    const mobile = normalizeMobile(body.mobile) as string;
    const user = await this.auth.ensureCustomer(mobile, body.fullName);
    const tokens = await this.auth.issueTokens(user, { ip: req.ip, userAgent: String(req.headers['user-agent'] ?? '') });
    setAuthCookies(res, tokens);
    return tokens;
  }

  @Public() @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('customer/otp/verify') @HttpCode(200)
  verifyAlias(
    @Body(zodBody(verifySchema)) body: z.infer<typeof verifySchema>,
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: ReplyLike,
  ) { return this.verify(body, req, res); }

  /**
   * Shared session truth for storefront + admin: any authenticated identity
   * (customer OTP or admin password+OTP — same cookies) resolves here, so
   * the frontend can sync both local session records from one call without
   * a second OTP. `panelHref` is null for plain customers (kept out of the
   * panels by AdminOnly + RBAC) and `/in-store` for POS_MANAGER.
   */
  @Get('session')
  @ApiOperation({ summary: 'نشست یکپارچه کاربر (فروشگاه + پنل مدیریت)' })
  async session(@CurrentUser() user: AuthUser) {
    const row = await this.prisma.user.findUnique({ where: { id: user.id } });
    if (!row) throw err.unauthorized('حساب کاربری فعال نیست');
    const pub = await this.auth.publicUser(row);
    const isAdmin = row.type === 'ADMIN';
    return {
      user: pub,
      isAdmin,
      panelHref: !isAdmin ? null : pub.role === 'POS_MANAGER' ? '/in-store' : '/admin',
    };
  }

  @Public()
  @Post('refresh') @HttpCode(200)
  @ApiOperation({ summary: 'تمدید نشست با چرخش توکن تازه‌سازی' })
  async refresh(
    @Body(zodBody(refreshSchema)) body: z.infer<typeof refreshSchema>,
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: ReplyLike,
  ) {
    const token = body?.refreshToken ?? cookieValue(req, 'refresh_token') ?? '';
    const tokens = await this.auth.refresh(token, { ip: req.ip, userAgent: String(req.headers['user-agent'] ?? '') });
    setAuthCookies(res, tokens);
    return tokens;
  }

  @Public()
  @Post('logout') @HttpCode(200)
  async logout(
    @Body(zodBody(refreshSchema)) body: z.infer<typeof refreshSchema>,
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: ReplyLike,
  ) {
    const result = await this.auth.logout(body?.refreshToken ?? cookieValue(req, 'refresh_token'));
    clearAuthCookies(res);
    return result;
  }

  @Public() @Post('customer/logout') @HttpCode(200)
  logoutCustomer(@Body(zodBody(refreshSchema)) body: z.infer<typeof refreshSchema>, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: ReplyLike) {
    return this.logout(body, req, res);
  }
  @Public() @Post('admin/logout') @HttpCode(200)
  logoutAdmin(@Body(zodBody(refreshSchema)) body: z.infer<typeof refreshSchema>, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: ReplyLike) {
    return this.logout(body, req, res);
  }
  @Public() @Post('admin/refresh') @HttpCode(200)
  refreshAdmin(@Body(zodBody(refreshSchema)) body: z.infer<typeof refreshSchema>, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: ReplyLike) {
    return this.refresh(body, req, res);
  }

  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('admin/login') @HttpCode(200)
  @ApiOperation({ summary: 'ورود مدیر — گام ۱: رمز عبور، سپس کد پیامکی' })
  adminLogin(@Body(zodBody(adminLoginSchema)) body: z.infer<typeof adminLoginSchema>, @Req() req: AuthedRequest) {
    return this.auth.adminLoginStep1(body.identifier, body.password, req.ip);
  }

  @Public() @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('admin/otp/verify') @HttpCode(200)
  @ApiOperation({ summary: 'ورود مدیر — گام ۲: کد پیامکی' })
  async adminVerify(
    @Body(zodBody(adminVerifySchema)) body: z.infer<typeof adminVerifySchema>,
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: ReplyLike,
  ) {
    const tokens = await this.auth.adminLoginStep2(body.identifier, body.code, { ip: req.ip, userAgent: String(req.headers['user-agent'] ?? '') });
    setAuthCookies(res, tokens);
    return tokens;
  }

  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('admin/otp/resend') @HttpCode(200)
  async adminResend(@Body(zodBody(z.object({ identifier: z.string().min(3) }))) body: { identifier: string }, @Req() req: AuthedRequest) {
    const { normalizeMobile } = await import('../../common/normalize');
    const mobile = normalizeMobile(body.identifier);
    const user = await this.prisma.user.findFirst({
      where: { type: 'ADMIN', OR: [{ email: body.identifier.toLowerCase() }, ...(mobile ? [{ mobile }] : [])] },
    });
    if (!user) throw err.unauthorized('کاربر مدیر یافت نشد');
    return this.auth.requestOtp(user.mobile, 'ADMIN_LOGIN', req.ip);
  }
}

@ApiTags('admin')
@ApiBearerAuth()
@Controller('admin')
export class AdminMeController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  @AdminOnly()
  @Get('me')
  @ApiOperation({ summary: 'مشخصات و دسترسی‌های مدیر واردشده' })
  async me(@CurrentUser() user: AuthUser) {
    const row = await this.prisma.user.findUnique({ where: { id: user.id } });
    // camelCase (spec) + snake_case fields the companion frontend AdminMeResponse reads.
    return {
      id: user.id, username: row?.email ?? user.mobile, displayName: user.fullName, display_name: user.fullName,
      email: user.email, mobile: user.mobile, type: user.type, role: user.roleKey, permissions: user.permissions,
      lastLoginAt: row?.lastLoginAt ?? null, last_login_at: row?.lastLoginAt ?? null,
    };
  }
}
