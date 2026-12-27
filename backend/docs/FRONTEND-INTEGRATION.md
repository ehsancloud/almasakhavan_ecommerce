# Frontend integration

Companion frontend repository: <https://github.com/ehsancloud/almasakhavan_ecommerce>

The frontend currently renders from static data and `localStorage` mock stores. It contains a typed live-API layer, but pages/components are not yet wired to it. This backend targets the canonical `/api/v1` layer and adds compatibility aliases where feasible; the frontend still needs a wiring pass.

## Environment

Local development, with the backend on port `3001` and Next.js on port `3000`:

```dotenv
NEXT_PUBLIC_API_MODE=live
NEXT_PUBLIC_SMS_MODE=live
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
NEXT_PUBLIC_MEDIA_BASE_URL=http://localhost:3001
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_ADMIN_URL=http://localhost:3000/admin
NEXT_PUBLIC_APP_ENV=development
NEXT_PUBLIC_ADMIN_IDLE_MINUTES=30
NEXT_PUBLIC_OTP_LENGTH=6
NEXT_PUBLIC_OTP_TTL_SECONDS=120
NEXT_PUBLIC_OTP_MAX_ATTEMPTS=5
NEXT_PUBLIC_OTP_LOCKOUT_SECONDS=900
NEXT_PUBLIC_MAX_UPLOAD_BYTES=5242880
NEXT_PUBLIC_DEFAULT_PAGE_SIZE=5
```

`NEXT_PUBLIC_API_BASE_URL` must not have a trailing slash; frontend paths append `/api/v1/...`.

Backend CORS must contain the exact frontend origin, for example:

```dotenv
CORS_ORIGINS=http://localhost:3000,https://almasakhavan.ir
COOKIE_SECURE=false
```

In production, use HTTPS origins and `COOKIE_SECURE=true`. Add a separate admin origin to `CORS_ORIGINS` if the admin panel is deployed separately.

## Required client change: response envelope

The backend specification requires:

```json
{ "success": true, "data": {}, "message": "...", "meta": {} }
```

The current frontend client returns parsed JSON without unwrapping. Before wiring pages, update the client so successful calls return `data`, while paginated calls preserve `meta`. A practical shape is:

```ts
const body = await response.json();
if (!response.ok || body.success === false) throw toApiError(body);
return body.meta ? { data: body.data, meta: body.meta } : body.data;
```

Errors already duplicate frontend-readable fields at the top level:

```json
{
  "success": false,
  "error": { "code": "VALIDATION_ERROR", "message": "...", "details": {} },
  "code": "VALIDATION_ERROR",
  "message": "...",
  "field_errors": {},
  "request_id": "..."
}
```

List metadata contains both forms:

```json
{ "page": 1, "limit": 20, "per_page": 20, "total": 42, "totalPages": 3, "total_pages": 3 }
```

List queries accept `page`, `limit` or `per_page`, `q`, `status`, `from`/`date_from`, `to`/`date_to`, and `sort` including `-created_at`.

## Auth and cookies

- Customer login is passwordless SMS OTP.
- Admin login is mobile/email + Argon2id password, then mandatory SMS OTP on every login.
- The backend accepts `Authorization: Bearer <access-token>` or the HttpOnly `access_token` cookie.
- Refresh uses a rotating HttpOnly `refresh_token` cookie scoped to `/api/v1/auth`, hashed in the database, with reuse detection.
- Browser calls should keep `credentials: "include"`.
- Tokens are also returned in auth response bodies for non-browser clients; the web frontend should prefer cookies and should not persist tokens in `localStorage`.
- Demo admin credentials in the frontend repository must not ship to production.

## Endpoint mapping

| Frontend expectation | Backend route | Notes |
|---|---|---|
| `GET /api/v1/admin/me` | same | Returns camelCase and snake_case identity fields plus permissions. |
| `POST /api/v1/auth/customer/otp/request` | same, alias of `/auth/otp/request` | Mobile normalized to `09xxxxxxxxx`. |
| `POST /api/v1/auth/customer/otp/verify` | same, alias of `/auth/otp/verify` | Sets auth cookies. |
| `POST /api/v1/auth/admin/login` | same | Step 1: password; step 2 is OTP verify. |
| `POST /api/v1/auth/admin/otp/verify` | same | Mandatory every admin login. |
| `POST /api/v1/auth/customer/logout` | same | Revokes refresh token and clears cookies. |
| `POST /api/v1/auth/admin/logout` | same | Revokes refresh token and clears cookies. |
| `GET /api/v1/products` | same | Filters/search/sort/price range; response includes frontend aliases such as `title`, `originalPrice`, weights and variants. |
| `GET /api/v1/products/{slug}` | same | Detail, specs, FAQs, approved reviews, similar products. |
| `GET /api/v1/categories` | same | Public categories. |
| `GET /api/v1/cart` | same | Guest token via `x-guest-token` or authenticated user. |
| `POST /api/v1/cart/merge` | same | Merges guest cart into customer cart, capped by available stock. |
| `POST /api/v1/checkout/preview` | same | Accepts `shipping_method_id`; server reprices everything. |
| `POST /api/v1/checkout/orders` | same | Honors `Idempotency-Key`; accepts frontend item shape. |
| `POST /api/v1/payments/zarinpal/create` | same | Honors `Idempotency-Key`; sandbox when configured/no merchant. |
| `POST /api/v1/payments/zarinpal/verify` | same | Idempotent and amount-checked. |
| `GET /api/v1/shipping-methods` | same | Admin-managed methods with frontend aliases. |
| `GET /api/v1/admin/discounts` | same | Alias for coupons. |
| `POST /api/v1/discounts/validate` | same | Coupon validation; checkout remains authoritative. |
| `GET /api/v1/blog`, `GET /api/v1/blog/{slug}` | same | Public blog. |
| `GET /api/v1/admin/reviews` | same | Moderation list. |
| `POST /api/v1/reviews` | same | Verified buyers only; starts pending moderation. |
| `GET /api/v1/account/orders` | same | Customer orders. |
| `GET /api/v1/account/tickets` | same | Customer tickets. |
| `GET /api/v1/settings/site` | same | Public site settings/contact/social data. |
| `GET /api/v1/admin/sms/templates` | same | Editable SMS templates. |
| `POST /api/v1/admin/sms/test` | same | Test send. |
| `POST /api/v1/wholesale-requests` | same | Creates a wholesale lead for POS follow-up. |
| `GET /api/v1/customers` | same | Admin customer/party view. |
| `GET /api/v1/customers/lookup?mobile=` | same | Lookup by normalized mobile. |
| `GET /api/v1/inventory/levels` | same | Shared online/POS inventory. |
| `GET /api/v1/inventory/movements` | same | Stock kardex. |
| `POST /api/v1/inventory/adjust` | same | Body `{ productId, variantId, delta, reason }`. |
| `GET /api/v1/in-store/invoices` | same | Alias mount of POS sales invoices. |
| `GET /api/v1/in-store/checks` | same | Alias for cheques. |
| `GET /api/v1/in-store/wholesale-requests` | same | Alias for wholesale leads. |
| `POST /api/v1/uploads` | same | Multipart field `file`; JPG/PNG/WebP, 5 MB maximum. |

See `docs/ENDPOINTS.md` for all 365 operations and `docs/openapi.json` for the machine-readable contract.

## Conflicts and resolutions

| Conflict | Resolution |
|---|---|
| Backend envelope vs frontend bare payloads | Backend follows the specification envelope; frontend client must unwrap `data` and preserve list `meta`. |
| Frontend error shape | Backend duplicates `code`, `message`, `field_errors`, and `request_id` at top level. |
| Snake_case DTOs vs camelCase requests/UI | Backend accepts and returns common aliases; new frontend code should prefer the OpenAPI names and map once at the client boundary. |
| Legacy unversioned `/api/...` layer vs canonical `/api/v1` | Use `/api/v1`; legacy frontend service paths should be deleted or ignored. |
| `/pos` + `cheques` vs `/in-store` + `checks` | Both mounts/aliases are implemented; `/pos` is canonical in backend docs. |
| Order-status vocabularies differ across storefront/admin/domain types | Backend enum is authoritative; frontend should map display labels from backend status values. |
| Blog category vocabularies differ | Backend `BlogCategory` records are authoritative; seed/admin data should define the final categories. |
| Coupon UI absent | Backend coupon apply/validate/checkout exists; frontend needs coupon input if the feature should be visible. |
| Product single reference price vs variant pricing | Backend variant price is authoritative; do not derive per-weight prices linearly in the frontend. |
| Weight grams in UI vs kilograms in variants | Backend variants use `weightKg` and also expose gram-oriented aliases where implemented; display formatting belongs in the frontend. |
| Static/mock stores | Replace page data sources with live services incrementally; setting live mode alone does not wire pages. |
| Demo credentials | Remove/rotate before production; seed password is development-only and admin OTP is still required. |

## Still mocked in the frontend

Until the wiring pass is done, storefront catalog/home/blog, cart/checkout, account, admin stores, POS stores, SMS, payment, uploads, inventory, shipping, reviews, wholesale, and customer data remain static or `localStorage`-backed in the frontend even though backend endpoints now exist.
