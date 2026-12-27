import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  CUSTOMER_SESSION_COOKIE,
} from "@/lib/session-cookies";
import { ENV, IS_LIVE_API } from "@/config/env";

// Node runtime so the live blog existence check can reach the local API.
export const runtime = "nodejs";

/**
 * Server-side auth gate for the panel/account shells.
 *
 * Without this, unauthenticated requests to /admin/*, /in-store/* and
 * /account/* returned 200 HTML shells and only redirected after client JS
 * ran. Middleware now redirects to the matching login page (preserving the
 * destination in `next`) unless the session-presence cookie set at login is
 * present. The cookie is only a presence hint — real authorization stays
 * with the backend API and the client route guards.
 *
 * Login pages themselves are never gated, and mock mode works the same way
 * because mock logins set the same presence cookie.
 */
export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Live blog article: unknown slug must be a real 404. With
  // cacheComponents/PPR the page shell streams a 200 before notFound()
  // runs, so verify existence here and rewrite misses to an unmatched
  // route (renders the not-found UI with a 404 status).
  const blogSlug = pathname.match(/^\/blog\/([^/]+)$/)?.[1];
  if (blogSlug && IS_LIVE_API && ENV.internalApiBaseUrl) {
    try {
      const res = await fetch(
        `${ENV.internalApiBaseUrl}/api/v1/blog/${blogSlug}`,
        { method: "GET", cache: "no-store" },
      );
      if (res.status === 404) {
        // True 404 status: rewrite/notFound() stream the PPR shell as
        // 200 under cacheComponents, so answer directly here.
        return new NextResponse(
          '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>مقاله یافت نشد | الماس اخوان</title></head><body style="font-family:sans-serif;text-align:center;padding:4rem 1rem"><h1>مقاله یافت نشد</h1><p>مقاله مورد نظر پیدا نشد.</p><p><a href="/blog">بازگشت به وبلاگ</a></p></body></html>',
          {
            status: 404,
            headers: { "content-type": "text/html; charset=utf-8" },
          },
        );
      }
    } catch {
      // Backend unreachable: let the page's client loader handle it.
    }
    return NextResponse.next();
  }

  const isAdminArea =
    pathname === "/admin" ||
    (pathname.startsWith("/admin/") && pathname !== "/admin/login") ||
    pathname === "/in-store" ||
    pathname.startsWith("/in-store/");
  const isAccountArea =
    pathname === "/account" || pathname.startsWith("/account/");

  if (!isAdminArea && !isAccountArea) return NextResponse.next();

  // Unified session: login on either side sets both presence cookies, and
  // pre-unification sessions may carry only one — either hint lets the
  // shell render so the client guard can sync from the backend session
  // truth instead of demanding a second OTP. Presence is not
  // authorization: guards + backend RBAC still decide (plain customers
  // are bounced from panels, anonymous API calls stay 401/403).
  if (
    request.cookies.get(ADMIN_SESSION_COOKIE)?.value === "1" ||
    request.cookies.get(CUSTOMER_SESSION_COOKIE)?.value === "1"
  ) {
    return NextResponse.next();
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = isAdminArea ? "/admin/login" : "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/in-store/:path*",
    "/account/:path*",
    "/blog/:path*",
  ],
};
