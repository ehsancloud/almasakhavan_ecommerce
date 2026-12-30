import { Injectable, HttpStatus, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import * as argon2 from 'argon2';
import { PrismaService } from '../../prisma/prisma.service';
import { SmsService, sha256, safeEqual } from '../core/adapters';
import { loadEnv } from '../../config/env';
import { normalizeMobile, normalizeText } from '../../common/normalize';
import { AppError, err } from '../../common/errors';
import type { OtpPurpose, User } from '@prisma/client';

export interface TokenPair { accessToken: string; refreshToken: string; expiresIn: number; user: PublicUser }
export interface PublicUser {
  id: string; mobile: string; email: string | null; fullName: string;
  type: string; role: string | null; permissions: string[]; createdAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JwtService) private readonly jwt: JwtService,
    @Inject(SmsService) private readonly sms: SmsService,
  ) {}

  /**
   * Admin mobiles must never enter through the customer OTP flow: the
   * unified session would otherwise hand a full admin session for an SMS
   * code alone, skipping the mandatory admin password. Reject at OTP
   * request (no code issued) and again in ensureCustomer (verify backstop).
   */
  private async assertNotAdminMobile(mobile: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { mobile } });
    if (user && user.type === 'ADMIN' && !user.deletedAt) {
      throw new AppError(
        'ADMIN_MOBILE',
        'این شماره متعلق به مدیریت سایت است؛ برای ورود از صفحه ورود مدیریت استفاده کنید.',
        HttpStatus.FORBIDDEN,
        { adminLoginPath: '/admin/login' },
      );
    }
  }

  private otpHash(mobile: string, code: string): string {
    return sha256(`${mobile}:${code}:${loadEnv().OTP_PEPPER}`);
  }

  async requestOtp(rawMobile: string, purpose: OtpPurpose, ip?: string): Promise<{ mobile: string; expiresIn: number; resendAfter: number }> {
    const mobile = normalizeMobile(rawMobile);
    if (!mobile) throw err.validation('شماره موبایل معتبر نیست');
    if (purpose !== 'ADMIN_LOGIN') await this.assertNotAdminMobile(mobile);
    const env = loadEnv();
    const now = new Date();
    const last = await this.prisma.otpCode.findFirst({
      where: { mobile, purpose }, orderBy: { createdAt: 'desc' },
    });
    if (last && now.getTime() - last.createdAt.getTime() < env.OTP_COOLDOWN_SECONDS * 1000) {
      const wait = Math.ceil((env.OTP_COOLDOWN_SECONDS * 1000 - (now.getTime() - last.createdAt.getTime())) / 1000);
      throw new AppError('OTP_COOLDOWN', `برای ارسال مجدد کد ${wait} ثانیه صبر کنید`, HttpStatus.TOO_MANY_REQUESTS, { resendAfter: wait });
    }
    // OTP caps (deep-test #8): 5/hour + 10/day per mobile, 20/hour per IP,
    // 60s resend cooldown, 5 verify attempts (env-tunable TTL/cooldown/attempts).
    // Caps are scoped by purpose so customer-login traffic cannot lock out
    // admin login (or vice versa) from a shared NAT/localhost; the limits
    // themselves are unchanged. See README "OTP rate limits".
    const [lastHour, lastDay] = await Promise.all([
      this.prisma.otpCode.count({ where: { mobile, purpose, createdAt: { gte: new Date(now.getTime() - 3600_000) } } }),
      this.prisma.otpCode.count({ where: { mobile, purpose, createdAt: { gte: new Date(now.getTime() - 86400_000) } } }),
    ]);
    if (lastHour >= 5 || lastDay >= 10) throw err.rateLimited('تعداد درخواست کد ورود بیش از حد مجاز است');
    if (ip) {
      const byIp = await this.prisma.otpCode.count({ where: { ip, purpose, createdAt: { gte: new Date(now.getTime() - 3600_000) } } });
      if (byIp >= 20) throw err.rateLimited();
    }
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.otpCode.create({
      data: {
        mobile, purpose, codeHash: this.otpHash(mobile, code), ip,
        expiresAt: new Date(now.getTime() + env.OTP_TTL_SECONDS * 1000),
      },
    });
    const templateKey = purpose === 'ADMIN_LOGIN' ? 'admin-otp' : 'otp';
    await this.sms.sendTemplate(mobile, templateKey, { code });
    return { mobile, expiresIn: env.OTP_TTL_SECONDS, resendAfter: env.OTP_COOLDOWN_SECONDS };
  }

  async verifyOtp(rawMobile: string, code: string, purpose: OtpPurpose): Promise<void> {
    const mobile = normalizeMobile(rawMobile);
    if (!mobile) throw err.validation('شماره موبایل معتبر نیست');
    const env = loadEnv();
    const record = await this.prisma.otpCode.findFirst({
      where: { mobile, purpose, consumedAt: null }, orderBy: { createdAt: 'desc' },
    });
    if (!record) throw new AppError('OTP_INVALID', 'کد ورود معتبر نیست؛ کد جدید درخواست کنید', HttpStatus.UNAUTHORIZED);
    if (record.expiresAt.getTime() < Date.now()) {
      throw new AppError('OTP_EXPIRED', 'کد ورود منقضی شده است؛ کد جدید درخواست کنید', HttpStatus.UNAUTHORIZED);
    }
    if (record.attempts >= env.OTP_MAX_ATTEMPTS) {
      throw new AppError('OTP_LOCKED', 'تعداد تلاش‌ها بیش از حد مجاز است؛ کد جدید درخواست کنید', HttpStatus.TOO_MANY_REQUESTS);
    }
    const ok = safeEqual(record.codeHash, this.otpHash(mobile, code.trim()));
    if (!ok) {
      await this.prisma.otpCode.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } });
      throw new AppError('OTP_INVALID', 'کد ورود نادرست است', HttpStatus.UNAUTHORIZED, {
        attemptsLeft: Math.max(0, env.OTP_MAX_ATTEMPTS - record.attempts - 1),
      });
    }
    await this.prisma.otpCode.update({ where: { id: record.id }, data: { consumedAt: new Date() } });
  }

  async ensureCustomer(mobile: string, fullName?: string): Promise<User> {
    const existing = await this.prisma.user.findUnique({ where: { mobile } });
    if (existing) {
      if (existing.type === 'ADMIN' && !existing.deletedAt) await this.assertNotAdminMobile(mobile);
      if (existing.deletedAt || existing.status !== 'ACTIVE') throw err.forbidden('حساب کاربری غیرفعال است');
      return existing;
    }
    if (!fullName) {
      throw new AppError('REGISTER_REQUIRED', 'برای این شماره حسابی وجود ندارد؛ ابتدا ثبت‌نام کنید', HttpStatus.NOT_FOUND);
    }
    const customerRole = await this.prisma.role.findUnique({ where: { key: 'CUSTOMER' } });
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { mobile, fullName: normalizeText(fullName), type: 'CUSTOMER', roleId: customerRole?.id, termsAcceptedAt: new Date() },
      });
      // Unified identity: one Party linked to the online User.
      await tx.party.create({ data: { type: 'CUSTOMER', name: user.fullName, mobile, userId: user.id } });
      return user;
    });
  }

  async publicUser(user: User): Promise<PublicUser> {
    const withRole = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    return {
      id: user.id, mobile: user.mobile, email: user.email, fullName: user.fullName,
      type: user.type, role: withRole?.role?.key ?? null,
      permissions: withRole?.role?.key === 'SUPER_ADMIN' ? ['*'] : (withRole?.role?.permissions.map((p) => p.permission.key) ?? []),
      createdAt: user.createdAt,
    };
  }

  async issueTokens(user: User, ctx: { ip?: string; userAgent?: string; familyId?: string } = {}): Promise<TokenPair> {
    const env = loadEnv();
    // Unified session: ONE token pair / cookie pair for storefront + admin.
    // Whichever flow logs in first (customer OTP, or admin password+OTP)
    // issues this same session; `type`/`role` claims describe the identity,
    // while JwtAuthGuard re-reads type/role/permissions from the DB on every
    // request, so role changes/revocation apply immediately.
    const pub = await this.publicUser(user);
    // Decide the refresh family BEFORE signing so the access token can carry
    // it as `fam`; the admin account page uses it to mark the current
    // session. Rotation passes the existing familyId, so `fam` is stable
    // for the whole session.
    const familyId = ctx.familyId ?? randomUUID();
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, type: user.type, role: pub.role, fam: familyId },
      { expiresIn: env.JWT_ACCESS_TTL as never },
    );
    const refreshToken = randomBytes(48).toString('base64url');
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(refreshToken),
        familyId,
        expiresAt: new Date(Date.now() + env.REFRESH_TTL_DAYS * 86400_000),
        ip: ctx.ip, userAgent: ctx.userAgent,
      },
    });
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date(), failedLogins: 0, lockedUntil: null } });
    return { accessToken, refreshToken, expiresIn: 15 * 60, user: pub };
  }

  /** Rotating refresh with reuse detection: presenting a revoked token revokes the whole family. */
  async refresh(refreshToken: string, ctx: { ip?: string; userAgent?: string } = {}): Promise<TokenPair> {
    if (!refreshToken) throw err.unauthorized('نشست شما منقضی شده است؛ دوباره وارد شوید');
    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) }, include: { user: true },
    });
    if (!record) throw err.unauthorized('نشست شما منقضی شده است؛ دوباره وارد شوید');
    if (record.revokedAt) {
      // Concurrent-tab grace: every open tab holds the same refresh cookie;
      // after a server restart / access-token expiry they all refresh at
      // once, tab A rotates the token and tab B then presents the just-
      // revoked one. That is not token theft — if the family still has a
      // live token and the revocation is seconds old, issue a fresh pair
      // in the same family instead of nuking the session (the production
      // "restart logs everyone out" bug). Logout/password-change revoke
      // the WHOLE family, so no live token remains and this cannot
      // resurrect a deliberately ended session.
      const revokedAgeMs = Date.now() - record.revokedAt.getTime();
      if (revokedAgeMs < 60_000 && record.expiresAt.getTime() > Date.now()
        && !record.user.deletedAt && record.user.status === 'ACTIVE') {
        const live = await this.prisma.refreshToken.findFirst({
          where: { familyId: record.familyId, revokedAt: null, expiresAt: { gt: new Date() } },
        });
        if (live) return this.issueTokens(record.user, { ...ctx, familyId: record.familyId });
      }
      await this.prisma.refreshToken.updateMany({
        where: { familyId: record.familyId, revokedAt: null }, data: { revokedAt: new Date() },
      });
      throw new AppError('REFRESH_REUSE_DETECTED', 'نشست به دلیل استفاده مجدد از توکن باطل شد؛ دوباره وارد شوید', HttpStatus.UNAUTHORIZED);
    }
    if (record.expiresAt.getTime() < Date.now()) throw err.unauthorized('نشست شما منقضی شده است؛ دوباره وارد شوید');
    if (record.user.deletedAt || record.user.status !== 'ACTIVE') throw err.unauthorized('حساب کاربری فعال نیست');
    await this.prisma.refreshToken.update({ where: { id: record.id }, data: { revokedAt: new Date() } });
    return this.issueTokens(record.user, { ...ctx, familyId: record.familyId });
  }

  async logout(refreshToken?: string): Promise<{ ok: boolean }> {
    if (refreshToken) {
      // Unified logout: revoke the whole refresh family, not just the
      // presented token, so neither the storefront nor the admin/POS side
      // (same shared cookies) can silently refresh back in.
      const record = await this.prisma.refreshToken.findUnique({
        where: { tokenHash: sha256(refreshToken) },
      });
      if (record) {
        await this.prisma.refreshToken.updateMany({
          where: { familyId: record.familyId, revokedAt: null }, data: { revokedAt: new Date() },
        });
      }
    }
    return { ok: true };
  }

  // ---- Admin: password (argon2id) + mandatory SMS code on every login ----
  async adminLoginStep1(identifier: string, password: string, ip?: string): Promise<{ step: 'OTP'; mobile: string; expiresIn: number }> {
    const mobile = normalizeMobile(identifier);
    const user = await this.prisma.user.findFirst({
      where: { type: 'ADMIN', deletedAt: null, OR: [{ email: identifier.trim().toLowerCase() }, ...(mobile ? [{ mobile }] : [])] },
    });
    // Uniform error to avoid account enumeration.
    const fail = () => new AppError('INVALID_CREDENTIALS', 'نام کاربری یا رمز عبور نادرست است', HttpStatus.UNAUTHORIZED);
    if (!user || !user.passwordHash) {
      await argon2.hash('dummy-password-for-timing').catch(() => undefined);
      throw fail();
    }
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      throw new AppError('ACCOUNT_LOCKED', 'حساب به دلیل تلاش‌های ناموفق موقتاً قفل شده است', HttpStatus.TOO_MANY_REQUESTS);
    }
    const ok = await argon2.verify(user.passwordHash, password).catch(() => false);
    if (!ok) {
      const failed = user.failedLogins + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLogins: failed, lockedUntil: failed >= 5 ? new Date(Date.now() + 15 * 60_000) : null },
      });
      throw fail();
    }
    const otp = await this.requestOtp(user.mobile, 'ADMIN_LOGIN', ip);
    return { step: 'OTP', mobile: `${user.mobile.slice(0, 4)}***${user.mobile.slice(-4)}`, expiresIn: otp.expiresIn };
  }

  async adminLoginStep2(identifier: string, code: string, ctx: { ip?: string; userAgent?: string }): Promise<TokenPair> {
    const mobile = normalizeMobile(identifier);
    const user = await this.prisma.user.findFirst({
      where: { type: 'ADMIN', deletedAt: null, OR: [{ email: identifier.trim().toLowerCase() }, ...(mobile ? [{ mobile }] : [])] },
    });
    if (!user) throw err.unauthorized('نام کاربری یا کد نادرست است');
    await this.verifyOtp(user.mobile, code, 'ADMIN_LOGIN');
    return this.issueTokens(user, ctx);
  }

  static async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }
}
