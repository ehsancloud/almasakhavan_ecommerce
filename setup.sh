#!/usr/bin/env bash
# Almas Akhavan — first-run setup wizard.
#
# Asks only the things a human must decide (site URL, admin login,
# optional SMS/payment keys) and generates everything else: database,
# Redis and MinIO passwords, JWT/OTP/payment secrets. Writes
# backend/.env and frontend/.env.local (chmod 600). Never prints a
# generated secret except an auto-generated admin password, once.
#
# Usage:
#   ./setup.sh            interactive wizard
#   ./setup.sh --yes      non-interactive: defaults + env vars below
#   ./setup.sh --force    overwrite existing env files (backs them up)
#
# Non-interactive inputs (all optional):
#   SITE_URL=almasakhavan.ir            domain or full URL
#   ADMIN_EMAIL=admin@example.ir
#   ADMIN_PASSWORD=...                  empty = auto-generate, shown once
#   ADMIN_MOBILE=0912...                for admin OTP SMS
#   FARAZSMS_API_KEY=... FARAZSMS_LINE_NUMBER=90008361
#   FARAZSMS_OTP_PATTERN_CODE=...
#   ZARINPAL_MERCHANT_ID=...
#
# run-all.sh calls this automatically when env files are missing.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
YES=0
FORCE=0
for arg in "$@"; do
  case "$arg" in
    --yes|-y) YES=1 ;;
    --force) FORCE=1 ;;
    -h|--help) sed -n '2,26p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $arg (try --help)" >&2; exit 2 ;;
  esac
done
[ -t 0 ] || YES=1

log()  { printf '\n==> %s\n' "$*"; }
info() { printf '    %s\n' "$*"; }
die()  { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

if [ "$FORCE" -eq 0 ] && [ -f "$BACKEND/.env" ] && [ -f "$FRONTEND/.env.local" ]; then
  info "backend/.env and frontend/.env.local already exist — nothing to set up."
  info "Re-run with --force to regenerate (existing files are backed up first)."
  exit 0
fi

command -v openssl >/dev/null 2>&1 || die "openssl not found (needed to generate secrets). Install: sudo apt install openssl"
gen() { openssl rand -hex "$1"; }

ask() { # $1 = prompt, $2 = default, $3 = env var name already checked by caller
  local prompt="$1" def="${2:-}" ans=""
  if [ "$YES" -eq 1 ]; then printf '%s' "$def"; return; fi
  if [ -n "$def" ]; then printf '%s [%s]: ' "$prompt" "$def" >&2
  else printf '%s: ' "$prompt" >&2; fi
  IFS= read -r ans || ans=""
  printf '%s' "${ans:-$def}"
}
ask_secret() { # $1 = prompt; empty allowed
  local prompt="$1" ans=""
  if [ "$YES" -eq 1 ]; then printf ''; return; fi
  printf '%s: ' "$prompt" >&2
  IFS= read -rs ans || ans=""
  printf '\n' >&2
  printf '%s' "$ans"
}

log "Almas Akhavan first-run setup"
info "A few questions; database and secrets are generated for you."
info "Press Enter to accept a default or skip an optional item."

# --- Human decisions ---------------------------------------------------------
SITE_INPUT="${SITE_URL:-}"
[ -n "$SITE_INPUT" ] || SITE_INPUT="$(ask 'Site domain or URL (blank = local only)' 'localhost')"
case "$SITE_INPUT" in
  http://*|https://*) SITE_URL_NORM="${SITE_INPUT%/}" ;;
  localhost|127.0.0.1|localhost:*|127.0.0.1:*)
    case "$SITE_INPUT" in *:*) SITE_URL_NORM="http://$SITE_INPUT" ;; *) SITE_URL_NORM="http://$SITE_INPUT:3000" ;; esac ;;
  *) SITE_URL_NORM="https://${SITE_INPUT%/}" ;;
esac
case "$SITE_URL_NORM" in https://*) COOKIE_SECURE=true; APP_ENV=production ;;
  *) COOKIE_SECURE=false; APP_ENV=development ;; esac

ADMIN_EMAIL_V="${ADMIN_EMAIL:-}"
[ -n "$ADMIN_EMAIL_V" ] || ADMIN_EMAIL_V="$(ask 'Admin email' 'admin@almasakhavan.ir')"
ADMIN_MOBILE_V="${ADMIN_MOBILE:-}"
# Admin login is password + mandatory SMS OTP, so the mobile is required.
while true; do
  [ -n "$ADMIN_MOBILE_V" ] || ADMIN_MOBILE_V="$(ask 'Admin mobile for OTP SMS (09xxxxxxxxx, required)' '')"
  ADMIN_MOBILE_V="$(printf '%s' "$ADMIN_MOBILE_V" | tr -cd '0-9+')"
  case "$ADMIN_MOBILE_V" in
    +98*) ADMIN_MOBILE_V="0${ADMIN_MOBILE_V#+98}" ;;
    0098*) ADMIN_MOBILE_V="0${ADMIN_MOBILE_V#0098}" ;;
    98*) ADMIN_MOBILE_V="0${ADMIN_MOBILE_V#98}" ;;
  esac
  case "$ADMIN_MOBILE_V" in
    09?????????) [ "${#ADMIN_MOBILE_V}" -eq 11 ] && break ;;
  esac
  if [ "$YES" -eq 1 ]; then
    echo "    WARNING: ADMIN_MOBILE missing/invalid — admin OTP will go to a placeholder number. Set ADMIN_MOBILE and re-run setup --force." >&2
    ADMIN_MOBILE_V=""
    break
  fi
  echo "    Enter a valid Iranian mobile (09xxxxxxxxx) — admin OTP SMS goes there." >&2
  ADMIN_MOBILE_V=""
done

ADMIN_PASSWORD_V="${ADMIN_PASSWORD:-}"
GENERATED_ADMIN_PW=0
if [ -z "$ADMIN_PASSWORD_V" ] && [ "$YES" -eq 0 ]; then
  while true; do
    ADMIN_PASSWORD_V="$(ask_secret 'Admin password (blank = auto-generate)')"
    [ -z "$ADMIN_PASSWORD_V" ] && break
    CONFIRM="$(ask_secret 'Confirm admin password')"
    [ "$ADMIN_PASSWORD_V" = "$CONFIRM" ] && break
    echo "    Passwords do not match — try again." >&2
  done
fi
if [ -z "$ADMIN_PASSWORD_V" ]; then
  ADMIN_PASSWORD_V="Aa1!$(gen 9)"
  GENERATED_ADMIN_PW=1
fi

FARAZ_KEY="${FARAZSMS_API_KEY:-}"
FARAZ_LINE="${FARAZSMS_LINE_NUMBER:-}"
FARAZ_PATTERN="${FARAZSMS_OTP_PATTERN_CODE:-}"
if [ -z "$FARAZ_KEY" ] && [ "$YES" -eq 0 ]; then
  FARAZ_KEY="$(ask_secret 'Faraz SMS API key (optional, blank = skip, console OTP)')"
  if [ -n "$FARAZ_KEY" ]; then
    FARAZ_LINE="$(ask 'Faraz sender line number' '90008361')"
    FARAZ_PATTERN="$(ask 'Faraz OTP pattern code (optional)' '')"
  fi
fi
[ -n "$FARAZ_KEY" ] && SMS_PROVIDER_V=faraz || SMS_PROVIDER_V=console
[ -n "$FARAZ_LINE" ] || FARAZ_LINE=""
ZARINPAL_ID="${ZARINPAL_MERCHANT_ID:-}"
if [ -z "$ZARINPAL_ID" ] && [ "$YES" -eq 0 ]; then
  ZARINPAL_ID="$(ask 'Zarinpal merchant ID (optional, blank = sandbox)' '')"
fi
[ -n "$ZARINPAL_ID" ] && ZARINPAL_SANDBOX_V=false || ZARINPAL_SANDBOX_V=true

# --- Generated secrets -------------------------------------------------------
DB_PASSWORD="$(gen 24)"
REDIS_PASSWORD="$(gen 24)"
MINIO_USER="almas$(gen 4)"
MINIO_PASSWORD="$(gen 24)"
JWT_SECRET="$(gen 48)"
OTP_PEPPER_V="$(gen 32)"
PAYMENT_KEY="$(gen 32)"   # 64 hex chars = 32-byte AES-256 key

# --- Write env files ---------------------------------------------------------
for f in "$BACKEND/.env" "$FRONTEND/.env.local"; do
  if [ -f "$f" ]; then
    cp "$f" "$f.bak-$(date +%Y%m%d-%H%M%S)"
    info "Backed up existing $f"
  fi
done

umask 077
cat > "$BACKEND/.env" <<EOF
# Generated by setup.sh on $(date '+%Y-%m-%d %H:%M') — keep secret, do not commit.
NODE_ENV=$([ "$APP_ENV" = production ] && echo production || echo development)
PORT=3001
HOST=0.0.0.0

DATABASE_URL=postgresql://almas:$DB_PASSWORD@localhost:5432/almas?schema=public
POSTGRES_PASSWORD=$DB_PASSWORD
REDIS_URL=redis://:$REDIS_PASSWORD@localhost:6379
REDIS_PASSWORD=$REDIS_PASSWORD

JWT_ACCESS_SECRET=$JWT_SECRET
JWT_ACCESS_TTL=15m
REFRESH_TTL_DAYS=30
OTP_PEPPER=$OTP_PEPPER_V
OTP_TTL_SECONDS=120
OTP_COOLDOWN_SECONDS=60
OTP_MAX_ATTEMPTS=5

CORS_ORIGINS=$SITE_URL_NORM,http://localhost:3000
COOKIE_SECURE=$COOKIE_SECURE

SMS_PROVIDER=$SMS_PROVIDER_V
SMS_HTTP_URL=
SMS_HTTP_API_KEY=
SMS_HTTP_SENDER=
FARAZSMS_API_KEY=$FARAZ_KEY
FARAZSMS_LINE_NUMBER=$FARAZ_LINE
FARAZSMS_OTP_PATTERN_CODE=$FARAZ_PATTERN
FARAZSMS_BASE_URL=https://api.iranpayamak.com
FARAZSMS_NUMBER_FORMAT=english

ZARINPAL_MERCHANT_ID=$ZARINPAL_ID
ZARINPAL_SANDBOX=$ZARINPAL_SANDBOX_V
PAYMENT_CALLBACK_URL=$SITE_URL_NORM/api/v1/payments/callback
FRONTEND_URL=$SITE_URL_NORM
PAYMENT_SECRET_KEY=$PAYMENT_KEY

STORAGE_DRIVER=s3
LOCAL_UPLOAD_DIR=uploads
S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_BUCKET=almas-akhavan
S3_ACCESS_KEY=$MINIO_USER
S3_SECRET_KEY=$MINIO_PASSWORD
S3_PUBLIC_URL=http://localhost:9000/almas-akhavan

RESERVATION_TTL_MINUTES=15
CHEQUE_REMINDER_DAYS=3
QUEUES_ENABLED=true
LOG_LEVEL=info

# First-run minimal seed: the admin account created from these.
SEED_MODE=minimal
SEED_ADMIN_EMAIL=$ADMIN_EMAIL_V
SEED_ADMIN_MOBILE=$ADMIN_MOBILE_V
SEED_ADMIN_PASSWORD=$ADMIN_PASSWORD_V
EOF

cat > "$FRONTEND/.env.local" <<EOF
# Generated by setup.sh on $(date '+%Y-%m-%d %H:%M').
NEXT_PUBLIC_API_MODE=live
NEXT_PUBLIC_APP_ENV=$APP_ENV
NEXT_PUBLIC_API_BASE_URL=
NEXT_PUBLIC_MEDIA_BASE_URL=
NEXT_PUBLIC_SITE_URL=$SITE_URL_NORM
NEXT_PUBLIC_ADMIN_URL=
NEXT_PUBLIC_SMS_MODE=live
NEXT_PUBLIC_ADMIN_IDLE_MINUTES=30
NEXT_PUBLIC_OTP_LENGTH=6
NEXT_PUBLIC_OTP_TTL_SECONDS=120
NEXT_PUBLIC_OTP_MAX_ATTEMPTS=5
NEXT_PUBLIC_OTP_LOCKOUT_SECONDS=900
NEXT_PUBLIC_MAX_UPLOAD_BYTES=5242880
NEXT_PUBLIC_DEFAULT_PAGE_SIZE=5
NEXT_PUBLIC_SENTRY_DSN=
EOF
chmod 600 "$BACKEND/.env" "$FRONTEND/.env.local"

log "Setup complete"
info "Site URL:      $SITE_URL_NORM"
info "Admin login:   $ADMIN_EMAIL_V"
if [ "$GENERATED_ADMIN_PW" -eq 1 ]; then
  info "Admin password (auto-generated, shown ONCE — save it now):"
  printf '\n        %s\n\n' "$ADMIN_PASSWORD_V"
  info "It is also stored as SEED_ADMIN_PASSWORD in backend/.env (chmod 600)."
fi
info "SMS provider:  $SMS_PROVIDER_V$([ "$SMS_PROVIDER_V" = console ] && echo ' (OTP codes print in backend.log; add Faraz key later in admin settings)')"
info "Payment:       $([ "$ZARINPAL_SANDBOX_V" = true ] && echo 'Zarinpal sandbox (add merchant ID later)' || echo 'Zarinpal live')"
info "Database, Redis, MinIO and app secrets were generated into backend/.env."
info "Next: ./run-all.sh   (installs, migrates, minimal-seeds, builds, starts)"
