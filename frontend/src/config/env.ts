/**
 * Validated runtime environment config (`src/config/env.ts`).
 * Supports `NEXT_PUBLIC_API_MODE=mock|live` and fails clearly when live config is incomplete.
 */

export type ApiMode = "mock" | "live";
export type AppEnvName = "development" | "staging" | "production";

function normalizeBaseUrl(raw: string | undefined): string {
  return (raw?.trim() ?? "").replace(/\/+$/, "");
}

function parseApiMode(raw: string | undefined): ApiMode {
  return raw?.trim().toLowerCase() === "live" ? "live" : "mock";
}

function parseAppEnv(raw: string | undefined): AppEnvName {
  const value = raw?.trim().toLowerCase();
  if (value === "production") return "production";
  if (value === "staging") return "staging";
  return "development";
}

export interface AppEnvironment {
  apiMode: ApiMode;
  appEnv: AppEnvName;
  /**
   * Browser API origin. Empty string = same-origin relative requests
   * (`/api/v1/...`), which is what makes one build work on
   * localhost:3000, the Tailscale share proxy (:8080), and any future
   * domain without baking a host into the bundle. The Next rewrites
   * (direct :3000) and share-proxy.mjs (:8080) route `/api` to the
   * backend. Set only when the API truly lives on another origin.
   */
  apiBaseUrl: string;
  /**
   * Server-only absolute API origin for metadata/sitemap/middleware
   * fetches (relative URLs cannot be fetched server-side). Read from
   * the non-public `INTERNAL_API_BASE_URL`; in the browser bundle it
   * is undefined and falls back to `apiBaseUrl`. Defaults to the
   * local backend so same-origin browser mode needs no extra config.
   */
  internalApiBaseUrl: string;
  /**
   * Browser media origin. Empty = same-origin `/media/...` paths
   * (rewrites/proxy route them to MinIO). See `src/lib/media.ts`.
   */
  mediaBaseUrl: string;
  siteUrl: string;
  adminUrl: string;
  smsMode: ApiMode;
  adminIdleMinutes: number;
  sentryDsn: string;
}

export const ENV: AppEnvironment = {
  apiMode: parseApiMode(process.env.NEXT_PUBLIC_API_MODE),
  appEnv: parseAppEnv(process.env.NEXT_PUBLIC_APP_ENV ?? process.env.NODE_ENV),
  apiBaseUrl: normalizeBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL),
  internalApiBaseUrl:
    normalizeBaseUrl(process.env.INTERNAL_API_BASE_URL) ||
    normalizeBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL) ||
    "http://127.0.0.1:3001",
  mediaBaseUrl: normalizeBaseUrl(process.env.NEXT_PUBLIC_MEDIA_BASE_URL),
  siteUrl:
    normalizeBaseUrl(process.env.NEXT_PUBLIC_SITE_URL) ||
    "https://almasakhavan.ir",
  adminUrl: normalizeBaseUrl(process.env.NEXT_PUBLIC_ADMIN_URL),
  smsMode: parseApiMode(process.env.NEXT_PUBLIC_SMS_MODE),
  adminIdleMinutes:
    Number.parseInt(process.env.NEXT_PUBLIC_ADMIN_IDLE_MINUTES ?? "30", 10) || 30,
  sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() ?? "",
};

export const IS_LIVE_API = ENV.apiMode === "live";
export const IS_MOCK_API = ENV.apiMode === "mock";

/**
 * Validates required env variables at startup/call time.
 * Returns a human-readable list of missing/invalid settings instead of crashing silently.
 */
export function validateEnv(config: AppEnvironment = ENV): string[] {
  const errors: string[] = [];
  // Empty apiBaseUrl/mediaBaseUrl are valid: same-origin relative
  // `/api` + `/media` (see AppEnvironment). Only validate when set.
  if (config.apiBaseUrl) {
    try {
      new URL(config.apiBaseUrl);
    } catch {
      errors.push("مقدار NEXT_PUBLIC_API_BASE_URL یک آدرس معتبر نیست.");
    }
  }
  if (config.mediaBaseUrl && !config.mediaBaseUrl.startsWith("/")) {
    try {
      new URL(config.mediaBaseUrl);
    } catch {
      errors.push("مقدار NEXT_PUBLIC_MEDIA_BASE_URL یک آدرس معتبر نیست.");
    }
  }
  if (config.adminIdleMinutes < 1) {
    errors.push("مقدار NEXT_PUBLIC_ADMIN_IDLE_MINUTES باید حداقل ۱ دقیقه باشد.");
  }
  return errors;
}

export function assertValidEnv(config: AppEnvironment = ENV): void {
  const errors = validateEnv(config);
  if (errors.length > 0) {
    throw new Error(`خطای پیکربندی محیطی:\n- ${errors.join("\n- ")}`);
  }
}
