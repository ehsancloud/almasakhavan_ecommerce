"use client";

/**
 * Unified session sync (live mode).
 *
 * The backend has ONE identity and ONE HttpOnly cookie pair: logging in via
 * the storefront customer OTP or via admin password+OTP issues the same
 * session, usable on both sides (role/type claims + DB RBAC decide panel
 * access). The frontend historically kept two separate local records —
 * customer profile (localStorage) and admin session (sessionStorage) — plus
 * two middleware presence cookies, and each login only wrote its own side,
 * so the other side looked logged out and demanded a second OTP.
 *
 * This module is the single writer that mirrors a backend identity into
 * BOTH local records (or clears the admin record for plain customers).
 * Dependency-light (storage keys / cookies / events only, no auth-module
 * imports) to avoid import cycles, like session-clear.ts. It grants
 * nothing by itself: every API call is still authorized by the backend.
 */
import { STORAGE_KEYS } from "@/lib/config/storage-keys";
import type { AdminRole, AdminSession } from "@/lib/admin/types";
import {
  ADMIN_SESSION_COOKIE,
  CUSTOMER_SESSION_COOKIE,
  setSessionPresenceCookie,
} from "@/lib/session-cookies";
import {
  ADMIN_AUTH_EVENT_NAME,
  CUSTOMER_AUTH_EVENT,
  clearAdminLocalSession,
  clearLogoutTombstone,
  sessionSyncBlocked,
} from "@/lib/session-clear";

export const LIVE_PROFILE_KEY = "almasakhavan_live_profile_v1";

/** Backend identity as returned by OTP verify / GET /auth/session / /me. */
export interface UnifiedIdentity {
  id: string;
  mobile: string;
  email: string | null;
  fullName: string;
  createdAt?: string;
  type?: string | null;
  role?: string | null;
}

/**
 * Strict backend-role → panel-role mapping. Unknown/absent roles map to
 * null (no panel session is fabricated); plain customers never get one.
 */
export function mapBackendAdminRole(
  role: string | null | undefined,
): AdminRole | null {
  switch (role) {
    case "SUPER_ADMIN":
      return "super_admin";
    case "AUTHOR":
      return "writer";
    case "SUPPORT":
      return "support";
    case "POS_MANAGER":
      return "pos_manager";
    default:
      return null;
  }
}

export function isAdminIdentity(
  identity: Pick<UnifiedIdentity, "type" | "role"> | null | undefined,
): boolean {
  return (
    !!identity &&
    identity.type === "ADMIN" &&
    mapBackendAdminRole(identity.role) !== null
  );
}

function readExistingAdminSession(): AdminSession | null {
  try {
    const raw =
      window.sessionStorage.getItem(STORAGE_KEYS.adminSession) ??
      window.localStorage.getItem(STORAGE_KEYS.adminSession);
    return raw ? (JSON.parse(raw) as AdminSession) : null;
  } catch {
    return null;
  }
}

/**
 * Mirrors `identity` into both local session records + presence cookies.
 * Admin identities (incl. POS_MANAGER → in-store only, enforced by the
 * panel RBAC/guards) get an admin session; plain customers have any stale
 * admin record cleared so an identity switch cannot leak panel state.
 * Returns the panel role, or null for plain customers.
 */
export function syncUnifiedLocalSession(
  identity: UnifiedIdentity,
  opts: {
    username?: string;
    rememberMe?: boolean;
    startedAt?: number;
    /** Fresh OTP/password login in this tab: clears the logout tombstone. */
    explicitLogin?: boolean;
  } = {},
): AdminRole | null {
  if (typeof window === "undefined") return null;
  if (opts.explicitLogin) clearLogoutTombstone();
  else if (sessionSyncBlocked()) return null;

  // Storefront side: cached public profile (useAuth renders from this).
  try {
    window.localStorage.setItem(
      LIVE_PROFILE_KEY,
      JSON.stringify({
        id: identity.id,
        mobile: identity.mobile,
        fullName: identity.fullName,
        email: identity.email ?? "",
        createdAt: identity.createdAt ?? new Date().toISOString(),
        type: identity.type ?? null,
        role: identity.role ?? null,
      }),
    );
  } catch {
    // Ignore storage failures; presence cookie + event still update UI.
  }
  setSessionPresenceCookie(CUSTOMER_SESSION_COOKIE);
  window.dispatchEvent(new Event(CUSTOMER_AUTH_EVENT));

  const adminRole = isAdminIdentity(identity)
    ? mapBackendAdminRole(identity.role)
    : null;
  if (!adminRole) {
    clearAdminLocalSession();
    return null;
  }

  const existing = readExistingAdminSession();
  const sameUser = existing?.userId === identity.id;
  const now = Date.now();
  const session: AdminSession = {
    userId: identity.id,
    role: adminRole,
    username:
      opts.username ??
      (sameUser ? existing.username : undefined) ??
      identity.email?.split("@")[0] ??
      identity.mobile,
    displayName: identity.fullName,
    // readStoredSession requires a non-empty email; fall back like the
    // admin login flow does (identifier email, else mobile).
    email: identity.email || (sameUser ? existing.email : "") || identity.mobile,
    mobile: identity.mobile,
    rememberMe: opts.rememberMe ?? (sameUser ? existing.rememberMe : false),
    startedAt: opts.startedAt ?? (sameUser ? existing.startedAt : now),
    // Sync happens on login or on navigation/focus revalidation — i.e.
    // user activity on either side counts toward the shared session.
    lastActiveAt: now,
  };
  try {
    window.sessionStorage.setItem(
      STORAGE_KEYS.adminSession,
      JSON.stringify(session),
    );
    window.localStorage.removeItem(STORAGE_KEYS.adminSession);
  } catch {
    // Ignore storage errors.
  }
  setSessionPresenceCookie(ADMIN_SESSION_COOKIE);
  window.dispatchEvent(new Event(ADMIN_AUTH_EVENT_NAME));
  return adminRole;
}
