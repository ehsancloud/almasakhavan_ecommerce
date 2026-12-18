"use client";

import { useSyncExternalStore } from "react";
import { toCanonicalMobile } from "@/lib/mobile";
import { toEnglishDigits } from "@/lib/format";
import {
  IS_SMS_MOCK_MODE,
  MOCK_OTP_CODE,
  smsProvider,
} from "@/lib/sms/provider";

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
  emitAuthChange();
}

export function logout() {
  removeKey(SESSION_KEY);
  emitAuthChange();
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
    if (event.key === SESSION_KEY || event.key === USERS_KEY) listener();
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
  if (raw === "undefined") return { user: null, ready: false };
  if (raw === "") return { user: null, ready: true };
  try {
    return { user: JSON.parse(raw) as AuthUser, ready: true };
  } catch {
    return { user: null, ready: true };
  }
}
