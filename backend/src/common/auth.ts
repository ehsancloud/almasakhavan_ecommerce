import { CanActivate, createParamDecorator, ExecutionContext, Injectable, SetMetadata, Inject } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { err } from './errors';
import type { PermissionKey } from './permissions';

export interface AuthUser {
  id: string;
  mobile: string;
  email: string | null;
  fullName: string;
  type: 'CUSTOMER' | 'ADMIN';
  roleKey: string | null;
  permissions: string[];
  /** Refresh-token family of the presenting access token (`fam` claim);
   *  null for access tokens issued before the claim existed. Lets the
   *  admin account page mark/revoke the current session. */
  sessionFamilyId?: string | null;
}
export interface AuthedRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: AuthUser;
  ip?: string;
  id?: string;
  cookies?: Record<string, string>;
}

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);
export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...perms: PermissionKey[]): MethodDecorator & ClassDecorator =>
  SetMetadata(PERMISSIONS_KEY, perms);
export const ADMIN_ONLY_KEY = 'adminOnly';
export const AdminOnly = (): MethodDecorator & ClassDecorator => SetMetadata(ADMIN_ONLY_KEY, true);

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest<AuthedRequest>();
  if (!req.user) throw err.unauthorized();
  return req.user;
});
export const OptionalUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthUser | undefined => {
  return ctx.switchToHttp().getRequest<AuthedRequest>().user;
});

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(JwtService) private readonly jwt: JwtService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()]);
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization;
    // Bearer header OR HttpOnly access_token cookie (companion frontend uses
    // credentials:"include" and sends no Authorization header).
    const cookieHeader = typeof req.headers.cookie === 'string' ? req.headers.cookie : '';
    const cookieToken = cookieHeader.split(';').map((p) => p.trim()).find((p) => p.startsWith('access_token='))?.slice('access_token='.length);
    const token = typeof header === 'string' && header.startsWith('Bearer ')
      ? header.slice(7)
      : cookieToken ? decodeURIComponent(cookieToken) : undefined;
    if (!token) {
      if (isPublic) return true;
      throw err.unauthorized();
    }
    let payload: { sub: string; type?: string; fam?: string };
    try {
      payload = await this.jwt.verifyAsync<{ sub: string; type?: string; fam?: string }>(token);
    } catch {
      if (isPublic) return true;
      throw err.unauthorized('نشست شما منقضی شده است؛ دوباره وارد شوید');
    }
    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null },
      include: { role: { include: { permissions: { include: { permission: true } } } } },
    });
    if (!user || user.status !== 'ACTIVE') {
      if (isPublic) return true;
      throw err.unauthorized('حساب کاربری فعال نیست');
    }
    const permissions = user.role?.key === 'SUPER_ADMIN'
      ? ['*']
      : (user.role?.permissions.map((rp) => rp.permission.key) ?? []);
    req.user = {
      id: user.id, mobile: user.mobile, email: user.email, fullName: user.fullName,
      type: user.type, roleKey: user.role?.key ?? null, permissions,
      sessionFamilyId: typeof payload.fam === 'string' && payload.fam ? payload.fam : null,
    };
    const adminOnly = this.reflector.getAllAndOverride<boolean>(ADMIN_ONLY_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (adminOnly && user.type !== 'ADMIN') throw err.forbidden();
    const required = this.reflector.getAllAndOverride<PermissionKey[]>(PERMISSIONS_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (required?.length && !permissions.includes('*')) {
      const missing = required.filter((p) => !permissions.includes(p));
      if (missing.length) throw err.forbidden();
    }
    return true;
  }
}

export function hasPermission(user: AuthUser, perm: string): boolean {
  return user.permissions.includes('*') || user.permissions.includes(perm);
}
