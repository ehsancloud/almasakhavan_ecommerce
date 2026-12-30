"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { toCanonicalMobile } from "@/lib/mobile";
import { toEnglishDigits } from "@/lib/format";
import {
  IS_SMS_MOCK_MODE,
  MOCK_OTP_CODE,
  smsProvider,
} from "@/lib/sms/provider";
import { IS_LIVE_API } from "@/config/env";
import {
  ADMIN_SESSION_COOKIE,
  CUSTOMER_SESSION_COOKIE,
  clearSessionPresenceCookie,
  hasSessionPresenceCookie,
  setSessionPresenceCookie,
} from "@/lib/session-cookies";
import { syncUnifiedLocalSession } from "@/lib/session-sync";
import { apiRequest } from "@/api/client";
import {
  beginUnifiedLogout,
  clearAdminLocalSession,
  currentSessionGeneration,
  endUnifiedLogout,
  sessionSyncBlocked,
} from "@/lib/session-clear";
import { ApiError } from "@/api/errors";

/**
 * AUTH ADAPTER (mock) — the single seam to replace when the OTP backend exists.
 *
 * Real flow (later):
 *   POST /api/auth/otp/request { mobile }                  → { ok, retryAfter }
 *   POST /api/auth/otp/verify  { mobile, code }            → { user } | { needsProfile, pendingToken }
 *   POST /api/auth/register    { pendingToken, fullName }  → { user } (+ HttpOnly session cookie)
 *   POST /api/auth/logout                                  → 204
 *
 * Today: everything runs in the browser with `localStorage`. The OTP is generated here and
 * returned as `devCode` (dev-only helper) because there is no SMS provider yet.
 */

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

export const OTP_LENGTH = 6;
/** Seconds the code stays valid (matches the "۲ دقیقه" copy on the OTP screen). */
export const OTP_TTL_SECONDS = 120;
/** Seconds before "ارسال مجدد کد" becomes available. */
export const OTP_RESEND_SECONDS = 60;
/** Wrong guesses allowed per issued code before it is burned. */
export const OTP_MAX_ATTEMPTS = 5;
/** Codes that can be requested per mobile within the rate-limit window. */
export const OTP_MAX_SENDS_PER_WINDOW = 5;
export const OTP_SEND_WINDOW_SECONDS = 15 * 60;

const USERS_KEY = "almasakhavan_users_v1";
const SESSION_KEY = "almasakhavan_session_v1";
const PENDING_KEY = "almasakhavan_pending_otp_v1";
const AUTH_EVENT = "almasakhavan:auth";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface AuthUser {
  id: string;
  mobile: string;
  fullName: string;
  email: string;
  createdAt: string;
  /**
   * Live backend identity kind/role (`/me` + OTP verify `user`): an admin
   * who signs in through the storefront OTP (e.g. مدیر کل / SUPER_ADMIN)
   * carries type="ADMIN" here even without a separate admin session.
   * Absent in mock mode and in pre-fix cached profiles (refreshed by
   * revalidateLiveSession).
   */
  type?: string | null;
  role?: string | null;
}

/** Admin-panel href for a storefront session, or null for plain customers. */
export function adminPanelHrefForUser(
  user: Pick<AuthUser, "type" | "role"> | null | undefined,
): string | null {
  if (!user) return null;
  const role = user.role ?? null;
  const isAdmin =
    user.type === "ADMIN" ||
    role === "SUPER_ADMIN" ||
    role === "AUTHOR" ||
    role === "SUPPORT" ||
    role === "POS_MANAGER";
  if (!isAdmin) return null;
  return role === "POS_MANAGER" ? "/in-store" : "/admin";
}

interface PendingOtp {
  mobile: string;
  /** Dev-only echo of the generated code — replace with an SMS provider on the backend. */
  code: string;
  expiresAt: number;
  attemptsLeft: number;
  sentAt: number;
  sendCount: number;
  windowStartedAt: number;
}

export type AuthErrorCode =
  | "invalid-mobile"
  | "invalid-name"
  | "invalid-code"
  | "expired"
  | "too-many-attempts"
  | "rate-limited"
  | "resend-cooldown"
  | "not-found"
  | "admin-mobile"
  | "unknown";

export class AuthError extends Error {
  code: AuthErrorCode;
  /** Seconds until the action is allowed again (rate limits / cooldown). */
  retryAfter?: number;

  constructor(code: AuthErrorCode, message: string, retryAfter?: number) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export interface RequestOtpResult {
  /** Only present in this mock — a real backend never returns the code to the client. */
  devCode: string;
  expiresAt: number;
  /** True when this mobile already has an account (mock-only hint; the real flow decides after verify). */
  isRegistered: boolean;
}

/* ------------------------------------------------------------------ */
/* Storage helpers (localStorage is unavailable during SSR)            */
/* ------------------------------------------------------------------ */

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota / private-mode errors.
  }
}

function removeKey(key: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore.
  }
}

function emitAuthChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AUTH_EVENT));
}

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/* ------------------------------------------------------------------ */
/* Live backend auth (NEXT_PUBLIC_API_MODE=live)                       */
/* Session lives in HttpOnly cookies; only the public profile is       */
/* cached locally so useAuth() can render synchronously.               */
/* ------------------------------------------------------------------ */

const LIVE_PROFILE_KEY = "almasakhavan_live_profile_v1";
const LIVE_PLACEHOLDER_NAME = "مشتری الماس اخوان";

/** True while a live profile still carries the auto-created placeholder name. */
export function isPlaceholderProfileName(fullName: string | null | undefined): boolean {
  return !fullName || fullName.trim() === LIVE_PLACEHOLDER_NAME;
}

interface LiveAuthResponse {
  user: {
    id: string;
    mobile: string;
    email: string | null;
    fullName: string;
    createdAt: string;
    type?: string | null;
    role?: string | null;
  };
}

function cacheLiveProfile(
  user: AuthUser | null,
  opts: { explicitLogin?: boolean } = {},
) {
  if (user) {
    // Unified session: mirror the backend identity into BOTH local records
    // (storefront profile + admin session for admin identities, stale admin
    // record cleared for plain customers) so neither side asks for a
    // second OTP.
    syncUnifiedLocalSession(user, { explicitLogin: opts.explicitLogin });
  } else {
    removeKey(LIVE_PROFILE_KEY);
    clearSessionPresenceCookie(CUSTOMER_SESSION_COOKIE);
    // Session gone on the backend => both sides out.
    clearAdminLocalSession();
    emitAuthChange();
  }
}

function readLiveProfile(): AuthUser | null {
  return readJson<AuthUser | null>(LIVE_PROFILE_KEY, null);
}

function toAuthUser(
  raw: LiveAuthResponse["user"],
  // PATCH /me responses omit type/role/createdAt; preserve the cached
  // identity fields so a profile edit cannot drop the admin-panel link.
  prev?: AuthUser | null,
): AuthUser {
  return {
    id: raw.id,
    mobile: raw.mobile,
    fullName: raw.fullName,
    email: raw.email ?? "",
    createdAt: raw.createdAt ?? prev?.createdAt ?? new Date().toISOString(),
    type: raw.type ?? prev?.type ?? null,
    role: raw.role ?? prev?.role ?? null,
  };
}

function mapLiveAuthError(err: unknown): AuthError {
  if (err instanceof ApiError) {
    if (err.code === "ADMIN_MOBILE") return new AuthError("admin-mobile", err.message);
    if (err.code === "OTP_INVALID") return new AuthError("invalid-code", err.message);
    if (err.code === "OTP_EXPIRED") return new AuthError("expired", err.message);
    if (err.code === "OTP_LOCKED") return new AuthError("too-many-attempts", err.message);
    if (err.status === 429) return new AuthError("rate-limited", err.message);
    if (err.status === 400 || err.status === 422)
      return new AuthError("invalid-mobile", err.message);
    return new AuthError("unknown", err.message);
  }
  return new AuthError("unknown", "خطا در ارتباط با سرور؛ دوباره تلاش کنید.");
}

let lastSessionRevalidateAt = 0;
let sessionRevalidateInFlight: Promise<AuthUser | null> | null = null;

/**
 * Revalidates the unified live session against the backend shared truth
 * (`GET /auth/session`, falling back to `/me` on older backends) and syncs
 * BOTH local records from it: an admin who logged in on either side is
 * logged in on the other with no second OTP, and a dead backend session
 * clears both sides. Throttled unless `force` (guards / login pages);
 * transient/network errors keep the cached profile. Returns the current
 * identity, or null when there is definitively no session.
 */
export function revalidateLiveSession(
  opts: { force?: boolean } = {},
): Promise<AuthUser | null> {
  if (!IS_LIVE_API || typeof window === "undefined")
    return Promise.resolve(null);
  // After a logout in this tab, never resurrect from a session cookie
  // whose server-side revocation may have been aborted/failed; only an
  // explicit fresh login clears the tombstone.
  if (sessionSyncBlocked()) return Promise.resolve(null);
  if (sessionRevalidateInFlight) return sessionRevalidateInFlight;
  if (!opts.force) {
    if (Date.now() - lastSessionRevalidateAt < 10_000)
      return Promise.resolve(readLiveProfile());
    // No local hint of a session at all: skip the guaranteed-401 call on
    // anonymous browsing. Guards/login pages force the check regardless.
    if (
      !readLiveProfile() &&
      !hasSessionPresenceCookie(CUSTOMER_SESSION_COOKIE) &&
      !hasSessionPresenceCookie(ADMIN_SESSION_COOKIE)
    )
      return Promise.resolve(null);
  }
  lastSessionRevalidateAt = Date.now();
  const generation = currentSessionGeneration();
  sessionRevalidateInFlight = (async (): Promise<AuthUser | null> => {
    try {
      let raw: LiveAuthResponse["user"] | undefined;
      try {
        const res = await apiRequest<{ user: LiveAuthResponse["user"] }>(
          "/api/v1/auth/session",
        );
        raw = res?.user;
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 404)) throw err;
        const res = await apiRequest<
          LiveAuthResponse | LiveAuthResponse["user"]
        >("/api/v1/me");
        raw =
          res && typeof res === "object" && "user" in res
            ? (res as LiveAuthResponse).user
            : (res as LiveAuthResponse["user"]);
      }
      // Logout happened while this check was in flight: its result is
      // stale and must not re-cache the profile it just cleared.
      if (sessionSyncBlocked(generation)) return null;
      if (raw?.id) {
        const user = toAuthUser(raw, readLiveProfile());
        cacheLiveProfile(user);
        return user;
      }
      return readLiveProfile();
    } catch (err) {
      if (sessionSyncBlocked(generation)) return null;
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        cacheLiveProfile(null);
        return null;
      }
      // Other failures (offline, 5xx): keep the cached profile.
      return readLiveProfile();
    } finally {
      sessionRevalidateInFlight = null;
    }
  })();
  return sessionRevalidateInFlight;
}

/**
 * Guard helper: while `needsCheck` (ready but no local user), force one
 * backend session sync before the caller redirects to a login page — the
 * shared backend cookie may already hold a session from the other side.
 * Returns true while that check is pending (render skeleton, don't
 * redirect yet). Mock mode never checks (separate demo identities).
 */
export function useUnifiedSessionCheck(needsCheck: boolean): boolean {
  const [checkState, setCheckState] = useState({ needsCheck, checking: true });
  // Reset to "checking" whenever the need flips (adjust state during
  // render, same pattern as the shells) so a redirect effect in the same
  // commit cannot fire before the backend sync has run.
  if (checkState.needsCheck !== needsCheck) {
    setCheckState({ needsCheck, checking: true });
  }
  useEffect(() => {
    if (!needsCheck || !IS_LIVE_API) return;
    let cancelled = false;
    void revalidateLiveSession({ force: true }).finally(() => {
      if (!cancelled) setCheckState({ needsCheck: true, checking: false });
    });
    return () => {
      cancelled = true;
    };
  }, [needsCheck]);
  return IS_LIVE_API && needsCheck && checkState.checking;
}

/* ------------------------------------------------------------------ */
/* Users                                                               */
/* ------------------------------------------------------------------ */

function readUsers(): AuthUser[] {
  return readJson<AuthUser[]>(USERS_KEY, []);
}

function writeUsers(users: AuthUser[]) {
  writeJson(USERS_KEY, users);
}

export function findUserByMobile(mobile: string): AuthUser | null {
  const canonical = toCanonicalMobile(mobile);
  if (!canonical) return null;
  return readUsers().find((user) => user.mobile === canonical) ?? null;
}

export function validateFullName(value: string): string | null {
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!trimmed) return "نام و نام خانوادگی را وارد کنید.";
  if (trimmed.length < 3) return "نام و نام خانوادگی باید حداقل ۳ حرف باشد.";
  if (trimmed.length > 60) return "نام و نام خانوادگی طولانی است.";
  return null;
}

export function validateEmail(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return "ایمیل واردشده معتبر نیست.";
  return null;
}

/* ------------------------------------------------------------------ */
/* OTP (mock)                                                          */
/* ------------------------------------------------------------------ */

function generateOtpCode(): string {
  if (IS_SMS_MOCK_MODE) return MOCK_OTP_CODE;
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(bytes[0] % 10 ** OTP_LENGTH).padStart(OTP_LENGTH, "0");
}

function readPendingOtp(): PendingOtp | null {
  const pending = readJson<PendingOtp | null>(PENDING_KEY, null);
  return pending && typeof pending.mobile === "string" ? pending : null;
}

export function clearPendingOtp() {
  removeKey(PENDING_KEY);
}

/** Remaining resend cooldown in seconds based on the stored pending OTP (0 when none). */
export function getResendCooldown(): number {
  const pending = readPendingOtp();
  if (!pending) return 0;
  const elapsed = (Date.now() - pending.sentAt) / 1000;
  return Math.max(0, Math.ceil(OTP_RESEND_SECONDS - elapsed));
}

/**
 * Requests an OTP for the given mobile. Enforces the resend cooldown and the
 * "N codes per window" limit so the mock behaves like the future server.
 */
export async function requestOtp(mobile: string): Promise<RequestOtpResult> {
  const canonical = toCanonicalMobile(mobile);
  if (!canonical) {
    throw new AuthError("invalid-mobile", "شماره موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).");
  }

  if (IS_LIVE_API) {
    try {
      const res = await apiRequest<{ expiresIn: number }>(
        "/api/v1/auth/customer/otp/request",
        { method: "POST", body: { mobile: canonical } },
      );
      writeJson(PENDING_KEY, {
        mobile: canonical,
        code: "",
        expiresAt: Date.now() + (res.expiresIn ?? OTP_TTL_SECONDS) * 1000,
        attemptsLeft: OTP_MAX_ATTEMPTS,
        sentAt: Date.now(),
        sendCount: 1,
        windowStartedAt: Date.now(),
      } satisfies PendingOtp);
      return {
        devCode: "",
        expiresAt: Date.now() + (res.expiresIn ?? OTP_TTL_SECONDS) * 1000,
        isRegistered: false,
      };
    } catch (err) {
      throw mapLiveAuthError(err);
    }
  }

  await wait(700);

  const now = Date.now();
  const existing = readPendingOtp();
  let sendCount = 0;
  let windowStartedAt = now;

  if (existing && existing.mobile === canonical) {
    const sinceSent = (now - existing.sentAt) / 1000;
    if (sinceSent < OTP_RESEND_SECONDS) {
      throw new AuthError(
        "resend-cooldown",
        "برای ارسال مجدد کمی صبر کنید.",
        Math.ceil(OTP_RESEND_SECONDS - sinceSent),
      );
    }

    const windowExpired = now - existing.windowStartedAt > OTP_SEND_WINDOW_SECONDS * 1000;
    windowStartedAt = windowExpired ? now : existing.windowStartedAt;
    sendCount = windowExpired ? 0 : existing.sendCount;

    if (sendCount >= OTP_MAX_SENDS_PER_WINDOW) {
      const retryAfter = Math.ceil(
        (existing.windowStartedAt + OTP_SEND_WINDOW_SECONDS * 1000 - now) / 1000,
      );
      throw new AuthError(
        "rate-limited",
        "تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً بعداً دوباره تلاش کنید.",
        retryAfter,
      );
    }
  }

  const pending: PendingOtp = {
    mobile: canonical,
    code: generateOtpCode(),
    expiresAt: now + OTP_TTL_SECONDS * 1000,
    attemptsLeft: OTP_MAX_ATTEMPTS,
    sentAt: now,
    sendCount: sendCount + 1,
    windowStartedAt,
  };
  writeJson(PENDING_KEY, pending);

  await smsProvider.send({
    to: canonical,
    template: "customer_otp",
    variables: { code: pending.code },
  });

  return {
    devCode: pending.code,
    expiresAt: pending.expiresAt,
    isRegistered: findUserByMobile(canonical) !== null,
  };
}

export type VerifyOtpResult =
  | { status: "login"; user: AuthUser }
  | { status: "needs-profile"; mobile: string };

/**
 * Verifies the code against the pending OTP. On success, existing accounts are logged in
 * immediately; new numbers get a "needs-profile" hand-off (the mock equivalent of the
 * server's pending-registration token).
 */
export async function verifyOtp(mobile: string, code: string): Promise<VerifyOtpResult> {
  const canonical = toCanonicalMobile(mobile);
  if (!canonical) {
    throw new AuthError("invalid-mobile", "شماره موبایل معتبر نیست.");
  }

  if (IS_LIVE_API) {
    try {
      // Placeholder name lets the backend create the account for new numbers
      // in the same call; registerAccount() then sets the real name via PATCH /me.
      const res = await apiRequest<LiveAuthResponse>(
        "/api/v1/auth/customer/otp/verify",
        {
          method: "POST",
          body: {
            mobile: canonical,
            code: toEnglishDigits(code).replace(/\D/g, ""),
            fullName: LIVE_PLACEHOLDER_NAME,
          },
        },
      );
      clearPendingOtp();
      const user = toAuthUser(res.user);
      if (isPlaceholderProfileName(user.fullName)) {
        // Do NOT cache the placeholder profile yet: caching it makes
        // useAuth() report a signed-in user, and the login page's
        // auto-redirect effect then races the name step — landing on
        // /account with the placeholder name, or swallowing the later
        // post-profile redirect and stranding the user on /login.
        // The backend session cookie already exists; registerAccount()
        // caches the real profile once the name is saved.
        return { status: "needs-profile", mobile: canonical };
      }
      cacheLiveProfile(user, { explicitLogin: true });
      return { status: "login", user };
    } catch (err) {
      throw mapLiveAuthError(err);
    }
  }

  await wait(700);

  const pending = readPendingOtp();
  if (!pending || pending.mobile !== canonical) {
    throw new AuthError("expired", "کد تأیید منقضی شده است. لطفاً کد جدید دریافت کنید.");
  }

  if (Date.now() > pending.expiresAt) {
    clearPendingOtp();
    throw new AuthError("expired", "کد تأیید منقضی شده است. لطفاً کد جدید دریافت کنید.");
  }

  if (pending.attemptsLeft <= 0) {
    clearPendingOtp();
    throw new AuthError(
      "too-many-attempts",
      "تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً کد جدید دریافت کنید.",
    );
  }

  const normalizedCode = toEnglishDigits(code).replace(/\D/g, "");
  if (normalizedCode.length !== OTP_LENGTH || normalizedCode !== pending.code) {
    const attemptsLeft = pending.attemptsLeft - 1;
    if (attemptsLeft <= 0) {
      clearPendingOtp();
      throw new AuthError(
        "too-many-attempts",
        "تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً کد جدید دریافت کنید.",
      );
    }
    writeJson(PENDING_KEY, { ...pending, attemptsLeft });
    throw new AuthError("invalid-code", "کد واردشده نادرست است. دوباره بررسی کنید.");
  }

  clearPendingOtp();

  const user = findUserByMobile(canonical);
  if (user) {
    startSession(user.id);
    return { status: "login", user };
  }

  return { status: "needs-profile", mobile: canonical };
}

/** Completes registration after OTP verification for a brand-new mobile number. */
export async function registerAccount(mobile: string, fullName: string): Promise<AuthUser> {
  const canonical = toCanonicalMobile(mobile);
  if (!canonical) {
    throw new AuthError("invalid-mobile", "شماره موبایل معتبر نیست.");
  }
  const nameError = validateFullName(fullName);
  if (nameError) {
    throw new AuthError("invalid-name", nameError);
  }

  if (IS_LIVE_API) {
    try {
      const res = await apiRequest<LiveAuthResponse["user"]>("/api/v1/me", {
        method: "PATCH",
        body: { fullName: fullName.trim().replace(/\s+/g, " ") },
      });
      const user = toAuthUser(res, readLiveProfile());
      cacheLiveProfile(user, { explicitLogin: true });
      return user;
    } catch (err) {
      throw mapLiveAuthError(err);
    }
  }

  await wait(700);

  const existing = findUserByMobile(canonical);
  if (existing) {
    startSession(existing.id);
    return existing;
  }

  const user: AuthUser = {
    id: `u_${crypto.randomUUID()}`,
    mobile: canonical,
    fullName: fullName.trim().replace(/\s+/g, " "),
    email: "",
    createdAt: new Date().toISOString(),
  };
  writeUsers([...readUsers(), user]);
  await smsProvider.send({
    to: canonical,
    template: "account_created",
    variables: { name: fullName.trim() },
  });

  startSession(user.id);
  return user;
}

/* ------------------------------------------------------------------ */
/* Session (mock)                                                      */
/* ------------------------------------------------------------------ */

function readSessionUserId(): string | null {
  const session = readJson<{ userId?: string } | null>(SESSION_KEY, null);
  return session?.userId ?? null;
}

function startSession(userId: string) {
  writeJson(SESSION_KEY, { userId, startedAt: Date.now() });
  setSessionPresenceCookie(CUSTOMER_SESSION_COOKIE);
  emitAuthChange();
}

export async function logout(): Promise<void> {
  // Unified logout: leaving the storefront account also ends any admin
  // panel session (shared backend cookies + separate local records).
  // Await the server logout BEFORE the caller hard-navigates: navigating
  // immediately aborted the request, leaving the HttpOnly session valid
  // so the next login click silently resurrected the account (no OTP).
  beginUnifiedLogout();
  const clearLocal = () => {
    clearAdminLocalSession();
    removeKey(SESSION_KEY);
    clearSessionPresenceCookie(CUSTOMER_SESSION_COOKIE);
    if (IS_LIVE_API) cacheLiveProfile(null);
  };
  clearLocal();
  emitAuthChange();
  try {
    if (IS_LIVE_API) {
      await Promise.race([
        apiRequest("/api/v1/auth/logout", { method: "POST", body: {} }),
        wait(4000),
      ]).catch(() => {
        // Tombstone still blocks local resurrection if this failed.
      });
    }
  } finally {
    clearLocal();
    endUnifiedLogout();
    emitAuthChange();
  }
}

/** Updates the signed-in user's profile and notifies subscribers. */
export async function updateProfile(
  userId: string,
  patch: { fullName: string; email: string },
): Promise<AuthUser> {
  const nameError = validateFullName(patch.fullName);
  if (nameError) throw new AuthError("invalid-name", nameError);
  const emailError = validateEmail(patch.email);
  if (emailError) throw new AuthError("unknown", emailError);

  if (IS_LIVE_API) {
    try {
      const res = await apiRequest<LiveAuthResponse["user"]>("/api/v1/me", {
        method: "PATCH",
        body: {
          fullName: patch.fullName.trim().replace(/\s+/g, " "),
          ...(patch.email.trim() ? { email: patch.email.trim() } : {}),
        },
      });
      const user = toAuthUser(res, readLiveProfile());
      cacheLiveProfile(user);
      return user;
    } catch (err) {
      throw mapLiveAuthError(err);
    }
  }

  await wait(600);

  const users = readUsers();
  const index = users.findIndex((user) => user.id === userId);
  if (index === -1) throw new AuthError("not-found", "حساب کاربری یافت نشد.");

  const updated: AuthUser = {
    ...users[index],
    fullName: patch.fullName.trim().replace(/\s+/g, " "),
    email: patch.email.trim(),
  };
  const next = [...users];
  next[index] = updated;
  writeUsers(next);
  emitAuthChange();
  return updated;
}

/* ------------------------------------------------------------------ */
/* React binding — `useAuth()`                                         */
/* ------------------------------------------------------------------ */

function subscribeAuth(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (
      event.key === SESSION_KEY ||
      event.key === USERS_KEY ||
      event.key === LIVE_PROFILE_KEY
    )
      listener();
  };
  window.addEventListener(AUTH_EVENT, listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(AUTH_EVENT, listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getAuthSnapshot(): string {
  if (typeof window === "undefined") return "";
  if (IS_LIVE_API) {
    const profile = readLiveProfile();
    return profile ? JSON.stringify(profile) : "";
  }
  const userId = readSessionUserId();
  if (!userId) return "";
  const user = readUsers().find((entry) => entry.id === userId);
  return user ? JSON.stringify(user) : "";
}

function getServerAuthSnapshot(): string {
  return "undefined";
}

export interface AuthState {
  user: AuthUser | null;
  /** False until the client has read localStorage (prevents redirect flicker on first paint). */
  ready: boolean;
}

/** Reactive auth state backed by localStorage; safe for SSR (returns `ready: false`). */
export function useAuth(): AuthState {
  const raw = useSyncExternalStore(subscribeAuth, getAuthSnapshot, getServerAuthSnapshot);
  // Stable user identity (see useAdminAuth): fresh objects refire effects.
  return useMemo<AuthState>(() => {
    if (raw === "undefined") return { user: null, ready: false };
    if (raw === "") return { user: null, ready: true };
    try {
      return { user: JSON.parse(raw) as AuthUser, ready: true };
    } catch {
      return { user: null, ready: true };
    }
  }, [raw]);
}
