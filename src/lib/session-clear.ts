"use client";

/**
 * Unified logout helpers: customer and admin sessions share backend
 * HttpOnly cookies, but keep separate local profile/session records and
 * presence cookies. Logging out of either side must clear BOTH local
 * records so header/panel state cannot keep showing the other session.
 * Kept dependency-light (no auth-module imports) to avoid import cycles.
 */
import { STORAGE_KEYS } from "@/lib/config/storage-keys";
import {
  ADMIN_SESSION_COOKIE,
  CUSTOMER_SESSION_COOKIE,
  clearSessionPresenceCookie,
} from "@/lib/session-cookies";

const CUSTOMER_SESSION_KEY = "almasakhavan_session_v1";
const CUSTOMER_LIVE_PROFILE_KEY = "almasakhavan_live_profile_v1";
export const CUSTOMER_AUTH_EVENT = "almasakhavan:auth";
export const ADMIN_AUTH_EVENT_NAME = "almasakhavan:admin-auth";

/* Logout race guard: logout used to fire the server request without
 * awaiting it and hard-navigate immediately, which could abort the
 * request — the HttpOnly session cookie stayed valid, and the login
 * page's session revalidation then resurrected both local records and
 * auto-redirected to the account with no OTP. A revalidation that was
 * already in flight could likewise re-cache the profile after logout
 * cleared it. The generation + tombstone below make any sync that
 * started before (or during) a logout a no-op; only an explicit fresh
 * login in this tab clears the tombstone. */
const LOGOUT_TOMBSTONE_KEY = "almasakhavan_logged_out_v1";
let sessionGeneration = 0;
let logoutInFlight = false;

export function currentSessionGeneration(): number {
  return sessionGeneration;
}
export function isLogoutInFlight(): boolean {
  return logoutInFlight;
}
export function isLogoutTombstoned(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(LOGOUT_TOMBSTONE_KEY) === "1";
  } catch {
    return false;
  }
}
export function beginUnifiedLogout() {
  sessionGeneration += 1;
  logoutInFlight = true;
  try {
    window.sessionStorage.setItem(LOGOUT_TOMBSTONE_KEY, "1");
  } catch { /* ignore */ }
}
export function endUnifiedLogout() {
  logoutInFlight = false;
}
export function clearLogoutTombstone() {
  try {
    window.sessionStorage.removeItem(LOGOUT_TOMBSTONE_KEY);
  } catch { /* ignore */ }
}
/** True when a session sync must not resurrect local records. */
export function sessionSyncBlocked(generation?: number): boolean {
  if (logoutInFlight || isLogoutTombstoned()) return true;
  return generation !== undefined && generation !== sessionGeneration;
}

function removeEverywhere(key: string) {
  try {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage failures; presence cookie + event still update UI.
  }
}

export function clearCustomerLocalSession() {
  if (typeof window === "undefined") return;
  removeEverywhere(CUSTOMER_SESSION_KEY);
  removeEverywhere(CUSTOMER_LIVE_PROFILE_KEY);
  clearSessionPresenceCookie(CUSTOMER_SESSION_COOKIE);
  window.dispatchEvent(new Event(CUSTOMER_AUTH_EVENT));
}

export function clearAdminLocalSession() {
  if (typeof window === "undefined") return;
  removeEverywhere(STORAGE_KEYS.adminSession);
  removeEverywhere(STORAGE_KEYS.adminPendingOtp);
  clearSessionPresenceCookie(ADMIN_SESSION_COOKIE);
  window.dispatchEvent(new Event(ADMIN_AUTH_EVENT_NAME));
}
