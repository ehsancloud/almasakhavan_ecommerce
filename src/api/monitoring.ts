/**
 * Error monitoring hook (Sentry-ready no-op placeholder).
 * Wire Sentry SDK initialization here when `NEXT_PUBLIC_SENTRY_DSN` is supplied.
 */
export function reportClientError(
  error: unknown,
  context?: Record<string, unknown>,
): void {
  void error;
  void context;
}
