# Setup guide — local test & production server

Almas Akhavan backend: NestJS + Fastify + TypeScript, PostgreSQL/Prisma,
Redis/BullMQ, MinIO/S3 storage. API port `3001`, frontend expected on `3000`.

> The short version is in `README.md` (Quick start). This guide is the full
> step-by-step for (A) testing on your own PC and (B) deploying to a server.

---

## Part A — Local PC (test / development)

### A1. Install prerequisites

| Tool | Version | Notes |
|---|---|---|
| Docker Desktop (Windows/macOS) or Docker Engine (Linux) | current | Must be **running** before any `docker compose` command |
| Node.js | 22 LTS or newer | Check: `node -v` |
| npm | comes with Node | Check: `npm -v` |
| Git | any recent | Optional, only if you clone instead of unzipping |

Windows tip: run commands in PowerShell or Windows Terminal. Where this guide
says `cp`, PowerShell equivalent is `Copy-Item`.

### A2. Get the code and create `.env`

```bash
unzip almas-akhavan-backend.zip
cd almas-akhavan-backend
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
```

Open `.env` and replace every `change-me` value. Generate secrets with
`openssl rand -hex 32` (or any password generator — 32+ random characters):

- `JWT_ACCESS_SECRET` — random secret
- `OTP_PEPPER` — random secret
- `PAYMENT_SECRET_KEY` — 64 hex characters (`openssl rand -hex 32`)
- `SEED_ADMIN_PASSWORD` — password for the seeded dev admins

Leave the rest as-is for local testing. In particular:

- `SMS_PROVIDER=console` — OTP codes are **printed in the API logs**, no real SMS
- `ZARINPAL_SANDBOX=true` — payments use the sandbox, no real money
- `COOKIE_SECURE=false` — required on `http://localhost`

### A3. Start database, Redis and storage

```bash
docker compose up -d postgres redis minio minio-init
docker compose ps
```

Wait until `postgres`, `redis` and `minio` show `healthy`. The one-shot
`minio-init` service creates the `almas-akhavan` upload bucket automatically.

### A4. Install dependencies, migrate, seed

```bash
npm ci
npx prisma generate
npm run prisma:deploy
npm run db:seed
```

The seed creates categories, 5 rice products with 1/5/10 kg variants, shipping
methods, blog/CMS content, SMS templates, sample parties, and one admin per
role (password = your `SEED_ADMIN_PASSWORD`):

| Role | Email | Mobile |
|---|---|---|
| SUPER_ADMIN | admin@almasakhavan.ir | 09120000001 |
| AUTHOR | author@almasakhavan.ir | 09120000002 |
| SUPPORT | support@almasakhavan.ir | 09120000003 |
| POS_MANAGER | pos@almasakhavan.ir | 09120000004 |

### A5. Run the API — pick one

**Option 1: API in Docker (closest to production)**

```bash
docker compose up -d --build api
docker compose logs -f api
```

**Option 2: API on your PC with hot reload (best while developing)**

```bash
npm run start:dev
```

### A6. Verify it works

Open in your browser:

- Health: <http://localhost:3001/health> → `status: "ok"`
- Readiness: <http://localhost:3001/ready> → database and queues `true`
- Swagger UI: <http://localhost:3001/docs>
- Products: <http://localhost:3001/api/v1/products>
- MinIO console: <http://localhost:9001> (local dev login is in `docker-compose.yml`)

Test an OTP login: request a code for a mobile number from Swagger
(`POST /api/v1/auth/otp/request`), then read the 6-digit code from the API
logs (`docker compose logs -f api`, or the terminal running `start:dev`) and
verify it (`POST /api/v1/auth/otp/verify`). Admin login is password **plus**
an SMS code — same place, the code is in the logs in dev mode.

### A7. Connect the frontend locally

In the frontend repo (`ehsancloud/almasakhavan_ecommerce`) set:

```dotenv
NEXT_PUBLIC_API_MODE=live
NEXT_PUBLIC_SMS_MODE=live
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
NEXT_PUBLIC_MEDIA_BASE_URL=http://localhost:3001
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_ADMIN_URL=http://localhost:3000/admin
NEXT_PUBLIC_APP_ENV=development
```

Then run the frontend on port 3000 as usual. Note: the frontend still needs
the wiring described in `docs/FRONTEND-INTEGRATION.md` (unwrap the
`{ success, data, message, meta }` envelope, replace mock/localStorage data
with live calls) — live env vars alone do not switch the UI over.

### A8. Run the tests

```bash
npm test
npm run build
npm run lint
```

### A9. Stop / reset local data

```bash
docker compose down          # stop, keep data
docker compose down -v       # stop and DELETE local database/Redis/MinIO data
```

After `down -v`, repeat steps A3–A4 to recreate everything.

### A10. Common local problems

| Symptom | Fix |
|---|---|
| `docker: command not found` / cannot connect to Docker daemon | Start Docker Desktop and wait until it says running |
| Port 3001 / 5432 / 6379 / 9000 already in use | Stop the other app using it, or change the host port in `docker-compose.yml` / `PORT` in `.env` |
| Prisma: can't reach database server | Postgres container not healthy yet — `docker compose ps`, wait, retry `npm run prisma:deploy` |
| `/ready` shows `database: false` | Same as above; also check `DATABASE_URL` in `.env` points to `localhost:5432` for local API, the Compose API overrides it to the `postgres` service |
| OTP code never arrives | In dev there is no SMS — the code is printed in the API logs |
| Frontend gets CORS errors | Add the exact frontend origin (scheme + host + port) to `CORS_ORIGINS` in `.env` and restart the API; `*` is not allowed because credentials are enabled |
| Uploads fail | Check `minio` is healthy and `minio-init` completed: `docker compose ps -a` |

---

## Part B — Production server

Target: a single Linux VPS (Ubuntu 22.04/24.04, 2 vCPU / 4 GB RAM is a
sensible minimum) running Docker Compose, with a reverse proxy providing
HTTPS. The same setup works on an Iranian or foreign VPS.

### B1. Before you start — accounts and domain

- A domain/subdomain for the API, e.g. `api.almasakhavan.ir`, with a DNS
  `A` record pointing to the server IP
- The storefront domain, e.g. `https://almasakhavan.ir`
- Zarinpal merchant ID (real, not sandbox)
- An SMS provider account with HTTP API (OTP + templates)
- S3-compatible storage: MinIO on the same server (included) or external S3

### B2. Prepare the server

```bash
# as root or a sudo user on Ubuntu
apt update && apt upgrade -y
# Install Docker Engine + Compose plugin (official Docker apt repo), then:
docker --version && docker compose version

# Firewall: SSH + HTTP + HTTPS only.
# Do NOT expose 5432 (Postgres), 6379 (Redis), 9000/9001 (MinIO) or 3001 (API) publicly.
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```

Create a non-root deploy user, add it to the `docker` group, and use SSH keys
(disable password SSH login when you can).

### B3. Put the code on the server

```bash
git clone <your-backend-repo-url> almas-akhavan-backend
# or: scp almas-akhavan-backend.zip to the server and unzip it
cd almas-akhavan-backend
cp .env.example .env
chmod 600 .env
```

### B4. Production `.env` — change all of these

```dotenv
NODE_ENV=production
PORT=3001
HOST=0.0.0.0

# Use strong, unique passwords. Hostnames are the Compose service names
# when the API runs in Compose (see docker-compose.prod.yml).
DATABASE_URL=postgresql://almas:<STRONG_DB_PASSWORD>@postgres:5432/almas?schema=public
POSTGRES_PASSWORD=<same STRONG_DB_PASSWORD as in DATABASE_URL>
REDIS_URL=redis://redis:6379

JWT_ACCESS_SECRET=<openssl rand -hex 32>
OTP_PEPPER=<openssl rand -hex 32>
PAYMENT_SECRET_KEY=<openssl rand -hex 32>

# Exact production origins only, comma-separated, no wildcards.
CORS_ORIGINS=https://almasakhavan.ir,https://www.almasakhavan.ir
COOKIE_SECURE=true

# Real SMS — console mode must never run in production (it logs OTP codes).
SMS_PROVIDER=http
SMS_HTTP_URL=<provider endpoint>
SMS_HTTP_API_KEY=<provider key>
SMS_HTTP_SENDER=<sender number/line>

# Real Zarinpal.
ZARINPAL_MERCHANT_ID=<your merchant id>
ZARINPAL_SANDBOX=false
PAYMENT_CALLBACK_URL=https://api.almasakhavan.ir/api/v1/payments/callback

# Storage.
STORAGE_DRIVER=s3
S3_ENDPOINT=http://minio:9000
S3_BUCKET=almas-akhavan
S3_ACCESS_KEY=<strong key, not minioadmin>
S3_SECRET_KEY=<strong secret, not minioadmin>
S3_PUBLIC_URL=https://api.almasakhavan.ir/media/almas-akhavan

SEED_ADMIN_PASSWORD=<strong one-time password, rotate after first login>
```

Rules that matter:

- Never commit `.env` to Git. Never reuse local/dev secrets in production.
- `SMS_PROVIDER=console`, `ZARINPAL_SANDBOX=true`, default MinIO credentials,
  and the default seed password are development-only.
- If you change the Postgres/MinIO credentials here, change them in
  `docker-compose.prod.yml` too — they must match.

### B5. Use the production Compose override

`docker-compose.yml` is tuned for local development (published DB/Redis/MinIO
ports, dev credentials, localhost URLs). In production always add the
override file shipped with the project:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

`docker-compose.prod.yml`:

- binds the API to `127.0.0.1:3001` only (reverse proxy is the public entry)
- removes public ports for Postgres, Redis and MinIO
- takes DB/MinIO credentials from `.env`
- sets production callback/public URLs from `.env`

Review it before first use and adjust bucket name/URLs if you changed them.

### B6. Database migrate + first seed

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d postgres redis minio minio-init
docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm api npx prisma migrate deploy
docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm api npm run db:seed
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build api
```

Important:

- In production use `prisma migrate deploy` only — never `prisma migrate dev`.
- The seed creates demo products/parties/orders as well as admins. For a real
  launch, either seed once and then delete demo data in the admin panel, or
  trim `prisma/seed.ts` to roles/categories/settings + your real admin before
  seeding production.
- Log in as SUPER_ADMIN immediately, change the password, verify SMS OTP
  arrives on a real phone, and remove/rotate the other seeded admins.

### B7. HTTPS reverse proxy (Caddy example)

Caddy gets automatic Let's Encrypt certificates. Install Caddy on the server,
then `/etc/caddy/Caddyfile`:

```caddyfile
api.almasakhavan.ir {
    reverse_proxy 127.0.0.1:3001
}
```

```bash
systemctl reload caddy
curl https://api.almasakhavan.ir/health
curl https://api.almasakhavan.ir/ready
```

If product/banner images are served from MinIO through the API domain
(`S3_PUBLIC_URL=https://api.almasakhavan.ir/media/almas-akhavan`), add a
matching proxy rule for `/media/*` to MinIO (`127.0.0.1:9000`) and publish
MinIO on localhost only in the prod override. Alternatively use external
S3/CDN and set `S3_PUBLIC_URL` to that.

Nginx + Certbot works just as well if you prefer it — proxy
`api.almasakhavan.ir` to `127.0.0.1:3001`, set `client_max_body_size` to at
least `10m` for image uploads, and forward `X-Forwarded-*` headers.

### B8. Point the frontend at production

```dotenv
NEXT_PUBLIC_API_MODE=live
NEXT_PUBLIC_SMS_MODE=live
NEXT_PUBLIC_API_BASE_URL=https://api.almasakhavan.ir
NEXT_PUBLIC_MEDIA_BASE_URL=https://api.almasakhavan.ir
NEXT_PUBLIC_SITE_URL=https://almasakhavan.ir
NEXT_PUBLIC_ADMIN_URL=https://almasakhavan.ir/admin
NEXT_PUBLIC_APP_ENV=production
```

Rebuild/redeploy the frontend after changing these (they are build-time vars
in Next.js). Confirm the frontend origin is present in backend
`CORS_ORIGINS`, otherwise browsers will block API calls.

### B9. Smoke-test production

1. `GET https://api.almasakhavan.ir/health` and `/ready` are OK
2. `GET /api/v1/products` returns seeded products
3. Customer OTP login with a real mobile — SMS arrives, code verifies
4. Admin login — password + SMS code both required
5. Add to cart → checkout → Zarinpal payment (small real amount) → callback
   returns and the order becomes PAID
6. Upload a product image in admin — it loads back over HTTPS
7. Place a POS/in-person invoice and check the party balance/ledger

### B10. Backups (do this before real orders)

Database — daily dump, keep copies off-server:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U almas almas | gzip > backup-$(date +%F).sql.gz
```

Restore (test this on a staging copy, not first in an emergency):

```bash
gunzip -c backup-YYYY-MM-DD.sql.gz | \
  docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T postgres \
  psql -U almas almas
```

Also back up the MinIO volume (uploaded images) and your `.env` (store it in a
password manager, not in Git). Schedule the dump with cron and copy it to
another machine/object storage.

### B11. Updating the backend later

```bash
cd almas-akhavan-backend
git pull   # or unzip the new version over it, keeping your .env
docker compose -f docker-compose.yml -f docker-compose.prod.yml build api
docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm api npx prisma migrate deploy
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d api
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f api
curl https://api.almasakhavan.ir/ready
```

Take a database backup before every update that includes a migration.

### B12. Production checklist

- [ ] `.env` secrets are unique, strong, `chmod 600`, not in Git
- [ ] `NODE_ENV=production`, `COOKIE_SECURE=true`
- [ ] `CORS_ORIGINS` = exact production frontend/admin origins only
- [ ] `SMS_PROVIDER=http` with real provider; OTP tested on a real phone
- [ ] `ZARINPAL_SANDBOX=false`, real merchant ID, HTTPS callback tested
- [ ] Postgres/Redis/MinIO/API ports not reachable from the internet
- [ ] MinIO/S3 credentials changed from defaults; bucket policy reviewed
- [ ] Seeded admin password changed; unused seeded admins removed
- [ ] Demo seed data removed or replaced with real catalog data
- [ ] HTTPS works, HTTP redirects to HTTPS
- [ ] Daily DB backup running and a restore has been tested
- [ ] `/health` monitored (any uptime checker) and logs reviewed:
      `docker compose ... logs -f api`
