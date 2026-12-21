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
