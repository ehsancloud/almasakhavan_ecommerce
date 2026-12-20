# Live API wiring notes

Branch: `muse/live-api`. Mock mode remains the default fallback everywhere;
all live behaviour is gated on `NEXT_PUBLIC_API_MODE=live`.

## Run modes

Live (backend on :3001, frontend on :3000):

```dotenv
NEXT_PUBLIC_API_MODE=live
NEXT_PUBLIC_SMS_MODE=live
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
NEXT_PUBLIC_MEDIA_BASE_URL=http://localhost:3001
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Mock: set `NEXT_PUBLIC_API_MODE=mock` (and `NEXT_PUBLIC_SMS_MODE=mock`) and
rebuild/restart. `NEXT_PUBLIC_*` values are baked in at build time, so
changing mode requires `npm run build` + restart, not just a restart.

## Wired to the live backend

- **API client** (`src/api/client.ts`): unwraps `{success,data,message,meta}`,
  preserves `meta` for paginated lists, maps nested/top-level errors, sends
  `credentials: "include"` + `x-guest-token`, and retries once after
  `POST /api/v1/auth/refresh` on 401 (except auth endpoints).
- **Mappers/fetchers** (`src/lib/live-api.ts`): backend product/category/
  order/shipping shapes mapped onto existing frontend types; media URLs
  resolved against `NEXT_PUBLIC_MEDIA_BASE_URL`.
- **Storefront home**: best sellers + category sections + category tiles from
  `GET /api/v1/products` and `GET /api/v1/categories`.
- **Catalog** (`/products`): live products, variant-aware pricing/cart lines,
  price filter range widened for real Toman prices.
- **Product detail** (`/products/[slug]`): live product + similar products;
  dynamic loader fetches live by slug for non-static slugs.
- **Customer auth**: OTP request/verify against
  `/api/v1/auth/customer/otp/*`, HttpOnly cookie session, profile cached
  locally for synchronous rendering, `PATCH /api/v1/me` for name/email,
  live logout. New numbers: account is created during verify with a
  placeholder name, then the real name is set via `PATCH /api/v1/me`
  (backend consumes the OTP before checking registration, so a two-step
  verify-then-register with the same code is impossible).
- **Account orders**: `GET /api/v1/account/orders` mapped to the account UI.
- **Cart**: local lines carry backend variant IDs; live mode starts empty and
  drops stale mock lines. Server cart is synced at checkout
  (`POST /cart/items`, `POST /cart/coupon`).
- **Checkout**: shipping methods from `GET /api/v1/shipping-methods`,
  server repricing via `POST /api/v1/checkout/preview`, coupon validation via
  `POST /api/v1/discounts/validate`, order creation via
  `POST /api/v1/checkout/orders` (Idempotency-Key), redirect to the payment
  URL returned by the backend (Zarinpal sandbox locally).
- **Admin auth**: password + mandatory OTP via `/api/v1/auth/admin/login` +
  `/otp/verify`, session identity from `GET /api/v1/admin/me`, live
  resend/logout. Demo credential guide hidden in live mode. Usernames
  `admin`/`writer`/`support`/`pos` map to the seeded emails; email or mobile
  also work directly.
- **Admin data**: products store syncs from the live catalog, orders store
  syncs from `GET /api/v1/admin/orders` (admin session required), dashboard
  KPI cards overlay `GET /api/v1/admin/dashboard/summary`. This feeds the
  admin dashboard, products list, orders list and recent-orders table.
- **POS/in-store**: shared admin login; dashboard KPI cards overlay
  `GET /api/v1/in-store/dashboard`; inventory/products read via the synced
  products store.
- **Legacy service layer** (`src/lib/services`): paths corrected to
  `/api/v1/...` with live mappers for products/shipping/orders.

## Still mock / gaps

- Admin mutations (product create/edit/delete, order status changes,
  categories, blog, discounts, settings, tickets, reviews moderation,
  customers CRM) still write to localStorage stores; read paths above are
  live, writes are not yet sent to the backend.
- POS mutations and lists (invoices, purchases, cheques, payments,
  wholesale, parties) still use local mock stores; only dashboard KPIs and
  product/inventory reads are live.
- Blog, wholesale request form, contact, reviews submission UI, wishlist,
  banners/home sections, site settings: still static/mock in the UI even
  though backend endpoints exist.
- Sales chart + recent activities on the admin dashboard are still fixture
  data (summary KPIs, recent orders and top products are live-derived).
- Account support tickets, addresses book, profile extras beyond name/email:
  still local.
- Order tracking page still uses the local demo lookup.
- Coupon discount is validated + previewed and applied to the server cart
  before order creation; final discount is whatever the backend computes.
- Real SMS and real Zarinpal are backend configuration (console SMS +
  sandbox locally); OTP codes appear in the backend log in dev.

## Notes

- Backend CORS must include the exact frontend origin
  (`http://localhost:3000`) with credentials; already configured locally.
- Seeded product images are empty, so live products fall back to the
  category placeholder images; uploaded media resolves via the API origin
  (`next.config.ts` remotePatterns covers localhost:3001/9000).
