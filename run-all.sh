#!/usr/bin/env bash
# Almas Akhavan — one-command runner.
#
# What it does, in order:
#   1. Installs backend/frontend dependencies ONLY if needed
#      (node_modules missing, or package-lock.json changed since install).
#      Otherwise it skips straight past installation.
#   2. Starts the Docker infrastructure (Postgres, Redis, MinIO) and
#      waits until every service is healthy.
#   3. Applies pending Prisma migrations (idempotent: nothing pending = no-op).
#   4. Starts the backend (:3001) and frontend (:3000), waits for both to
#      answer HTTP, then stays in the foreground.
#   Ctrl+C stops backend + frontend. Docker infra keeps running for a fast
#   restart unless you pass --down.
#
# Usage:
#   ./run-all.sh              DEFAULT: production mode + dashboard.
#                             Builds backend + frontend, starts both,
#                             opens the terminal dashboard (dashboard.py).
#                             Closing it (q) leaves the stack running here.
#   ./run-all.sh --dev        dev mode instead: nest --watch + next dev
#                             (hot reload), still with the dashboard.
#   ./run-all.sh --no-dashboard
#                             production mode, no dashboard (plain foreground)
#   ./run-all.sh --seed       also run the MINIMAL seed: admin, categories,
#                             shipping, settings — no demo content
#   ./run-all.sh --seed-demo  full demo seed (sample products/blog/…)
#   ./run-all.sh --setup      run the first-run wizard (setup.sh) first:
#                             asks site URL/admin/optional SMS+payment,
#                             generates all secrets + env files.
#                             Also runs automatically when env files are
#                             missing, and the minimal seed then runs too.
#   ./run-all.sh --yes        non-interactive setup (defaults + env vars
#                             SITE_URL/ADMIN_EMAIL/…; see ./setup.sh --help)
#   ./run-all.sh --down       stop Docker infra too when you Ctrl+C
#   ./run-all.sh --check      report status only; install/start nothing
#   ./run-all.sh --share      also start share-proxy.mjs on :8080 bound to
#                             the Tailscale IP — teammates on the tailnet
#                             open ONE private URL (no project checkout).
#                             Ctrl+C stops the proxy with the stack.
# Flags combine, e.g. ./run-all.sh --dev --no-dashboard
# (--prod and --dashboard are still accepted; they are now the defaults.)
#
# Run it as your normal user (ru-bic) — it needs Docker access.
# Logs: backend.log / frontend.log in this folder (tail -f to watch).
# OTP codes print in backend.log (console SMS dev mode).

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
MODE="prod"
SEED=0
SEED_MODE_V=""
SETUP=0
YES=0
FIRST_RUN=0
DOWN=0
CHECK=0
DASHBOARD=1
SHARE=0

for arg in "$@"; do
  case "$arg" in
    --prod)         MODE="prod" ;;
    --dev)          MODE="dev" ;;
    --seed)         SEED=1; SEED_MODE_V="minimal" ;;
    --seed-demo)    SEED=1; SEED_MODE_V="demo" ;;
    --setup)        SETUP=1 ;;
    --yes|-y)       YES=1 ;;
    --down)         DOWN=1 ;;
    --check)        CHECK=1 ;;
    --dashboard)    DASHBOARD=1 ;;
    --no-dashboard) DASHBOARD=0 ;;
    --share)        SHARE=1 ;;
    -h|--help)
      sed -n '2,48p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (try --help)" >&2
      exit 2
      ;;
  esac
done

log()  { printf '\n==> %s\n' "$*"; }
info() { printf '    %s\n' "$*"; }
die()  { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

# --- Node -------------------------------------------------------------------
# Rubik's shell has nvm set up; a bare shell may not. Fall back to the
# known nvm install so the script works from anywhere.
if ! command -v node >/dev/null 2>&1; then
  for d in "$HOME/.nvm/versions/node"/*/bin /home/ru-bic/.nvm/versions/node/*/bin; do
    if [ -x "$d/node" ]; then PATH="$d:$PATH"; break; fi
  done
fi
command -v node >/dev/null 2>&1 || die "node not found. Install Node 22+ first, e.g.:
    curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
    nvm install 22"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 22 ] || die "Node $(node --version) is too old — this project needs Node >= 22 (nvm install 22)."
command -v npm  >/dev/null 2>&1 || die "npm not found."
command -v curl >/dev/null 2>&1 || die "curl not found."

# --- Dependency check -------------------------------------------------------
# npm writes node_modules/.package-lock.json at install time. If the real
# package-lock.json is newer than that stamp, dependencies changed since the
# last install and we reinstall; otherwise the install is current and we skip.
deps_needed() {
  local dir="$1"
  [ -d "$dir/node_modules" ] || return 0
  [ -f "$dir/node_modules/.package-lock.json" ] || return 0
  [ "$dir/package-lock.json" -nt "$dir/node_modules/.package-lock.json" ] && return 0
  return 1
}

ensure_deps() {
  local name="$1" dir="$2"
  if deps_needed "$dir"; then
    log "$name dependencies missing or lockfile changed — running npm ci"
    (cd "$dir" && npm ci)
  else
    info "$name dependencies already installed and current — skipping npm ci"
  fi
}

# --- Docker -----------------------------------------------------------------
docker_ok() {
  command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1
}

service_health() {
  # Prints: healthy | starting | unhealthy | exited | missing | <state>
  local svc="$1" cid
  cid="$(cd "$BACKEND" && docker compose ps -aq "$svc" 2>/dev/null | head -n1)"
  [ -n "$cid" ] || { echo "missing"; return; }
  docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$cid" 2>/dev/null || echo "missing"
}

wait_infra() {
  local tries=0 svc health all_ok
  log "Waiting for infrastructure to become healthy"
  while [ "$tries" -lt 60 ]; do
    all_ok=1
    for svc in postgres redis minio; do
      health="$(service_health "$svc")"
      [ "$health" = "healthy" ] || all_ok=0
    done
    if [ "$all_ok" -eq 1 ]; then
      info "postgres, redis, minio: healthy"
      return 0
    fi
    tries=$((tries + 1))
    sleep 2
  done
  (cd "$BACKEND" && docker compose ps) || true
  die "Infrastructure did not become healthy in ~2 minutes. See 'docker compose ps' / 'docker compose logs' in backend/."
}

# --- HTTP wait --------------------------------------------------------------
wait_url() {
  # $1 = label, $2 = url, $3 = pid that must stay alive, $4 = log file
  local label="$1" url="$2" pid="$3" logfile="$4" tries=0
  while [ "$tries" -lt 90 ]; do
    if curl -fsS -m 3 -o /dev/null "$url" 2>/dev/null; then
      info "$label is up: $url"
      return 0
    fi
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "--- last lines of $logfile ---" >&2
      tail -n 40 "$logfile" >&2 || true
      die "$label exited before becoming ready (see $logfile)."
    fi
    tries=$((tries + 1))
    sleep 2
  done
  die "$label did not answer at $url in ~3 minutes (see $logfile)."
}

port_busy() {
  curl -sS -m 2 -o /dev/null "http://127.0.0.1:$1/" 2>/dev/null
}

# --- --check mode -----------------------------------------------------------
if [ "$CHECK" -eq 1 ]; then
  log "Check only — nothing will be installed or started"
  info "node: $(node --version)  npm: $(npm --version)"
  if deps_needed "$BACKEND";  then info "backend deps:  NEED install"; else info "backend deps:  installed, current"; fi
  if deps_needed "$FRONTEND"; then info "frontend deps: NEED install"; else info "frontend deps: installed, current"; fi
  [ -f "$BACKEND/.env" ]        && info "backend/.env: present"        || info "backend/.env: MISSING (./setup.sh generates it)"
  [ -f "$FRONTEND/.env.local" ] && info "frontend/.env.local: present" || info "frontend/.env.local: MISSING (./setup.sh generates it)"
  if docker_ok; then
    info "docker: accessible"
    for svc in postgres redis minio minio-init; do
      info "  $svc: $(service_health "$svc")"
    done
  else
    info "docker: NOT accessible as $(whoami) (run as ru-bic, or join the docker group)"
  fi
  port_busy 3001 && info "port 3001: something is answering (backend already running?)" || info "port 3001: free"
  port_busy 3000 && info "port 3000: something is answering (frontend already running?)" || info "port 3000: free"
  port_busy 8080 && info "port 8080: something is answering (share proxy already running?)" || info "port 8080: free (share proxy)"
  exit 0
fi

# --- First-run setup --------------------------------------------------------
# Missing env files (fresh clone / new VPS) or --setup: run the wizard,
# which asks only human decisions and generates every secret. A wizard
# run also means a fresh database, so the minimal seed runs below.
if [ "$SETUP" -eq 1 ] || [ ! -f "$BACKEND/.env" ] || [ ! -f "$FRONTEND/.env.local" ]; then
  FIRST_RUN=1
  SETUP_ARGS=()
  [ "$YES" -eq 1 ] && SETUP_ARGS+=(--yes)
  [ "$SETUP" -eq 1 ] && [ -f "$BACKEND/.env" ] && SETUP_ARGS+=(--force)
  "$ROOT/setup.sh" "${SETUP_ARGS[@]}"
  if [ "$SEED" -eq 0 ]; then SEED=1; SEED_MODE_V="minimal"; fi
fi

# --- Preconditions ----------------------------------------------------------
[ -f "$BACKEND/.env" ]        || die "backend/.env missing — run ./setup.sh."
[ -f "$FRONTEND/.env.local" ] || die "frontend/.env.local missing — run ./setup.sh."
command -v docker >/dev/null 2>&1 || die "docker not found. Install Docker Engine + Compose plugin:
    https://docs.docker.com/engine/install/  (Debian/Ubuntu: sudo apt install docker.io docker-compose-v2)
  then: sudo usermod -aG docker \$(whoami)  and log in again."
docker compose version >/dev/null 2>&1 || die "Docker Compose v2 plugin not found. Install: sudo apt install docker-compose-v2"
docker_ok || die "Docker is not accessible as $(whoami). Add yourself to the docker group (sudo usermod -aG docker \$(whoami), re-login), or run as a user who has it."

if port_busy 3001 || port_busy 3000; then
  die "Port 3000 or 3001 already answers HTTP — the stack may already be running. Stop it first (Ctrl+C in its terminal, or kill \$(cat backend.pid frontend.pid))."
fi
if [ "$SHARE" -eq 1 ] && port_busy 8080; then
  die "Port 8080 already answers HTTP — a share proxy may already be running. Stop it first (kill \$(cat share-proxy.pid))."
fi

# --- 1. Dependencies (skipped when current) ---------------------------------
log "Checking dependencies"
ensure_deps "Backend"  "$BACKEND"
ensure_deps "Frontend" "$FRONTEND"

# Prisma client: regenerate only if missing or the schema changed since.
if [ ! -d "$BACKEND/node_modules/.prisma/client" ] \
   || [ "$BACKEND/prisma/schema.prisma" -nt "$BACKEND/node_modules/.prisma/client" ]; then
  log "Generating Prisma client"
  (cd "$BACKEND" && npx prisma generate)
else
  info "Prisma client already generated — skipping"
fi

# --- 2. Infrastructure ------------------------------------------------------
log "Starting Docker infrastructure (postgres, redis, minio)"
(cd "$BACKEND" && docker compose up -d postgres redis minio minio-init)
wait_infra

# --- 3. Database ------------------------------------------------------------
log "Applying pending Prisma migrations"
(cd "$BACKEND" && npm run prisma:deploy)

# Recovery: env files may exist while the seed never ran (first run died
# before seeding, e.g. DB auth). No admin row = raw install -> minimal seed.
if [ "$SEED" -eq 0 ]; then
  # Prisma table is "User" (no @@map), column "deletedAt" — quoted.
  # Fail-safe: a failed check must never kill the script silently
  # (set -e + pipefail in command substitution); warn and seed,
  # minimal seed is idempotent/repairing.
  ADMIN_COUNT="$(cd "$BACKEND" && docker compose exec -T postgres psql -U almas -d almas -tAc "select count(*) from \"User\" where type='ADMIN' and \"deletedAt\" is null" 2>/dev/null | tr -d '[:space:]' || true)"
  case "$ADMIN_COUNT" in
    ''|*[!0-9]*)
      info "WARNING: could not check for admin account (got '$ADMIN_COUNT') — running minimal seed to be safe."
      SEED=1; SEED_MODE_V="minimal" ;;
    0)
      info "No admin account in database yet — running minimal seed."
      SEED=1; SEED_MODE_V="minimal" ;;
  esac
fi

if [ "$SEED" -eq 1 ]; then
  log "Seeding database ($SEED_MODE_V)"
  (cd "$BACKEND" && SEED_MODE="$SEED_MODE_V" npm run db:seed)
fi

# --- 4. Build (prod only) ---------------------------------------------------
# Build output (.next / dist) created by the OTHER user (ru-bic vs muse)
# makes Turbopack die with "Operation not permitted" even though ACLs
# grant write access — it insists on owning its diagnostics files. The
# output is generated, so when the owner is not whoever runs this
# script, delete it and let the build recreate it fresh.
clear_foreign_build_output() {
  local dir="$1"
  if [ -d "$dir" ] && [ "$(stat -c %U "$dir")" != "$(id -un)" ]; then
    info "Removing $dir (owned by $(stat -c %U "$dir"), not $(id -un)) — generated output, rebuilt below"
    rm -rf "$dir"
  fi
}
clear_foreign_build_output "$FRONTEND/.next"
if [ "$MODE" = "prod" ]; then
  clear_foreign_build_output "$BACKEND/dist"
  log "Building backend"
  (cd "$BACKEND" && npm run build)
  log "Building frontend (NEXT_PUBLIC_* values are baked in now)"
  (cd "$FRONTEND" && npm run build)
fi

# --- 5. Start backend + frontend --------------------------------------------
BACKEND_PID=""
FRONTEND_PID=""
SHARE_PID=""
CLEANED=0

cleanup() {
  [ "$CLEANED" -eq 1 ] && return
  CLEANED=1
  # The dashboard may have restarted a server; pid files are the truth.
  [ -f "$ROOT/backend.pid" ]  && BACKEND_PID="$(cat "$ROOT/backend.pid")"
  [ -f "$ROOT/frontend.pid" ] && FRONTEND_PID="$(cat "$ROOT/frontend.pid")"
  [ -f "$ROOT/share-proxy.pid" ] && SHARE_PID="$(cat "$ROOT/share-proxy.pid")"
  log "Stopping backend and frontend"
  # Each server was started with setsid, so its PID is also its process
  # group id: killing the group takes npm and its children with it.
  [ -n "$SHARE_PID" ]    && kill -TERM -- "-$SHARE_PID"    2>/dev/null || true
  [ -n "$FRONTEND_PID" ] && kill -TERM -- "-$FRONTEND_PID" 2>/dev/null || true
  [ -n "$BACKEND_PID" ]  && kill -TERM -- "-$BACKEND_PID"  2>/dev/null || true
  sleep 2
  [ -n "$SHARE_PID" ]    && kill -KILL -- "-$SHARE_PID"    2>/dev/null || true
  [ -n "$FRONTEND_PID" ] && kill -KILL -- "-$FRONTEND_PID" 2>/dev/null || true
  [ -n "$BACKEND_PID" ]  && kill -KILL -- "-$BACKEND_PID"  2>/dev/null || true
  if [ "$DOWN" -eq 1 ]; then
    log "Stopping Docker infrastructure (--down; data volumes are kept)"
    (cd "$BACKEND" && docker compose down) || true
  else
    info "Docker infrastructure left running for a fast restart."
    info "Stop it with:  cd backend && docker compose down"
  fi
}
trap cleanup INT TERM EXIT

STARTED_PID=""
start_server() {
  # $1 = dir, $2 = npm script, $3 = log file; sets STARTED_PID.
  # Deliberately NOT called via $(...) command substitution: a backgrounded
  # server inheriting the capture pipe keeps it open, so the substitution
  # never returns and the script hangs after starting the backend
  # (observed 2026-12-23). The subshell execs setsid, so $! is the
  # server's PID and its new process-group id.
  local dir="$1" script="$2" logfile="$3"
  printf '\n===== run-all.sh %s mode, %s =====\n' "$MODE" "$(date '+%Y-%m-%d %H:%M:%S')" >> "$logfile"
  (cd "$dir" || exit 1; exec setsid npm run "$script" >> "$logfile" 2>&1 < /dev/null) &
  STARTED_PID=$!
}

if [ "$MODE" = "prod" ]; then
  BACKEND_SCRIPT="start"
  FRONTEND_SCRIPT="start"
else
  BACKEND_SCRIPT="start:dev"
  FRONTEND_SCRIPT="dev"
fi

log "Starting backend  (npm run $BACKEND_SCRIPT)  -> backend.log"
start_server "$BACKEND" "$BACKEND_SCRIPT" "$ROOT/backend.log"
BACKEND_PID="$STARTED_PID"
echo "$BACKEND_PID" > "$ROOT/backend.pid"
wait_url "Backend" "http://127.0.0.1:3001/health" "$BACKEND_PID" "$ROOT/backend.log"

log "Starting frontend (npm run $FRONTEND_SCRIPT) -> frontend.log"
start_server "$FRONTEND" "$FRONTEND_SCRIPT" "$ROOT/frontend.log"
FRONTEND_PID="$STARTED_PID"
echo "$FRONTEND_PID" > "$ROOT/frontend.pid"
wait_url "Frontend" "http://127.0.0.1:3000/" "$FRONTEND_PID" "$ROOT/frontend.log"

if [ "$SHARE" -eq 1 ]; then
  log "Starting Tailscale share proxy (node share-proxy.mjs) -> share-proxy.log"
  SHARE_HOSTNAME="$(tailscale status --json 2>/dev/null | python3 -c 'import json,sys; print((json.load(sys.stdin).get("Self") or {}).get("DNSName","").rstrip("."))' 2>/dev/null || true)"
  printf '\n===== run-all.sh share proxy, %s =====\n' "$(date '+%Y-%m-%d %H:%M:%S')" >> "$ROOT/share-proxy.log"
  (cd "$ROOT" || exit 1; exec setsid env SHARE_HOSTNAME="$SHARE_HOSTNAME" node share-proxy.mjs >> "$ROOT/share-proxy.log" 2>&1 < /dev/null) &
  SHARE_PID=$!
  echo "$SHARE_PID" > "$ROOT/share-proxy.pid"
  # Proxy binds the Tailscale IP, so probe that address, not 127.0.0.1.
  SHARE_IP="$(tailscale ip -4 2>/dev/null | head -n1 || true)"
  [ -n "$SHARE_IP" ] || SHARE_IP="127.0.0.1"
  wait_url "Share proxy" "http://$SHARE_IP:8080/__share/health" "$SHARE_PID" "$ROOT/share-proxy.log"
fi

log "All up ($MODE mode)"
info "Storefront:  http://localhost:3000"
info "Admin:       http://localhost:3000/admin"
info "In-store:    http://localhost:3000/in-store"
info "API health:  http://localhost:3001/health"
info "API docs:    http://localhost:3001/docs"
info "Logs:        tail -f backend.log frontend.log   (OTP codes appear in backend.log)"
info "Dashboard:   ./dashboard.py   (any time, in another terminal)"
if [ "$SHARE" -eq 1 ]; then
  info "Team share (Tailscale only):  http://$SHARE_IP:8080"
  [ -n "${SHARE_HOSTNAME:-}" ] && info "Team share (MagicDNS):        http://$SHARE_HOSTNAME:8080"
  info "Teammates: install Tailscale, accept the tailnet invite, open the URL."
  info "Invite them at https://login.tailscale.com/admin/users (or share this machine)."
fi
info "Press Ctrl+C to stop backend + frontend."

# Record how the stack was started so dashboard.py can restart servers
# with the same scripts.
{
  echo "mode=$MODE"
  echo "backend_script=$BACKEND_SCRIPT"
  echo "frontend_script=$FRONTEND_SCRIPT"
  echo "share=$SHARE"
  echo "started_at=$(date '+%Y-%m-%d %H:%M:%S')"
} > "$ROOT/.run-all-state"

if [ "$DASHBOARD" -eq 1 ]; then
  if [ ! -t 1 ]; then
    info "Not a terminal — skipping dashboard (use ./dashboard.py in a terminal)"
  elif [ -f "$ROOT/dashboard.py" ]; then
    # While the dashboard owns the terminal, Ctrl+C should close only the
    # dashboard, not kill the stack: ignore INT here, dashboard handles it.
    trap '' INT
    python3 "$ROOT/dashboard.py" || true
    trap cleanup INT TERM EXIT
    log "Dashboard closed — stack is still running"
    info "Reopen it any time with ./dashboard.py"
    info "Press Ctrl+C here to stop backend + frontend."
  else
    info "dashboard.py not found next to run-all.sh — skipping dashboard"
  fi
fi

# Stay in the foreground; if either server dies, stop the other and report.
# Poll the pid files (not `wait`) so dashboard restarts are followed too.
while true; do
  [ -f "$ROOT/backend.pid" ]  && BACKEND_PID="$(cat "$ROOT/backend.pid")"
  [ -f "$ROOT/frontend.pid" ] && FRONTEND_PID="$(cat "$ROOT/frontend.pid")"
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    log "Backend exited — shutting the frontend down"
    info "Check backend.log for the reason."
    break
  fi
  if ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
    log "Frontend exited — shutting the backend down"
    info "Check frontend.log for the reason."
    break
  fi
  sleep 2
done
