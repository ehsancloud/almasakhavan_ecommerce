import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import type { RefreshToken, User } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CoreService } from '../core/core.service';
import { AuthService } from './auth.service';
import { AppError, err } from '../../common/errors';
import { normalizeText } from '../../common/normalize';
import { PERMISSIONS } from '../../common/permissions';
import type { AuthUser } from '../../common/auth';

/**
 * Admin account page API (round 8): the signed-in admin's own profile,
 * notification preferences, password, sessions and recent activity.
 *
 * Every method is scoped to the presenting admin (`user.id` from the JWT,
 * re-read from the DB by JwtAuthGuard) — there is no parameter that could
 * point at another account. The controller is @AdminOnly; the service
 * re-checks `type === 'ADMIN'` on the loaded row as defence in depth.
 *
 * Sessions are refresh-token families: one family = one login (rotation
 * keeps the familyId). The current session is the family in the access
 * token's `fam` claim (AuthUser.sessionFamilyId); access tokens issued
 * before that claim existed carry none, so `current` is simply false /
 * unknown until the next refresh.
 */

export interface AdminAccount {
  id: string;
  fullName: string;
  email: string | null;
  mobile: string;
  type: string;
  status: string;
  role: { key: string; nameFa: string } | null;
  /** Expanded permission keys; SUPER_ADMIN gets the full PERMISSIONS list. */
  permissions: string[];
  isSuperAdmin: boolean;
  createdAt: Date;
  lastLoginAt: Date | null;
  /** Admin login always requires the SMS code after the password. */
  otpRequired: true;
  hasPassword: boolean;
  notifySms: boolean;
  notifyEmail: boolean;
}

export interface UpdateAdminAccountInput {
  fullName?: string;
  /** null (or empty string) clears the email. */
  email?: string | null;
  notifySms?: boolean;
  notifyEmail?: boolean;
}

export interface AdminSession {
  familyId: string;
  ip: string | null;
  userAgent: string | null;
  /** First token of the family = when this login started. */
  createdAt: Date;
  /** Latest token of the family = last refresh activity. */
  lastUsedAt: Date;
  expiresAt: Date;
  current: boolean;
}

export interface AdminLoginHistoryEntry {
  familyId: string;
  startedAt: Date;
  lastSeenAt: Date;
  ip: string | null;
  userAgent: string | null;
  status: 'active' | 'revoked' | 'expired';
  current: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class AdminAccountService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CoreService) private readonly core: CoreService,
  ) {}

  /** Load the presenting user and refuse non-admins (guard already did). */
  private async loadAdmin(user: AuthUser): Promise<User> {
    const row = await this.prisma.user.findFirst({ where: { id: user.id, deletedAt: null } });
    if (!row) throw err.unauthorized('حساب کاربری فعال نیست');
    if (row.type !== 'ADMIN') throw err.forbidden();
    return row;
  }

  async getAccount(user: AuthUser): Promise<AdminAccount> {
    await this.loadAdmin(user);
    const row = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    if (!row) throw err.unauthorized('حساب کاربری فعال نیست');
    const isSuperAdmin = row.role?.key === 'SUPER_ADMIN';
    return {
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      mobile: row.mobile,
      type: row.type,
      status: row.status,
      role: row.role ? { key: row.role.key, nameFa: row.role.nameFa } : null,
      permissions: isSuperAdmin
        ? [...PERMISSIONS]
        : (row.role?.permissions.map((rp) => rp.permission.key) ?? []),
      isSuperAdmin,
      createdAt: row.createdAt,
      lastLoginAt: row.lastLoginAt,
      otpRequired: true,
      hasPassword: Boolean(row.passwordHash),
      notifySms: row.notifySms,
      notifyEmail: row.notifyEmail,
    };
  }

  async updateAccount(user: AuthUser, input: UpdateAdminAccountInput, ip?: string): Promise<AdminAccount> {
    await this.loadAdmin(user);
    const data: { fullName?: string; email?: string | null; notifySms?: boolean; notifyEmail?: boolean } = {};

    if (input.fullName !== undefined) {
      const fullName = normalizeText(String(input.fullName));
      if (fullName.length < 2) throw err.validation('نام و نام خانوادگی باید دست‌کم ۲ نویسه باشد');
      if (fullName.length > 100) throw err.validation('نام و نام خانوادگی بیش از حد طولانی است');
      data.fullName = fullName;
    }
    if (input.email !== undefined) {
      const email = input.email === null ? null : String(input.email).trim().toLowerCase() || null;
      if (email !== null) {
        if (!EMAIL_RE.test(email) || email.length > 254) throw err.validation('نشانی ایمیل معتبر نیست');
        const taken = await this.prisma.user.findFirst({ where: { email } });
        if (taken && taken.id !== user.id) {
          throw err.conflict('EMAIL_DUPLICATE', 'این ایمیل قبلاً برای حساب دیگری ثبت شده است');
        }
      }
      data.email = email;
    }
    if (input.notifySms !== undefined) {
      if (typeof input.notifySms !== 'boolean') throw err.validation('تنظیم اعلان پیامکی معتبر نیست');
      data.notifySms = input.notifySms;
    }
    if (input.notifyEmail !== undefined) {
      if (typeof input.notifyEmail !== 'boolean') throw err.validation('تنظیم اعلان ایمیلی معتبر نیست');
      data.notifyEmail = input.notifyEmail;
    }
    if (Object.keys(data).length === 0) throw err.validation('موردی برای به‌روزرسانی ارسال نشده است');

    try {
      await this.prisma.user.update({ where: { id: user.id }, data });
    } catch (e) {
      // Unique-email race the pre-check above cannot see.
      if (e instanceof Error && (e as { code?: unknown }).code === 'P2002') {
        throw err.conflict('EMAIL_DUPLICATE', 'این ایمیل قبلاً برای حساب دیگری ثبت شده است');
      }
      throw e;
    }
    // Audit the changed keys only — never the values (email/name are PII).
    await this.core.audit(user.id, 'admin-account.update', 'User', user.id, { keys: Object.keys(data) }, ip);
    return this.getAccount(user);
  }

  async changePassword(
    user: AuthUser,
    input: { currentPassword: string; newPassword: string },
    ip?: string,
  ): Promise<{ ok: true; sessionsRevoked: number }> {
    const row = await this.loadAdmin(user);
    if (!row.passwordHash) throw err.validation('برای این حساب گذرواژه‌ای ثبت نشده است');
    const newPassword = String(input.newPassword ?? '');
    if (newPassword.length < 10) throw err.validation('گذرواژه جدید باید دست‌کم ۱۰ نویسه باشد');
    if (newPassword.length > 200) throw err.validation('گذرواژه جدید بیش از حد طولانی است');
    if (newPassword === input.currentPassword) {
      throw err.validation('گذرواژه جدید نباید با گذرواژه فعلی یکسان باشد');
    }
    const ok = await argon2.verify(row.passwordHash, String(input.currentPassword ?? '')).catch(() => false);
    if (!ok) throw new AppError('INVALID_CURRENT_PASSWORD', 'گذرواژه فعلی نادرست است', HttpStatus.UNAUTHORIZED);

    const passwordHash = await AuthService.hashPassword(newPassword);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, failedLogins: 0, lockedUntil: null },
    });
    // A password change signs out every session (including this one): the
    // admin logs in again with the new password + SMS code. Already-issued
    // access tokens stay valid until their short expiry (≤15 min) — the
    // guard does not consult refresh families per request.
    const sessionsRevoked = await this.revokeFamilies(user.id);
    await this.core.audit(user.id, 'admin-account.password.change', 'User', user.id, { sessionsRevoked }, ip);
    return { ok: true, sessionsRevoked };
  }

  /** Group the user's refresh tokens into login families, oldest token first. */
  private async families(userId: string): Promise<Map<string, RefreshToken[]>> {
    const tokens = await this.prisma.refreshToken.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    const byFamily = new Map<string, RefreshToken[]>();
    for (const token of tokens) {
      const list = byFamily.get(token.familyId);
      if (list) list.push(token);
      else byFamily.set(token.familyId, [token]);
    }
    return byFamily;
  }

  async listSessions(user: AuthUser): Promise<AdminSession[]> {
    await this.loadAdmin(user);
    const now = Date.now();
    const sessions: AdminSession[] = [];
    for (const [familyId, tokens] of await this.families(user.id)) {
      const active = tokens.filter((t) => !t.revokedAt && t.expiresAt.getTime() > now);
      const latestActive = active[active.length - 1];
      if (!latestActive) continue; // revoked or expired family: not a live session
      const first = tokens[0] as RefreshToken;
      const latest = tokens[tokens.length - 1] as RefreshToken;
      sessions.push({
        familyId,
        ip: latestActive.ip,
        userAgent: latestActive.userAgent,
        createdAt: first.createdAt,
        lastUsedAt: latest.createdAt,
        expiresAt: latestActive.expiresAt,
        current: familyId === user.sessionFamilyId,
      });
    }
    return sessions.sort((a, b) =>
      Number(b.current) - Number(a.current) || b.lastUsedAt.getTime() - a.lastUsedAt.getTime());
  }

  /**
   * Revoke live (unrevoked, unexpired) tokens; returns how many distinct
   * session families were hit. Expired families are already dead, so they
   * are neither counted nor stamped revoked — login history keeps showing
   * them as expired rather than revoked.
   */
  private async revokeFamilies(userId: string, exceptFamilyId?: string | null): Promise<number> {
    const where = {
      userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      ...(exceptFamilyId ? { familyId: { not: exceptFamilyId } } : {}),
    };
    const live = await this.prisma.refreshToken.findMany({ where });
    const count = new Set(live.map((t) => t.familyId)).size;
    if (live.length) {
      await this.prisma.refreshToken.updateMany({ where, data: { revokedAt: new Date() } });
    }
    return count;
  }

  async revokeSession(
    user: AuthUser,
    familyId: string,
    ip?: string,
  ): Promise<{ ok: true; current: boolean }> {
    await this.loadAdmin(user);
    // Scoped to the presenting admin: another admin's family is "not found",
    // never revocable (and its existence is not leaked).
    const tokens = await this.prisma.refreshToken.findMany({ where: { userId: user.id, familyId } });
    if (tokens.length === 0) throw err.notFound('نشست');
    await this.prisma.refreshToken.updateMany({
      where: { userId: user.id, familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    const current = familyId === user.sessionFamilyId;
    await this.core.audit(user.id, 'admin-account.session.revoke', 'User', user.id, { familyId, current }, ip);
    return { ok: true, current };
  }

  async revokeOtherSessions(
    user: AuthUser,
    ip?: string,
  ): Promise<{ ok: true; sessionsRevoked: number; currentKnown: boolean }> {
    await this.loadAdmin(user);
    const currentFamilyId = user.sessionFamilyId ?? null;
    // Without a `fam` claim (access token issued before it existed) the
    // current session cannot be told apart, so everything is revoked and
    // the response flags that; the next login/refresh carries the claim.
    const sessionsRevoked = await this.revokeFamilies(user.id, currentFamilyId);
    await this.core.audit(
      user.id, 'admin-account.sessions.revoke-others', 'User', user.id,
      { sessionsRevoked, currentKnown: Boolean(currentFamilyId) }, ip,
    );
    return { ok: true, sessionsRevoked, currentKnown: Boolean(currentFamilyId) };
  }

  async revokeAllSessions(
    user: AuthUser,
    ip?: string,
  ): Promise<{ ok: true; sessionsRevoked: number }> {
    await this.loadAdmin(user);
    const sessionsRevoked = await this.revokeFamilies(user.id);
    await this.core.audit(user.id, 'admin-account.sessions.revoke-all', 'User', user.id, { sessionsRevoked }, ip);
    return { ok: true, sessionsRevoked };
  }

  async loginHistory(user: AuthUser): Promise<AdminLoginHistoryEntry[]> {
    await this.loadAdmin(user);
    const now = Date.now();
    const entries: AdminLoginHistoryEntry[] = [];
    for (const [familyId, tokens] of await this.families(user.id)) {
      const first = tokens[0] as RefreshToken;
      const latest = tokens[tokens.length - 1] as RefreshToken;
      const hasActive = tokens.some((t) => !t.revokedAt && t.expiresAt.getTime() > now);
      const hasUnrevoked = tokens.some((t) => !t.revokedAt);
      entries.push({
        familyId,
        startedAt: first.createdAt,
        lastSeenAt: latest.createdAt,
        ip: latest.ip,
        userAgent: latest.userAgent,
        status: hasActive ? 'active' : hasUnrevoked ? 'expired' : 'revoked',
        current: familyId === user.sessionFamilyId,
      });
    }
    return entries
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
      .slice(0, 20);
  }

  async activity(user: AuthUser): Promise<Array<{
    id: string; action: string; entity: string; entityId: string | null; ip: string | null; createdAt: Date;
  }>> {
    await this.loadAdmin(user);
    const rows = await this.prisma.auditLog.findMany({
      where: { actorId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    // meta is deliberately omitted: it can carry entity payloads.
    return rows.map((row) => ({
      id: row.id, action: row.action, entity: row.entity,
      entityId: row.entityId, ip: row.ip, createdAt: row.createdAt,
    }));
  }
}
