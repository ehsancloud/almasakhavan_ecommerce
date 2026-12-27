# Almas Akhavan — full project

## Production install (fresh clone / VPS)

Prerequisites: Node 22+, Docker Engine with the Compose v2 plugin, git.
Then one command installs and brings up a raw, ready-to-use site:

```bash
git clone https://github.com/ehsancloud/almasakhavan_ecommerce.git
cd almasakhavan_ecommerce
./run-all.sh
```

First run detects the missing env files and opens the setup wizard
(`setup.sh`). It asks only what a human must decide:

- site domain/URL (blank = local only)
- admin email, admin password (blank = auto-generated, shown once),
  admin mobile for OTP SMS (optional)
- Faraz SMS API key/line/pattern (optional — skip = console OTP in
  `backend.log`, add later in admin → settings → SMS)
- Zarinpal merchant ID (optional — skip = sandbox)

Everything else is generated: PostgreSQL/Redis/MinIO passwords, JWT,
OTP pepper and payment-encryption secrets go into `backend/.env`
(chmod 600, never committed). The script then runs `npm ci` for both
apps, starts Postgres/Redis/MinIO in Docker, applies migrations, runs
the **minimal seed** (admin account, the 4 categories, shipping
methods, site/payment/SMS settings and templates, home-section
skeleton — no demo products or fake content), builds production
bundles, starts backend :3001 + frontend :3000 and health-checks both.
Log in at `/admin` and fill in real products/content.

Non-interactive (automation): `./run-all.sh --yes` with env vars, e.g.
`SITE_URL=almasakhavan.ir ADMIN_EMAIL=you@example.ir ADMIN_PASSWORD=… ./run-all.sh --yes --no-dashboard`
(see `./setup.sh --help`). `./run-all.sh --seed` re-runs the minimal
seed; `--seed-demo` loads the full sample catalogue for local dev.

### Domain + HTTPS

Point the domain's A record at the VPS, run the wizard with that
domain, and put a reverse proxy in front (only 80/443 public;
3000/3001 and Docker infra stay on loopback):

```nginx
server {
    listen 443 ssl;
    server_name almasakhavan.ir;
    # ssl_certificate … (certbot)
    location /api/   { proxy_pass http://127.0.0.1:3001; }
    location /media/ { proxy_pass http://127.0.0.1:9000/almas-akhavan/; }
    location /       { proxy_pass http://127.0.0.1:3000; }
}
```

(Caddy equivalent: `almasakhavan.ir { handle /api/* { reverse_proxy 127.0.0.1:3001 } … }` with automatic HTTPS.)
The wizard already sets `NEXT_PUBLIC_SITE_URL`, CORS, `FRONTEND_URL`,
payment callback and secure cookies from the domain answer.

### Backups

Back up `backend/.env` (all secrets) plus the Docker volumes:
`docker compose exec postgres pg_dump -U almas almas > backup.sql`
in `backend/`, and the `minio_data` volume for uploaded images.

Organized on RubikPC at `/home/ru-bic/muse/almas-akhavan/` so backend and frontend never mix:

```
almas-akhavan/
├── backend/    NestJS + Fastify + Prisma API (own package.json, .env, node_modules)
├── frontend/   Next.js storefront (own package.json, .env.local, node_modules)
├── setup.log   timestamped setup/test log (watch live: tail -f setup.log)
└── README.md   this file
```

## Ports
- Backend API: http://localhost:3001  (health: /health, docs: /docs, API base: /api/v1)
- Frontend:    http://localhost:3000

## Node
Uses Rubik's existing nvm Node v24.19.0. In a fresh shell as the `muse` user:
`export PATH=/home/ru-bic/.nvm/versions/node/v24.19.0/bin:$PATH`
(Rubik's own shell already has nvm set up.)

## Run backend
```bash
cd /home/ru-bic/muse/almas-akhavan/backend
npm ci
npx prisma validate && npx prisma generate
npm run build && npm run lint && npm test
npm start            # node dist/main.js on port 3001
```
Full database stack (PostgreSQL/Redis/MinIO) via `docker compose up -d` in backend/
— requires Docker access. See backend/docs/SETUP.md for local + production setup.
Backend `.env` already exists with generated dev-only secrets (chmod 600). Do not commit it.

## Run frontend
```bash
cd /home/ru-bic/muse/almas-akhavan/frontend
npm ci
npm run build
npm start            # Next.js production server on port 3000
# or: npm run dev    # development server
```
Frontend is wired to the live backend API in live mode (mock fallback intact);
see frontend/WIRING-NOTES.md.

## Test results
Updated at the end of setup — see setup.log for the full timestamped record.

### Results on RubikPC (2026-12-20)
- Node: v24.19.0 / npm 12.2.3 (Rubik's existing nvm install, reused)
- Backend: npm ci OK; prisma validate OK; prisma generate OK; build OK; lint OK;
  tests 3 files / 42 passed; smoke-boot /health 200 (status ok), /docs 200, stopped cleanly.
- Frontend: NOT YET TESTED. `git clone` from the PC timed out after 120s (partial .git only,
  no checkout). Fallback: clone elsewhere and transfer a tarball, then npm ci / lint / build /
  smoke-boot on port 3000.
- Docker: `docker ps` as muse = permission denied (muse not in docker group), so the full
  PostgreSQL/Redis/MinIO integration test is pending: `sudo usermod -aG docker muse`.

### Frontend update (2026-12-20, supersedes the NOT YET TESTED note above)
- Transferred as a 47M tarball from Muse machine after Rubik approved; commit 1236bcc,
  .git history preserved, partial clone removed. .env.local created (mock mode,
  NEXT_PUBLIC_API_BASE_URL=http://localhost:3001). Frontend code unchanged, not wired to API.
- npm ci exit 0 (351 packages added, 0 vulnerabilities; eslint peer-dependency warnings only,
  no install-script blocking observed).
- lint exit 0. build exit 0.
- Smoke-boot: home page HTTP 200 (fa RTL), server stopped, port 3000 free.
- Docker PostgreSQL/Redis/MinIO integration still pending docker-group access.

## Running now (full-auth setup)
- Frontend: http://localhost:3000 (LIVE mode, wired to backend API; branch muse/live-api)
- Backend API docs: http://localhost:3001/docs — health http://localhost:3001/health
- Admin login: admin@almasakhavan.ir, password in backend/.env as SEED_ADMIN_PASSWORD; OTP codes print in backend.log (console SMS dev mode)
- Infra (Docker, loopback only): Postgres 127.0.0.1:5432, Redis 6379, MinIO 9000/9001 using pgsty/minio + pgsty/mc fork images (official MinIO images were removed)
- Stop servers: kill $(cat backend.pid frontend.pid) from this folder; stop infra: cd backend && docker compose down

## Live API wiring (2026-12-20)
- Frontend branch muse/live-api (local commit, not pushed) wires storefront,
  customer OTP auth, cart/checkout, admin login/dashboard/products/orders and
  POS dashboard KPIs to the backend when NEXT_PUBLIC_API_MODE=live.
- .env.local is set to live; changing mode needs npm run build + restart
  (NEXT_PUBLIC_* are build-time). Mock mode remains the fallback.
- Full wired-vs-mock inventory: frontend/WIRING-NOTES.md.
- Verified: lint 0, build 0, home/products/login/admin-login/in-store 200,
  customer + admin OTP flows with CORS for http://localhost:3000, checkout
  preview + test order #10001 created reaching the payment step.

## Deep-test fix pass (fix2, 2026-12-20)
- Backend fixes live on :3001 (tests 53/53); frontend `muse/live-api` commit
  `f4f9edd` running on :3000 (not pushed). Auth middleware redirects unauth
  /admin /in-store /account to login (307); unknown blog slug is a real 404.
- Full per-item status: DEEP-TEST.md "Fix status — final".
- Backend zip rebuilt with SmsLog migration + fix2 tests. Note: base
  docker-compose.yml still uses dead official minio/minio + minio/mc images
  (local override uses pgsty forks) — unchanged, separate decision.
