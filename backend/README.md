# Almas Akhavan backend — الماس اخوان

Production-oriented backend for the Almas Akhavan rice store in Arak. One codebase serves:

1. Public storefront and customer account.
2. Site admin panel.
3. In-person/wholesale POS panel.

Companion frontend repository: <https://github.com/ehsancloud/almasakhavan_ecommerce>

The frontend is not included in this backend package. See `docs/FRONTEND-INTEGRATION.md` for the contract, required frontend client change, environment variables, aliases, and remaining frontend wiring work.

## Stack

- Node.js 22+ and TypeScript strict mode.
- NestJS 11 with Fastify.
- PostgreSQL 16 and Prisma 6.
- Redis 7 and BullMQ, with graceful inline/local-timer degradation when Redis is absent or queues are disabled.
- Zod validation and environment validation.
- JWT access tokens plus rotating, hashed refresh-token cookies with reuse detection.
- Argon2id admin passwords and mandatory SMS OTP for every admin login.
- Pino structured logging with request IDs and secret redaction.
- Helmet, explicit CORS allowlist, throttling.
- S3/MinIO or local storage abstraction, image magic-byte validation, Sharp thumbnails.
- `jalaali-js` for Jalali presentation/report grouping.
- ExcelJS XLSX exports and printable RTL HTML for invoices/orders/reports.
- Vitest unit, integration-style, and HTTP e2e-style tests.
- Multi-stage Dockerfile, Docker Compose, and GitHub Actions CI.

## Architecture by phase

| Phase | Area | Main locations |
|---|---|---|
| 0 | ERD and endpoint contract | `docs/ERD.md`, `docs/ENDPOINTS.md`, `docs/openapi.json`, `prisma/schema.prisma` |
| 1 | Foundation, auth, RBAC, audit | `src/common`, `src/config`, `src/modules/auth`, `src/modules/core` |
| 2 | Catalog and public content | `src/modules/catalog`, `src/modules/content` |
| 3 | Cart, coupons, shipping, checkout, payments, tracking, account | `src/modules/commerce` |
| 4 | Blog, CMS, contact, newsletter, tickets, reviews | `src/modules/content`, `src/modules/commerce`, `src/modules/admin` |
| 5 | Admin dashboard, CRUD, reports, inventory | `src/modules/admin` |
| 6 | POS parties, invoices, purchases, cheques, payments, ledger, reports | `src/modules/pos` |
| 7 | Hardening, jobs, Docker, CI, docs | `src/modules/core/jobs.ts`, `Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml` |

The implementation is a modular monolith: feature folders under `src/modules/*`, thin controllers, explicit domain services for auth/checkout/payment/stock/ledger/coupons, and a typed generic CRUD helper only where admin/POS tables genuinely share list/create/update/delete/export behavior. Prisma is the repository layer. There is currently one Nest module wiring the feature folders; split it into per-feature Nest modules if the team grows.

## Business rules implemented

- Money is integer Toman. Database money fields use `BigInt`; API responses serialize them as JSON numbers.
- Dates are stored in UTC and returned as ISO-8601. Jalali conversion is used for presentation and report grouping.
- Persian/Arabic digits, Arabic `ي`/`ك`, mobile numbers, Iranian national-code checksum, and 10-digit postal codes are normalized/validated.
- Success envelope: `{ success, data, message, meta }`.
- Error envelope: `{ success:false, error:{ code, message, details } }`, plus top-level `code`, `message`, `field_errors`, and `request_id` for the existing frontend client.
- Reusable list contract: `page`, `limit`/`per_page` capped at 100, `q`, `status`, `from`/`date_from`, `to`/`date_to`, `sort`.
- Human-readable numbers: orders `#10025`, tickets `#238`, sales invoices `F-1042`, purchases `P-205`, payment documents `R-308`; invoice prefix is configurable in POS settings.
- Guest checkout with guest cart token, OTP completion, account creation/linking, and cart merge on login.
- Admin-managed shipping methods with optional free-shipping threshold; orders snapshot shipping name and price.
- Wholesale inquiries create leads shown in POS and convertible once to a unified `Party`.
- Reviews are restricted to verified buyers and affect product rating only after approval.
- Editable SMS templates with whitelisted variables, preview/test send, and OTP `{code}` requirement.
- Cheque reminder SMS to the cheque owner, default 3 days before due date, plus admin notification.
- One `Party` record links online user, POS invoices, purchases, cheques, payments, and balance.
- One product has weight variants, normally 1/5/10 kg, each with price, compare-at price, stock, reserved stock, and low-stock threshold.
- Shared inventory across online, POS, and wholesale. Stock changes go through `StockMovement` kardex entries in transactions and must not go negative.
- Checkout reserves stock with TTL; expiry releases reservations, cancels still-unpaid orders, and restores coupon usage.
- Totals are recomputed server-side: subtotal, coupon, shipping/free-shipping threshold.
- Coupon redemption is atomic and supports once-per-customer.
- Zarinpal and sandbox payment adapters sit behind a provider interface. Callback verification is idempotent and amount-checked before marking an order paid.
- POS ledger balances are derived from opening balance plus debit/credit entries. Cheque clearing/bouncing and document cancellation post reversing entries.
- Blog HTML is sanitized with an allowlist. Slugs are unique with Persian transliteration.
- Admin mutations are audit-logged; business entities use soft delete where applicable.
- `Idempotency-Key` is honored for order creation and payment initiation.

## Quick start with Docker Compose

Prerequisites: Docker with Compose, Node.js 22+, npm.

```bash
cp .env.example .env
# Edit .env: replace JWT_ACCESS_SECRET, OTP_PEPPER, PAYMENT_SECRET_KEY,
# SEED_ADMIN_PASSWORD, CORS origins, and provider settings.

docker compose up -d postgres redis minio minio-init

npm ci
npx prisma generate
npm run prisma:deploy
npm run db:seed

docker compose up -d --build api
```

Then open:

- Health: <http://localhost:3001/health>
- Readiness: <http://localhost:3001/ready>
- Swagger: <http://localhost:3001/docs>
- API base: `http://localhost:3001/api/v1`
- MinIO console: <http://localhost:9001>

The one-shot `minio-init` service creates the `almas-akhavan` bucket (public-download, matching `S3_PUBLIC_URL`) so uploads work on first run; the API itself never creates buckets. If you rename `S3_BUCKET`, update `minio-init` in `docker-compose.yml` to match. This Compose setup is for local development — use real credentials and a tighter bucket policy in production.

For local API development instead of the Compose API container:

```bash
cp .env.example .env
docker compose up -d postgres redis minio minio-init
npm ci
npx prisma generate
npm run prisma:deploy
npm run db:seed
npm run start:dev
```

The backend defaults to port `3001` in `.env.example` so the Next.js frontend can use port `3000`.

## Frontend environment

```dotenv
NEXT_PUBLIC_API_MODE=live
NEXT_PUBLIC_SMS_MODE=live
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
NEXT_PUBLIC_MEDIA_BASE_URL=http://localhost:3001
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_ADMIN_URL=http://localhost:3000/admin
NEXT_PUBLIC_APP_ENV=development
```

Important: the current frontend client does not unwrap the backend envelope and its pages still use static/localStorage data. Setting live mode alone will not wire the UI. Follow `docs/FRONTEND-INTEGRATION.md`.

## Seed data and development admins

The seed is idempotent-ish and uses upserts. It creates roles/permissions, rice categories, five products with 1/5/10 kg variants and opening stock movements, shipping methods, FAQ/CMS content, blog categories/posts, banners, SMS templates, a sample coupon, suppliers/parties, demo data, and one admin per admin role:

| Role | Email | Mobile |
|---|---|---|
| `SUPER_ADMIN` | `admin@almasakhavan.ir` | `09120000001` |
| `AUTHOR` | `author@almasakhavan.ir` | `09120000002` |
| `SUPPORT` | `support@almasakhavan.ir` | `09120000003` |
| `POS_MANAGER` | `pos@almasakhavan.ir` | `09120000004` |

The seed password comes from `SEED_ADMIN_PASSWORD` and defaults to `Admin@12345` in `.env.example`. This is development-only. Change it before seeding any shared environment and rotate/remove seeded admins before production. Admin login still requires SMS OTP; with `SMS_PROVIDER=console`, the code is logged by the API in development.

## Scripts

| Command | Purpose |
|---|---|
| `npm run start:dev` | Nest watch-mode development server |
| `npm run build` | Production TypeScript/Nest build |
| `npm run start:prod` | Run `dist/main.js` |
| `npm test` | Vitest unit + integration-style + HTTP e2e-style tests |
| `npm run test:e2e` | HTTP e2e-style tests only |
| `npm run lint` | ESLint |
| `npm run format` | Prettier for `src` and `test` |
| `npm run prisma:validate` | Validate Prisma schema |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:migrate` | Create/apply a development migration |
| `npm run prisma:deploy` | Apply migrations in CI/production |
| `npm run db:seed` | Run idempotent-ish seed |

## API documentation

- Swagger UI: `/docs`
- OpenAPI JSON: `docs/openapi.json`
- Endpoint table: `docs/ENDPOINTS.md` — 365 operations across 246 paths, including frontend aliases.
- ERD: `docs/ERD.md`
- Frontend contract: `docs/FRONTEND-INTEGRATION.md`
- Setup guide (local test + production server): `docs/SETUP.md`

Regenerate OpenAPI after route changes:

```bash
npm run build
EXPORT_OPENAPI=1 DATABASE_URL=postgresql://almas:almas@localhost:5432/almas \
JWT_ACCESS_SECRET=dev-secret-at-least-32-characters QUEUES_ENABLED=false \
node -e "const {createApp}=require('./dist/main.js'); (async()=>{const app=await createApp(); await app.init(); await app.close();})()"
```

## Permission matrix

`SUPER_ADMIN` has every permission. `CUSTOMER` has no admin permissions and can access only customer-owned resources.

| Permission | SUPER_ADMIN | AUTHOR | SUPPORT | POS_MANAGER |
|---|---:|---:|---:|---:|
| `dashboard.read` | ✓ | ✓ | ✓ |  |
| `products.read` | ✓ | ✓ | ✓ | ✓ |
| `products.write` | ✓ |  |  |  |
| `categories.write` | ✓ |  |  |  |
| `orders.read` | ✓ |  | ✓ |  |
| `orders.update` | ✓ |  |  |  |
| `customers.read` | ✓ |  | ✓ |  |
| `customers.write` | ✓ |  |  |  |
| `blog.write` | ✓ | ✓ |  |  |
| `coupons.write` | ✓ |  |  |  |
| `tickets.read` | ✓ |  | ✓ |  |
| `tickets.reply` | ✓ |  | ✓ |  |
| `reviews.moderate` | ✓ |  |  |  |
| `banners.write` | ✓ | ✓ |  |  |
| `content.write` | ✓ | ✓ |  |  |
| `settings.write` | ✓ |  |  |  |
| `shipping.write` | ✓ |  |  |  |
| `sms-templates.write` | ✓ |  |  |  |
| `admins.write` | ✓ |  |  |  |
| `reports.read` | ✓ |  |  |  |
| `inventory.read` | ✓ |  |  | ✓ |
| `inventory.write` | ✓ |  |  | ✓ |
| `pos.dashboard.read` | ✓ |  |  | ✓ |
| `pos.parties.read` | ✓ |  |  | ✓ |
| `pos.parties.write` | ✓ |  |  | ✓ |
| `pos.sales.read` | ✓ |  |  | ✓ |
| `pos.sales.write` | ✓ |  |  | ✓ |
| `pos.purchases.read` | ✓ |  |  | ✓ |
| `pos.purchases.write` | ✓ |  |  | ✓ |
| `pos.cheques.read` | ✓ |  |  | ✓ |
| `pos.cheques.write` | ✓ |  |  | ✓ |
| `pos.payments.read` | ✓ |  |  | ✓ |
| `pos.payments.write` | ✓ |  |  | ✓ |
| `pos.leads.read` | ✓ |  |  | ✓ |
| `pos.leads.write` | ✓ |  |  | ✓ |
| `pos.reports.read` | ✓ |  |  | ✓ |
| `pos.settings.read` | ✓ |  |  | ✓ |
| `pos.settings.write` | ✓ |  |  | ✓ |
| `ledger.read` | ✓ |  |  | ✓ |

## OTP rate limits

OTP issuance (`AuthService.requestOtp`) is capped per purpose (`CUSTOMER_LOGIN`,
`REGISTER`, `ADMIN_LOGIN`, `GUEST_CHECKOUT` are separate pools, so customer
traffic cannot lock out admin login from a shared NAT/localhost):

- Resend cooldown: `OTP_COOLDOWN_SECONDS` (default 60s) per mobile+purpose.
- Per mobile+purpose: max 5 codes/hour and 10 codes/day.
- Per IP+purpose: max 20 codes/hour.
- Verify: `OTP_MAX_ATTEMPTS` (default 5) wrong attempts locks the code;
  `OTP_TTL_SECONDS` (default 120s) expiry. HTTP throttle: 5 req/min/IP on
  OTP request/admin-login routes.

Every SMS send (console adapter included) is recorded in `SmsLog` with the
OTP code masked; admins can read it via `GET /api/v1/admin/sms-logs`.

## Decisions and defaults

- **SMS provider:** console adapter for development, generic HTTP adapter (`SMS_HTTP_URL`/`SMS_HTTP_API_KEY`/`SMS_HTTP_SENDER`), and Faraz SMS (`SMS_PROVIDER=faraz`, alias `farazsms`). Production must not use the console adapter because it logs OTP codes.

### Faraz SMS (فراز اس‌ام‌اس)

Set in `backend/.env` (never commit a real key):

```bash
SMS_PROVIDER=faraz
FARAZSMS_API_KEY=            # panel → خدمات و وب‌سرویس → لیست کلیدهای دسترسی
FARAZSMS_LINE_NUMBER=        # your Faraz sender line number
FARAZSMS_OTP_PATTERN_CODE=   # optional, see below
FARAZSMS_BASE_URL=https://api.iranpayamak.com
FARAZSMS_NUMBER_FORMAT=english
```

If the API key or line number is still missing while `SMS_PROVIDER=faraz`,
startup does not fail: the backend logs one warning naming the missing
variables and falls back to the console provider (OTP codes keep printing to
the backend log / dashboard OTP tab, and `SmsLog` records provider
`console`). Fill both values and restart to activate Faraz. OTP sends (`otp`/`admin-otp` templates) use the pattern
endpoint (`POST /ws/v1/sms/pattern`, attribute `code`) when
`FARAZSMS_OTP_PATTERN_CODE` is set — create that pattern in the Faraz panel
with a `%code%` placeholder and paste its pattern code here. Without a pattern
code, OTPs and all other notifications go through the simple endpoint
(`POST /ws/v1/sms/simple`). Recipients are normalized to `09xxxxxxxxx`,
each send carries an `Idempotency-Key` UUID, and the provider message id is
stored as `SmsLog.providerRef` (OTP codes stay masked in `SmsLog`).
- **Hosting:** Docker-based and VPS-agnostic. Compose provides API, PostgreSQL, Redis, and MinIO.
- **Payment:** Zarinpal behind a provider interface, plus sandbox. Amounts are sent to Zarinpal in Toman with `currency: 'IRT'`. If no merchant ID is configured or sandbox is enabled, sandbox behavior is used.
- **PDF:** printable RTL HTML with browser print-to-PDF. This avoids shipping headless Chrome in the API image. XLSX exports are generated directly with ExcelJS.
- **Logging:** Pino via `nestjs-pino`, JSON logs, request IDs, and redaction for authorization, cookies, passwords, OTP codes, and set-cookie headers.
- **Password hashing:** Argon2id through the `argon2` package.
- **Validation:** Zod schemas with a custom Nest pipe, keeping validation close to DTO parsing and Persian error messages.
- **Queues:** BullMQ queues for SMS, cheque reminders, reservation expiry, report exports, and newsletter. Without Redis, jobs degrade to inline execution/local timers outside tests.
- **Storage:** local driver for simple development; S3 driver for MinIO/S3-compatible storage. Uploads are limited to 5 MB and JPG/PNG/WebP magic bytes are checked.
- **Frontend aliases:** `/in-store/*`, `/admin/discounts`, `/payments/zarinpal/*`, `/wholesale-requests`, `/account/*`, `/customers`, `/inventory/*`, and other frontend-expected paths are implemented alongside canonical routes.

## Testing and verification honesty

Local verification for this delivery used the build machine's Node/npm, Prisma validation/generation with a dummy database URL, TypeScript/Nest build, Vitest tests, and a boot/OpenAPI smoke check. The test suite includes:

- Domain unit tests for normalization, validators, totals/coupons, stock, ledger, cheques, reviews, sanitization, SMS templates, Jalali grouping, pagination, image sniffing, and secret encryption.
- Integration-style tests with an in-memory Prisma fake for OTP/admin login, refresh reuse, cart/checkout/payment callback idempotency, reservation expiry, reviews, POS ledger/cheque/purchase flows, and wholesale conversion.
- HTTP e2e-style Supertest tests against the Nest/Fastify app with Prisma faked.

The in-memory fake does not prove real PostgreSQL constraints, transaction rollback, row locking, Redis/BullMQ behavior, MinIO uploads, real SMS delivery, or real Zarinpal verification. Before production, run the Compose stack or CI services and exercise migrate + seed + checkout/payment sandbox + upload + queue jobs against real PostgreSQL/Redis/MinIO. The GitHub Actions workflow includes PostgreSQL and Redis services, migration deploy, build, tests, and lint.

## Known limitations / production checklist

- Replace every secret in `.env`; never deploy `.env.example` values.
- Configure a real SMS HTTP provider and test OTP/admin/order/cheque templates.
- Configure Zarinpal merchant ID, callback URL, and `PAYMENT_SECRET_KEY`; test sandbox and then production callback idempotency.
- Create the MinIO/S3 bucket and set a public media URL/CDN as appropriate.
- Set exact production CORS origins and `COOKIE_SECURE=true` behind HTTPS.
- Rotate/remove seeded admins and change the seed password.
- Product price sorting uses a bounded in-memory window over default-variant prices; revisit with a denormalized price column or SQL query if the catalog grows large.
- Newsletter sending currently uses SMS for mobile subscribers; no email provider is configured.
- Report-export queue jobs are logged and reports are generated on demand by API endpoints; generated report files are not stored as downloadable artifacts.
- Customer deletion anonymizes the user while retaining records needed for orders/accounting; confirm the final privacy/retention policy with the owner.
- Frontend pages still need wiring from static/localStorage stores to live services and envelope unwrapping.
- Husky/commitlint config files are included, but their packages are not installed as dependencies; add them if the team wants local git hooks enforced.

## Project layout

```text
src/
  common/              envelope, errors, auth guard, domain rules, normalization, pagination
  config/              Zod environment validation
  modules/
    admin/             dashboard, admin CRUD, reports, inventory
    auth/              customer OTP, admin password+OTP, refresh rotation
    catalog/           product listing/detail/quick guide
    commerce/          cart, checkout, payments, account, reviews, tickets
    content/           public home/blog/contact/newsletter/wholesale
    core/              stock/ledger core, adapters, jobs, storage, exports, aliases
    pos/               parties, invoices, purchases, cheques, payments, reports
  prisma/              Prisma service
prisma/
  schema.prisma
  migrations/
  seed.ts
test/
  domain.spec.ts
  integration.spec.ts
  e2e.spec.ts
  fake-prisma.ts
docs/
  ERD.md
  ENDPOINTS.md
  FRONTEND-INTEGRATION.md
  openapi.json
```
