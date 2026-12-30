import { APP_CONFIG } from "@/config/app";
import { ENV } from "@/config/env";
import {
  ApiError,
  mapHttpStatusToCode,
  type BusinessErrorCode,
} from "@/api/errors";
import { reportClientError } from "@/api/monitoring";
import type { FieldErrorsMap, ListQueryParams } from "@/domain/types";

export interface ApiClientHooks {
  onUnauthorized?: () => void;
  onForbidden?: () => void;
}

const hooks: ApiClientHooks = {};

// Single-flight rotating refresh: dashboard mount fires ~10 API calls;
// if the access cookie expired, every 401 used to POST /auth/refresh
// independently (measured 11-29 refreshes, rotating-token races, tab
// freeze on admin login). All concurrent 401s now share one refresh.
let refreshInFlight: Promise<unknown> | null = null;
function refreshSessionOnce(): Promise<unknown> {
  refreshInFlight ??= apiRequest("/api/v1/auth/refresh", {
    method: "POST",
    body: {},
    _retriedAfterRefresh: true,
  }).finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

/** Registers auth/router interceptors (`401` → login, `403` → forbidden page). */
export function registerApiClientHooks(next: ApiClientHooks): void {
  hooks.onUnauthorized = next.onUnauthorized;
  hooks.onForbidden = next.onForbidden;
}

const GUEST_TOKEN_KEY = "almasakhavan_guest_token";

/** Current guest-cart identity, created on first use. */
export function getGuestToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    let token = window.localStorage.getItem(GUEST_TOKEN_KEY);
    if (!token) {
      token = crypto.randomUUID();
      window.localStorage.setItem(GUEST_TOKEN_KEY, token);
    }
    return token;
  } catch {
    return null;
  }
}

/**
 * Starts a fresh guest identity. Called after a guest cart is merged into
 * a customer's account and on logout, so the browser's guest cart is empty
 * while the customer's cart stays saved on their account.
 */
export function rotateGuestToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const token = crypto.randomUUID();
    window.localStorage.setItem(GUEST_TOKEN_KEY, token);
    return token;
  } catch {
    return null;
  }
}

export interface ApiRequestOptions<TBody = unknown> {
  /** Internal: prevents infinite refresh loops. */
  _retriedAfterRefresh?: boolean;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: TBody;
  headers?: Record<string, string>;
  query?: ListQueryParams;
  /** Required on order creation & payment start endpoints to prevent duplicate side-effects. */
  idempotencyKey?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: ListQueryParams): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, String(value));
      }
    }
  }
  const qs = params.toString();
  // Empty apiBaseUrl = same-origin relative `/api/v1/...`. This is the
  // shareable configuration: the identical build works on
  // localhost:3000 (Next rewrites), the Tailscale proxy (:8080), and
  // a real domain, because the browser never calls a baked-in host.
  if (!ENV.apiBaseUrl) return qs ? `${cleanPath}?${qs}` : cleanPath;
  const url = new URL(`${ENV.apiBaseUrl}${cleanPath}`);
  if (qs) url.search = qs;
  return url.toString();
}

/**
 * Single typed HTTP gateway for `NEXT_PUBLIC_API_MODE=live`.
 * Uses `credentials: "include"` so the backend can adopt `HttpOnly` cookies transparently.
 */
export async function apiRequest<TResponse, TBody = unknown>(
  path: string,
  options: ApiRequestOptions<TBody> = {},
): Promise<TResponse> {
  const url = buildUrl(path, options.query);
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? APP_CONFIG.api.defaultTimeoutMs,
  );

  // Merge caller AbortSignal (e.g., route change cancellation) with timeout signal.
  const onExternalAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...options.headers,
  };
  // Guest cart identity for the backend cart/checkout endpoints.
  if (typeof window !== "undefined" && !headers["x-guest-token"]) {
    const guestToken = getGuestToken();
    if (guestToken) headers["x-guest-token"] = guestToken;
  }
  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }

  try {
    const response = await fetch(url, {
      method: options.method ?? "GET",
      credentials: "include",
      headers,
      body:
        options.body === undefined
          ? undefined
          : options.body instanceof FormData
            ? options.body
            : JSON.stringify(options.body),
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") ?? "";
    const payload = contentType.includes("application/json")
      ? ((await response.json()) as Record<string, unknown>)
      : null;

    const nestedError =
      payload && typeof payload.error === "object" && payload.error !== null
        ? (payload.error as Record<string, unknown>)
        : null;
    const failed = !response.ok || payload?.success === false;

    if (failed) {
      // Session expired: try one rotating-refresh, then replay the request.
      if (
        response.status === 401 &&
        !options._retriedAfterRefresh &&
        // Token-issuing auth endpoints must not refresh-retry (loops), but
        // /auth/session is a plain authenticated GET: excluding it meant an
        // expired 15-minute access cookie was never renewed on session
        // revalidation and the user was logged out despite a valid 30-day
        // refresh cookie (every server restart / idle quarter-hour).
        (!path.includes("/auth/") || path.includes("/auth/session"))
      ) {
        try {
          await refreshSessionOnce();
          return apiRequest<TResponse, TBody>(path, {
            ...options,
            _retriedAfterRefresh: true,
          });
        } catch {
          // Refresh failed too; fall through to the original 401.
        }
      }
      const rawCode =
        typeof payload?.code === "string"
          ? payload.code
          : typeof nestedError?.code === "string"
            ? nestedError.code
            : null;
      const apiErr = new ApiError({
        status: response.status,
        code: (rawCode as BusinessErrorCode | null) ?? mapHttpStatusToCode(response.status),
        message:
          typeof payload?.message === "string"
            ? payload.message
            : typeof nestedError?.message === "string"
              ? nestedError.message
              : undefined,
        field_errors: (payload?.field_errors as FieldErrorsMap | undefined) ?? {},
        request_id:
          typeof payload?.request_id === "string"
            ? payload.request_id
            : response.headers.get("x-request-id") ?? undefined,
      });

      if (response.status === 401) hooks.onUnauthorized?.();
      if (response.status === 403) hooks.onForbidden?.();
      if (response.status >= 500) reportClientError(apiErr, { path, method: options.method });
      throw apiErr;
    }

    // Backend envelope: { success, data, message, meta }. Unwrap data,
    // preserving meta for paginated lists as { data, meta }.
    if (payload && "success" in payload && "data" in payload) {
      return (
        payload.meta ? { data: payload.data, meta: payload.meta } : payload.data
      ) as TResponse;
    }
    return payload as TResponse;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new ApiError({ status: 0, code: "TIMEOUT" });
    }
    const netErr = new ApiError({ status: 0, code: "NETWORK_ERROR" });
    reportClientError(netErr, { path, method: options.method });
    throw netErr;
  } finally {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener("abort", onExternalAbort);
  }
}
