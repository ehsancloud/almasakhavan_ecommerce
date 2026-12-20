/**
 * Non-sensitive session *presence* cookies.
 *
 * The real session lives in HttpOnly backend cookies (live) or web storage
 * (mock), neither of which Next middleware can inspect for a server-side
 * redirect. On login the client therefore drops a valueless presence cookie
 * (`aa_admin_session=1` / `aa_customer_session=1`) that middleware checks
 * before rendering /admin, /in-store and /account shells. It carries no
 * identity or token and grants nothing by itself: every API call is still
 * authorized by the backend, and the client route guards still verify the
 * real session. Cleared on logout / session expiry.
 */
export const ADMIN_SESSION_COOKIE = "aa_admin_session";
export const CUSTOMER_SESSION_COOKIE = "aa_customer_session";

const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export function setSessionPresenceCookie(name: string) {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=1; Path=/; Max-Age=${MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
}

export function clearSessionPresenceCookie(name: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export function hasSessionPresenceCookie(name: string): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim().startsWith(`${name}=1`));
}
