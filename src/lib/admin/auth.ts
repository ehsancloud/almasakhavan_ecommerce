"use client";

import { useMemo, useSyncExternalStore } from "react";
import { APP_CONFIG } from "@/config/app";
import { STORAGE_KEYS } from "@/lib/config/storage-keys";
import { toEnglishDigits } from "@/lib/format";
import {
  IS_SMS_MOCK_MODE,
  MOCK_OTP_CODE,
  smsProvider,
} from "@/lib/sms/provider";
import type { AdminRole, AdminSession, AdminUser } from "@/lib/admin/types";
import { IS_LIVE_API } from "@/config/env";
import {
  ADMIN_SESSION_COOKIE,
  clearSessionPresenceCookie,
  setSessionPresenceCookie,
} from "@/lib/session-cookies";
import { apiRequest } from "@/api/client";
import {
  beginUnifiedLogout,
  clearCustomerLocalSession,
  endUnifiedLogout,
} from "@/lib/session-clear";
import {
  mapBackendAdminRole,
  syncUnifiedLocalSession,
  type UnifiedIdentity,
} from "@/lib/session-sync";
import { ApiError } from "@/api/errors";

/**
 * ADMIN AUTH ADAPTER (mock) — mandatory 2FA OTP on EVERY login (D01, A10).
 * Pending OTP state is NEVER considered an authenticated session.
 */

const ADMIN_SESSION_KEY = STORAGE_KEYS.adminSession;
const ADMIN_PENDING_OTP_KEY = STORAGE_KEYS.adminPendingOtp;
const ADMIN_REMEMBER_USER_KEY = STORAGE_KEYS.adminRememberUser;
const ADMIN_AUTH_EVENT = "almasakhavan:admin-auth";

export const ADMIN_OTP_LENGTH = APP_CONFIG.otp.length;
export const ADMIN_OTP_TTL_SECONDS = APP_CONFIG.otp.ttlSeconds;
export const ADMIN_OTP_MAX_ATTEMPTS = APP_CONFIG.otp.maxAttempts;
export const ADMIN_OTP_LOCKOUT_SECONDS = APP_CONFIG.otp.lockoutSeconds;
export const ADMIN_IDLE_TIMEOUT_MS = APP_CONFIG.auth.adminIdleTimeoutMs;

export interface DemoAdminAccount {
  id: string;
  username: string;
  password: string;
  role: AdminRole;
  displayName: string;
  email: string;
  mobile: string;
}

/** Matched 1:1 with `DEFAULT_PANEL_ADMINS` mobile numbers. */
export const DEMO_ADMIN_ACCOUNTS: readonly DemoAdminAccount[] = [
  {
    id: "adm_super",
    username: "admin",
    password: "admin123",
    role: "super_admin",
    displayName: "مدیر ارشد",
    email: "admin@almasakhavan.ir",
    mobile: "09120001122",
  },
  {
    id: "adm_writer",
    username: "writer",
    password: "writer123",
    role: "writer",
    displayName: "مدیر محتوا",
    email: "content@almasakhavan.ir",
    mobile: "09123334455",
  },
  {
    id: "adm_support",
    username: "support",
    password: "support123",
    role: "support",
    displayName: "پشتیبان فروشگاه",
    email: "support@almasakhavan.ir",
    mobile: "09126667788",
  },
];

export interface PendingAdminOtp {
  accountId: string;
  username: string;
  displayName: string;
  role: AdminRole;
  email: string;
  mobile: string;
  rememberMe: boolean;
  code: string;
  sentAt: number;
  expiresAt: number;
  attemptsLeft: number;
  lockedUntil: number | null;
}

export class AdminAuthError extends Error {
  code:
    | "empty-credentials"
    | "invalid-credentials"
    | "otp-missing"
    | "otp-invalid"
    | "otp-expired"
    | "otp-locked";
  retryAfterSeconds?: number;
  attemptsLeft?: number;

  constructor(
    code: AdminAuthError["code"],
    message: string,
    extra?: { retryAfterSeconds?: number; attemptsLeft?: number },
  ) {
    super(message);
    this.name = "AdminAuthError";
    this.code = code;
    this.retryAfterSeconds = extra?.retryAfterSeconds;
    this.attemptsLeft = extra?.attemptsLeft;
  }
}

function emitAdminAuthChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ADMIN_AUTH_EVENT));
}

function readPendingChallenge(): PendingAdminOtp | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ADMIN_PENDING_OTP_KEY);
    return raw ? (JSON.parse(raw) as PendingAdminOtp) : null;
  } catch {
    return null;
  }
}

function writePendingChallenge(challenge: PendingAdminOtp | null) {
  if (typeof window === "undefined") return;
  try {
    if (challenge) {
      window.sessionStorage.setItem(ADMIN_PENDING_OTP_KEY, JSON.stringify(challenge));
    } else {
      window.sessionStorage.removeItem(ADMIN_PENDING_OTP_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}

export function getRememberedAdminUsername(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(ADMIN_REMEMBER_USER_KEY) ?? "";
  } catch {
    return "";
  }
}

function readStoredSession(): AdminSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.localStorage.getItem(ADMIN_SESSION_KEY) ??
      window.sessionStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdminSession>;
    if (
      !parsed ||
      typeof parsed.userId !== "string" ||
      typeof parsed.role !== "string" ||
      !parsed.username ||
      !parsed.displayName ||
      !parsed.email ||
      !parsed.mobile
    ) {
      return null;
    }
    const lastActive = parsed.lastActiveAt ?? parsed.startedAt ?? 0;
    if (Date.now() - lastActive > ADMIN_IDLE_TIMEOUT_MS) {
      // Pure read: NEVER clear/emit here. This runs inside
      // useSyncExternalStore getSnapshot; dispatching the auth event
      // synchronously re-enters subscribers and can loop the renderer
      // (tab hang/crash) if storage removal does not stick.
      return null;
    }
    return parsed as AdminSession;
  } catch {
    return null;
  }
}

function persistSession(session: AdminSession) {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(session);
    // Keep session strictly in sessionStorage unless caller explicitly persists token;
    // "rememberMe" only stores username so OTP is enforced on EVERY login (D01).
    window.sessionStorage.setItem(ADMIN_SESSION_KEY, serialized);
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
    if (session.rememberMe) {
      window.localStorage.setItem(ADMIN_REMEMBER_USER_KEY, session.username);
    } else {
      window.localStorage.removeItem(ADMIN_REMEMBER_USER_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
  setSessionPresenceCookie(ADMIN_SESSION_COOKIE);
  emitAdminAuthChange();
}

function clearSession() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    window.sessionStorage.removeItem(ADMIN_PENDING_OTP_KEY);
  } catch {
    // Ignore.
  }
  clearSessionPresenceCookie(ADMIN_SESSION_COOKIE);
  emitAdminAuthChange();
}

function accountToUser(account: DemoAdminAccount, startedAt: number): AdminUser {
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    role: account.role,
    email: account.email,
    mobile: account.mobile,
    lastLoginAt: new Date(startedAt).toISOString(),
  };
}

function generateAdminOtp(): string {
  if (IS_SMS_MOCK_MODE) return MOCK_OTP_CODE;
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(bytes[0] % 10 ** ADMIN_OTP_LENGTH).padStart(ADMIN_OTP_LENGTH, "0");
}

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));


/* ------------------------------------------------------------------ */
/* Live backend admin auth (password + mandatory OTP, cookie session)  */
/* ------------------------------------------------------------------ */

const LIVE_IDENTIFIER_BY_USERNAME: Record<string, string> = {
  admin: "admin@almasakhavan.ir",
  writer: "author@almasakhavan.ir",
  support: "support@almasakhavan.ir",
  pos: "pos@almasakhavan.ir",
};

function liveIdentifier(username: string): string {
  return LIVE_IDENTIFIER_BY_USERNAME[username] ?? username;
}

function mapLiveRole(role: string | null | undefined): AdminRole {
  // Admin login already proved an ADMIN identity on the backend; unknown
  // role keys keep the historical super_admin panel mapping here, while
  // session-sync itself never fabricates a panel session from a role it
  // does not recognize.
  return mapBackendAdminRole(role) ?? "super_admin";
}

function mapLiveAdminError(err: unknown): AdminAuthError {
  if (err instanceof ApiError) {
    if (err.code === "OTP_INVALID")
      return new AdminAuthError("otp-invalid", err.message);
    if (err.code === "OTP_EXPIRED")
      return new AdminAuthError("otp-expired", err.message);
    if (err.code === "OTP_LOCKED" || err.status === 429)
      return new AdminAuthError("otp-locked", err.message);
    return new AdminAuthError("invalid-credentials", err.message);
  }
  return new AdminAuthError(
    "invalid-credentials",
    "خطا در ارتباط با سرور؛ دوباره تلاش کنید.",
  );
}

interface LiveAdminMe {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  mobile: string;
  role: string;
}

/**
 * Step 1: verifies username + password and issues a pending OTP challenge via `smsProvider`.
 * Does NOT create an authenticated session.
 */
export async function beginAdminLogin(input: {
  username: string;
  password: string;
  rememberMe: boolean;
}): Promise<PendingAdminOtp> {
  const username = input.username.trim().toLowerCase();
  const password = input.password;

  if (!username || !password) {
    throw new AdminAuthError(
      "empty-credentials",
      "نام کاربری و رمز عبور را وارد کنید.",
    );
  }

  if (IS_LIVE_API) {
    const identifier = liveIdentifier(username);
    try {
      const res = await apiRequest<{ mobile: string; expiresIn: number }>(
        "/api/v1/auth/admin/login",
        { method: "POST", body: { identifier, password } },
      );
      const now = Date.now();
      const challenge: PendingAdminOtp = {
        accountId: identifier,
        username,
        displayName: username,
        role: "super_admin",
        email: identifier.includes("@") ? identifier : "",
        mobile: res.mobile,
        rememberMe: input.rememberMe,
        code: "",
        sentAt: now,
        expiresAt: now + (res.expiresIn ?? ADMIN_OTP_TTL_SECONDS) * 1000,
        attemptsLeft: ADMIN_OTP_MAX_ATTEMPTS,
        lockedUntil: null,
      };
      writePendingChallenge(challenge);
      return challenge;
    } catch (err) {
      throw mapLiveAdminError(err);
    }
  }

  await wait(350);

  const match = DEMO_ADMIN_ACCOUNTS.find(
    (account) => account.username === username && account.password === password,
  );
  if (!match) {
    throw new AdminAuthError(
      "invalid-credentials",
      "نام کاربری یا رمز عبور نادرست است.",
    );
  }

  const prev = readPendingChallenge();
  const now = Date.now();
  if (prev && prev.username === match.username && prev.lockedUntil && prev.lockedUntil > now) {
    const remaining = Math.ceil((prev.lockedUntil - now) / 1000);
    throw new AdminAuthError(
      "otp-locked",
      "به دلیل تلاش‌های ناموفق بیش از حد، ورود به صورت موقت ۱۵ دقیقه قفل شده است.",
      { retryAfterSeconds: remaining },
    );
  }

  const code = generateAdminOtp();
  const challenge: PendingAdminOtp = {
    accountId: match.id,
    username: match.username,
    displayName: match.displayName,
    role: match.role,
    email: match.email,
    mobile: match.mobile,
    rememberMe: input.rememberMe,
    code,
    sentAt: now,
    expiresAt: now + ADMIN_OTP_TTL_SECONDS * 1000,
    attemptsLeft: ADMIN_OTP_MAX_ATTEMPTS,
    lockedUntil: null,
  };

  writePendingChallenge(challenge);
  await smsProvider.send({
    to: match.mobile,
    template: "admin_otp",
    variables: { code },
  });

  return challenge;
}

/**
 * Step 2: validates the 6-digit OTP code. Creates the authenticated session only on success.
 */
export async function verifyAdminLoginOtp(rawCode: string): Promise<AdminUser> {
  const challenge = readPendingChallenge();
  if (IS_LIVE_API) {
    if (!challenge) {
      throw new AdminAuthError(
        "otp-missing",
        "درخواست ورود فعالی یافت نشد؛ دوباره نام کاربری و رمز عبور را وارد کنید.",
      );
    }
    try {
      const verified = await apiRequest<{ user?: UnifiedIdentity }>(
        "/api/v1/auth/admin/otp/verify",
        {
          method: "POST",
          body: {
            identifier: liveIdentifier(challenge.username),
            code: toEnglishDigits(rawCode).replace(/\D/g, ""),
          },
        },
      );
      const me = await apiRequest<LiveAdminMe>("/api/v1/admin/me");
      const startedAt = Date.now();
      const session: AdminSession = {
        userId: me.id,
        role: mapLiveRole(me.role),
        username: challenge.username,
        displayName: me.displayName,
        email: me.email ?? challenge.email,
        mobile: me.mobile,
        rememberMe: challenge.rememberMe,
        startedAt,
        lastActiveAt: startedAt,
      };
      writePendingChallenge(null);
      persistSession(session);
      // Unified session: the same backend cookies now also log the
      // storefront side in — mirror the identity into the customer
      // profile + presence cookie so header/account need no second OTP.
      const identity: UnifiedIdentity = verified?.user?.id
        ? verified.user
        : {
            id: me.id,
            mobile: me.mobile,
            email: me.email ?? challenge.email,
            fullName: me.displayName,
            type: "ADMIN",
            role: me.role,
          };
      const syncedRole = syncUnifiedLocalSession(
        { ...identity, email: identity.email ?? session.email },
        {
          username: challenge.username,
          rememberMe: challenge.rememberMe,
          startedAt,
          explicitLogin: true,
        },
      );
      if (!syncedRole) {
        // Unrecognized backend role key: keep the panel session this
        // password+OTP login just proved (historical mapping above).
        persistSession(session);
      }
      return {
        id: session.userId,
        username: session.username,
        displayName: session.displayName,
        role: session.role,
        email: session.email,
        mobile: session.mobile,
        lastLoginAt: new Date(startedAt).toISOString(),
      };
    } catch (err) {
      throw mapLiveAdminError(err);
    }
  }
  if (!challenge) {
    throw new AdminAuthError(
      "otp-missing",
      "درخواست ورود فعالی یافت نشد؛ دوباره نام کاربری و رمز عبور را وارد کنید.",
    );
  }

  const now = Date.now();
  if (challenge.lockedUntil && challenge.lockedUntil > now) {
    const remaining = Math.ceil((challenge.lockedUntil - now) / 1000);
    throw new AdminAuthError(
      "otp-locked",
      "ورود موقتاً به دلیل تلاش‌های ناموفق قفل شده است.",
      { retryAfterSeconds: remaining },
    );
  }

  if (now > challenge.expiresAt) {
    throw new AdminAuthError(
      "otp-expired",
      "کد تأیید منقضی شده است. لطفاً درخواست ارسال مجدد بدهید.",
    );
  }

  await wait(250);

  const normalized = toEnglishDigits(rawCode).replace(/\D/g, "");
  if (normalized.length !== ADMIN_OTP_LENGTH || normalized !== challenge.code) {
    const nextLeft = Math.max(0, challenge.attemptsLeft - 1);
    if (nextLeft === 0) {
      const lockedUntil = Date.now() + ADMIN_OTP_LOCKOUT_SECONDS * 1000;
      writePendingChallenge({
        ...challenge,
        attemptsLeft: 0,
        lockedUntil,
      });
      throw new AdminAuthError(
        "otp-locked",
        "تعداد تلاش‌های اشتباه به سقف مجاز رسید. ورود به مدت ۱۵ دقیقه قفل شد.",
        { retryAfterSeconds: ADMIN_OTP_LOCKOUT_SECONDS, attemptsLeft: 0 },
      );
    }

    writePendingChallenge({ ...challenge, attemptsLeft: nextLeft });
    throw new AdminAuthError(
      "otp-invalid",
      "کد تأیید واردشده اشتباه است.",
      { attemptsLeft: nextLeft },
    );
  }

  const startedAt = Date.now();
  const session: AdminSession = {
    userId: challenge.accountId,
    role: challenge.role,
    username: challenge.username,
    displayName: challenge.displayName,
    email: challenge.email,
    mobile: challenge.mobile,
    rememberMe: challenge.rememberMe,
    startedAt,
    lastActiveAt: startedAt,
  };
  writePendingChallenge(null);
  persistSession(session);

  return {
    id: session.userId,
    username: session.username,
    displayName: session.displayName,
    role: session.role,
    email: session.email,
    mobile: session.mobile,
    lastLoginAt: new Date(startedAt).toISOString(),
  };
}

export async function resendAdminLoginOtp(): Promise<PendingAdminOtp> {
  const prev = readPendingChallenge();
  if (IS_LIVE_API && prev) {
    try {
      await apiRequest("/api/v1/auth/admin/otp/resend", {
        method: "POST",
        body: { identifier: liveIdentifier(prev.username) },
      });
      const updated: PendingAdminOtp = {
        ...prev,
        sentAt: Date.now(),
        expiresAt: Date.now() + ADMIN_OTP_TTL_SECONDS * 1000,
        attemptsLeft: ADMIN_OTP_MAX_ATTEMPTS,
      };
      writePendingChallenge(updated);
      return updated;
    } catch (err) {
      throw mapLiveAdminError(err);
    }
  }
  if (!prev) {
    throw new AdminAuthError(
      "otp-missing",
      "درخواست ورود فعالی یافت نشد؛ دوباره وارد شوید.",
    );
  }
  const now = Date.now();
  if (prev.lockedUntil && prev.lockedUntil > now) {
    throw new AdminAuthError(
      "otp-locked",
      "حساب موقتاً قفل است؛ لطفاً بعداً تلاش کنید.",
      { retryAfterSeconds: Math.ceil((prev.lockedUntil - now) / 1000) },
    );
  }

  const code = generateAdminOtp();
  const updated: PendingAdminOtp = {
    ...prev,
    code,
    sentAt: now,
    expiresAt: now + ADMIN_OTP_TTL_SECONDS * 1000,
    attemptsLeft: ADMIN_OTP_MAX_ATTEMPTS,
  };
  writePendingChallenge(updated);
  await smsProvider.send({
    to: prev.mobile,
    template: "admin_otp",
    variables: { code },
  });
  return updated;
}

export function cancelAdminPendingOtp() {
  writePendingChallenge(null);
}

/** Ends the current admin session and clears any pending OTP challenge. */
export async function logoutAdmin(): Promise<void> {
  // Unified logout: leaving the admin/POS panel also ends the storefront
  // customer session. Await the server logout before the caller
  // hard-navigates, or navigation aborts it and the still-valid session
  // cookie silently resurrects both sides on the next login click.
  beginUnifiedLogout();
  const clearLocal = () => {
    clearCustomerLocalSession();
    clearSession();
  };
  clearLocal();
  try {
    if (IS_LIVE_API) {
      await Promise.race([
        apiRequest("/api/v1/auth/logout", { method: "POST", body: {} }),
        new Promise((resolve) => window.setTimeout(resolve, 4000)),
      ]).catch(() => {
        // Tombstone still blocks local resurrection if this failed.
      });
    }
  } finally {
    clearLocal();
    endUnifiedLogout();
  }
}

/** Dev-only helper to switch between demo roles in development while mock mode is active. */
export function switchAdminRoleDev(role: AdminRole): AdminUser | null {
  if (process.env.NODE_ENV !== "development" || !IS_SMS_MOCK_MODE) return null;

  const account = DEMO_ADMIN_ACCOUNTS.find((item) => item.role === role);
  if (!account) return null;

  const existing = readStoredSession();
  const startedAt = Date.now();
  const session: AdminSession = {
    userId: account.id,
    role: account.role,
    username: account.username,
    displayName: account.displayName,
    email: account.email,
    mobile: account.mobile,
    rememberMe: existing?.rememberMe ?? true,
    startedAt,
    lastActiveAt: startedAt,
  };
  persistSession(session);
  return accountToUser(account, startedAt);
}

export function sanitizeAdminNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/admin") && !next.startsWith("/in-store")) return null;
  if (next.startsWith("//")) return null;
  if (next === "/admin/login" || next.startsWith("/admin/login?")) return null;
  return next;
}

function subscribeAdminAuth(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === ADMIN_SESSION_KEY || event.key === null) listener();
  };
  window.addEventListener(ADMIN_AUTH_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(ADMIN_AUTH_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getAdminAuthSnapshot(): string {
  const session = readStoredSession();
  return session ? JSON.stringify(session) : "";
}

function getServerAdminAuthSnapshot(): string {
  return "undefined";
}

export interface AdminAuthState {
  user: AdminUser | null;
  ready: boolean;
}

export function useAdminAuth(): AdminAuthState {
  const raw = useSyncExternalStore(
    subscribeAdminAuth,
    getAdminAuthSnapshot,
    getServerAdminAuthSnapshot,
  );

  // Memoize by raw snapshot: a fresh user object every render refired
  // every effect depending on `user` (login redirect 4x/s during the
  // OTP countdown re-render -> dual navigation -> tab freeze).
  return useMemo<AdminAuthState>(() => {
    if (raw === "undefined") return { user: null, ready: false };
    if (raw === "") return { user: null, ready: true };
    try {
      const session = JSON.parse(raw) as AdminSession;
      return {
        ready: true,
        user: {
          id: session.userId,
          username: session.username,
          displayName: session.displayName,
          role: session.role,
          email: session.email,
          mobile: session.mobile,
          lastLoginAt: new Date(session.startedAt).toISOString(),
        },
      };
    } catch {
      return { user: null, ready: true };
    }
  }, [raw]);
}
