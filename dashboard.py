#!/usr/bin/env python3
"""Almas Akhavan — terminal dashboard.

A dependency-free curses TUI (Python standard library only) that sits on
top of the stack started by run-all.sh:

  Tabs:  1 Overview   health, URLs, processes, Docker, Git, latest dev OTP
         2 Backend    live tail of backend.log
         3 Frontend   live tail of frontend.log
         4 Docker     compose status + container logs
         5 Errors     recent WARN/ERROR lines from both logs
         6 OTP        dev OTP codes from the console SMS log, with actions
         7 DB         full database control: tables, users/members,
                      row browse/delete, batch-clear presets
         8 Help       keys and actions

  Keys:  1-8 / Tab    switch tab          q      close dashboard (stack keeps running)
         ↑↓ PgUp/Dn   scroll logs         F      toggle log follow
         g / G        top / bottom        /      filter current tab
         b / f        restart backend / frontend
         o / a / d    open storefront / admin / API docs in browser
         S            stop backend + frontend (asks first)
         D            docker compose down, data kept (asks first)

  OTP tab keys:  ↑↓ select · c/Enter copy code · m mask/unmask
         r  request a fresh customer OTP for the selected mobile (asks first)
         i  invalidate active codes for the selected mobile in the DB (asks first)
         l  reset OTP send limits for the selected mobile (dev escape hatch)
         L  reset OTP send limits for EVERYONE (clears IP cap too)
         x  hide selected · X hide all expired · e show/hide expired

Run it any time the stack is up:   ./dashboard.py
Or with the stack:                 ./run-all.sh          (prod + dashboard)
                                   ./run-all.sh --dev    (dev + dashboard)
Text snapshot (no TUI):            ./dashboard.py --snapshot
"""

import curses
from datetime import datetime
import shutil
import json
import os
import re
import signal
import subprocess
import sys
import threading
import time
import urllib.request
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
STATE_FILE = ROOT / ".run-all-state"

TABS = ["Overview", "Backend", "Frontend", "Docker", "Errors", "OTP", "DB", "Help"]
LOG_FILES = {"Backend": ROOT / "backend.log", "Frontend": ROOT / "frontend.log"}
OTP_LOG = ROOT / "otp.log"  # dedicated OTP lines written by backend
URLS = {
    "storefront": "http://localhost:3000",
    "admin": "http://localhost:3000/admin",
    "in-store": "http://localhost:3000/in-store",
    "api health": "http://localhost:3001/health",
    "api docs": "http://localhost:3001/docs",
}

# --------------------------------------------------------------------------
# Small helpers
# --------------------------------------------------------------------------

def run(cmd, cwd=None, timeout=6):
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
        return p.returncode, (p.stdout or "") + (p.stderr or "")
    except Exception as e:  # noqa: BLE001 - dashboard must never crash on a probe
        return 1, str(e)


def read_state():
    state = {"mode": "dev", "backend_script": "start:dev", "frontend_script": "dev"}
    try:
        for line in STATE_FILE.read_text().splitlines():
            if "=" in line:
                k, v = line.split("=", 1)
                state[k.strip()] = v.strip()
    except OSError:
        pass
    return state


def read_pid(name):
    try:
        return int((ROOT / f"{name}.pid").read_text().strip())
    except (OSError, ValueError):
        return None


def pid_alive(pid):
    if not pid:
        return False
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def proc_info(pid):
    """RSS (MB), CPU seconds, uptime seconds for a pid, from /proc."""
    info = {"rss_mb": None, "cpu_s": None, "uptime_s": None}
    if not pid_alive(pid):
        return info
    try:
        stat = Path(f"/proc/{pid}/stat").read_text().split()
        ticks = os.sysconf("SC_CLK_TCK")
        info["cpu_s"] = (int(stat[13]) + int(stat[14])) / ticks
        boot = None
        for line in Path("/proc/stat").read_text().splitlines():
            if line.startswith("btime"):
                boot = int(line.split()[1])
                break
        if boot:
            started = boot + int(stat[21]) / ticks
            info["uptime_s"] = max(0, time.time() - started)
        for line in Path(f"/proc/{pid}/status").read_text().splitlines():
            if line.startswith("VmRSS:"):
                info["rss_mb"] = int(line.split()[1]) / 1024
                break
    except (OSError, ValueError, IndexError):
        pass
    return info


def fmt_duration(seconds):
    if seconds is None:
        return "-"
    seconds = int(seconds)
    h, rem = divmod(seconds, 3600)
    m, s = divmod(rem, 60)
    if h:
        return f"{h}h {m:02d}m"
    if m:
        return f"{m}m {s:02d}s"
    return f"{s}s"


def http_probe(url, timeout=2.5):
    """Returns (ok, status_code_or_None, latency_ms, body_snippet)."""
    start = time.time()
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "almas-dashboard"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read(4096).decode("utf-8", "replace")
            return True, resp.status, int((time.time() - start) * 1000), body
    except urllib.error.HTTPError as e:
        return False, e.code, int((time.time() - start) * 1000), ""
    except Exception:  # noqa: BLE001
        return False, None, int((time.time() - start) * 1000), ""


def tail_lines(path, count=400, max_bytes=256 * 1024):
    try:
        with open(path, "rb") as fh:
            fh.seek(0, os.SEEK_END)
            size = fh.tell()
            block = min(size, max_bytes)
            fh.seek(size - block)
            data = fh.read().decode("utf-8", "replace")
        lines = data.splitlines()
        return lines[-count:]
    except OSError:
        return []


def env_value(path, key):
    try:
        for line in Path(path).read_text().splitlines():
            line = line.strip()
            if line.startswith(f"{key}="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    except OSError:
        pass
    return None


ANSI_RE = re.compile(r"\x1b\[[0-9;]*m")


def clean(line):
    return ANSI_RE.sub("", line).rstrip()

# --------------------------------------------------------------------------
# Database tab (tab 7) — full local DB control for the maintainer.
#
# Connects with psql using DATABASE_URL from backend/.env (parsed
# silently, never printed; the Prisma-only ?schema= param is stripped),
# falling back to `docker compose exec postgres psql` when no local psql
# exists. Values always go through psql :'variable' binding; identifiers
# are validated against the live table/column lists and quoted. Every
# destructive action confirms with the exact target/count first, batch
# and permanent deletes need a typed confirmation, _prisma_migrations is
# protected, and each write appends one line to dashboard-db-audit.log
# (action/table/count/time — no secrets, no full PII).
# --------------------------------------------------------------------------

DB_PROTECTED_TABLES = {"_prisma_migrations"}
DB_SENSITIVE_COL = re.compile(
    r"password|token|secret|hash|otp|pepper|api[_-]?key", re.I)
DB_AUDIT_FILE = ROOT / "dashboard-db-audit.log"
# Batch-clear presets: label -> tables cleared in one transaction.
DB_CLEAR_PRESETS = [
    ("OTP codes (OtpCode)", ["OtpCode"]),
    ("Sessions (RefreshToken)", ["RefreshToken"]),
    ("Carts (CartItem + Cart)", ["CartItem", "Cart"]),
    ("Notifications (Notification)", ["Notification"]),
    ("SMS logs (SmsLog)", ["SmsLog"]),
    ("Audit logs (AuditLog)", ["AuditLog"]),
    ("Idempotency keys (IdempotencyKey)", ["IdempotencyKey"]),
    ("Soft-deleted users — permanent (User where deletedAt)", ["__deleted_users__"]),
]


def db_database_url():
    raw = env_value(BACKEND / ".env", "DATABASE_URL")
    if not raw:
        return None
    # psql rejects Prisma's ?schema=public query parameter.
    if "?" in raw:
        base, query = raw.split("?", 1)
        keep = [kv for kv in query.split("&")
                if kv and not kv.startswith("schema=")]
        raw = base + ("?" + "&".join(keep) if keep else "")
    return raw


def db_psql_cmd():
    """psql argv prefix, or None when neither psql nor Docker is usable."""
    import shutil
    url = db_database_url()
    if shutil.which("psql") and url:
        return ["psql", url]
    # Dashboard normally runs as ru-bic, who has Docker access.
    user, dbname = "almas", "almas"
    if url:
        m = re.match(r"postgres(?:ql)?://([^:/@]+)(?::[^@]*)?@[^/]+/([^?]+)", url)
        if m:
            user, dbname = m.group(1), m.group(2)
    if shutil.which("docker"):
        return ["docker", "compose", "exec", "-T", "postgres",
                "psql", "-U", user, "-d", dbname]
    return None


def db_query(sql, variables=None, timeout=20):
    """Run SQL, return (ok, rows, error). Rows are lists of strings;
    NULL comes back as the sentinel '∅' so '' stays distinguishable."""
    cmd = db_psql_cmd()
    if cmd is None:
        return False, [], "no psql and no docker available"
    argv = cmd + ["-X", "-v", "ON_ERROR_STOP=1", "-At",
                  "-F", "\x1f", "-P", "null=∅"]
    for key, value in (variables or {}).items():
        argv += ["-v", f"{key}={value}"]
    # SQL goes over stdin: psql only interpolates :'variable' binding
    # there, not in -c arguments.
    try:
        proc = subprocess.run(argv, cwd=BACKEND, input=sql, capture_output=True,
                              text=True, timeout=timeout)
        rc, out = proc.returncode, (proc.stdout or "") + (proc.stderr or "")
    except Exception as e:  # noqa: BLE001
        return False, [], str(e)[:200]
    if rc != 0:
        # psql errors can echo the failing statement; keep the first
        # ERROR line only, never connection details.
        err = next((l.strip() for l in out.splitlines()
                    if "ERROR" in l or "FATAL" in l), out.strip()[:160])
        return False, [], err[:200]
    rows = [l.split("\x1f") for l in out.splitlines() if l != ""]
    return True, rows, ""


def db_exec(sql, variables=None, timeout=30):
    """Run a write; return (ok, affected_rows, error)."""
    ok, rows, err = db_query(sql, variables, timeout)
    if not ok:
        return False, 0, err
    total = 0
    for row in rows:
        for cell in row:
            m = re.fullmatch(r"(?:DELETE|UPDATE|INSERT \d+)\s+(\d+)", cell.strip())
            if m:
                total += int(m.group(1))
    return True, total, ""


def db_quote_ident(name):
    if not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", name or ""):
        raise ValueError(f"unsafe identifier: {name!r}")
    return '"' + name + '"'


def db_sql_literal(value):
    """SQL string literal (used only where psql variables cannot go,
    e.g. inside a generated transaction script)."""
    if value is None:
        return "NULL"
    return "'" + str(value).replace("'", "''") + "'"


def db_audit(action, table, count, detail=""):
    try:
        with open(DB_AUDIT_FILE, "a", encoding="utf-8") as fh:
            fh.write(f"{time.strftime('%Y-%m-%d %H:%M:%S')} {action} "
                     f"table={table} count={count} {detail}\n".rstrip() + "\n")
    except OSError:
        pass


def db_mask_mobile(mobile):
    m = str(mobile or "")
    return f"{m[:4]}***{m[-2:]}" if len(m) >= 7 else "***"


def db_new_id():
    """cuid-shaped id (Prisma generates ids client-side; the DB column
    has no default, so dashboard inserts must supply one)."""
    import random
    alphabet = "0123456789abcdefghijklmnopqrstuvwxyz"
    stamp = ""
    n = int(time.time() * 1000)
    while n:
        stamp = alphabet[n % 36] + stamp
        n //= 36
    rand = "".join(random.choice(alphabet) for _ in range(12))
    return ("c" + stamp + rand)[:25].ljust(25, "0")


def db_hash_password(password):
    """argon2id hash via the backend's own argon2 package — the same
    algorithm/parameters admin login verifies. Password travels over
    stdin, never argv, and is never logged."""
    node = None
    import shutil
    candidates = sorted(Path("/home/ru-bic/.nvm/versions/node").glob("*/bin/node"))
    if candidates:
        node = str(candidates[-1])
    elif shutil.which("node"):
        node = "node"
    if not node or not (BACKEND / "node_modules" / "argon2").exists():
        return None
    script = ("const argon2=require(process.argv[1]);let d='';"
              "process.stdin.on('data',c=>d+=c).on('end',async()=>{"
              "process.stdout.write(await argon2.hash(d,"
              "{type:argon2.argon2id}));});")
    try:
        p = subprocess.run(
            [node, "-e", script, str(BACKEND / "node_modules" / "argon2")],
            input=password, capture_output=True, text=True, timeout=20)
        out = (p.stdout or "").strip()
        return out if p.returncode == 0 and out.startswith("$argon2") else None
    except (OSError, subprocess.TimeoutExpired):
        return None



# --------------------------------------------------------------------------
# OTP codes (dev console SMS)
#
# The backend stores only sha256(mobile:code:pepper) in the OtpCode table;
# the plaintext code exists in exactly one place: the console SMS adapter's
# log line, "[dev SMS] to=<mobile> text=... <code>", in backend.log. That is
# by design for local development (SMS_PROVIDER=console). With the HTTP SMS
# provider nothing is logged and this tab stays empty — as it should.
# --------------------------------------------------------------------------

def otp_ttl_seconds():
    raw = env_value(BACKEND / ".env", "OTP_TTL_SECONDS")
    try:
        return int(raw) if raw else 120
    except ValueError:
        return 120


_OTP_CACHE = {"stamp": None, "entries": []}


def parse_otps(limit=200):
    """Newest-first list of {mobile, code, ts, purpose, text} from backend.log.

    Cached on the log file's (mtime, size): the dashboard redraws several
    times a second for the OTP countdown ring, and re-scanning megabytes
    of JSON log per frame would be wasteful.
    """
    stamp_parts = []
    for f in (OTP_LOG, LOG_FILES["Backend"]):
        try:
            st = f.stat(); stamp_parts.append((st.st_mtime, st.st_size))
        except OSError:
            stamp_parts.append(None)
    stamp = tuple(stamp_parts)
    if stamp is not None and _OTP_CACHE["stamp"] == stamp:
        return _OTP_CACHE["entries"][:limit]
    entries = []
    seen = set()
    # OTP lines are sparse in a chatty JSON log; scan a wider window.
    raw_lines = tail_lines(OTP_LOG, 2000, max_bytes=2 * 1024 * 1024) + \
        tail_lines(LOG_FILES["Backend"], 20000, max_bytes=8 * 1024 * 1024)
    for raw in raw_lines:
        line = clean(raw)
        if "[dev SMS]" not in line:
            continue
        ts = None
        msg = line
        # Pino JSON lines carry the message in "msg" and epoch-ms in "time".
        if line.startswith("{"):
            try:
                obj = json.loads(line)
                msg = obj.get("msg", line)
                if obj.get("time"):
                    ts = obj["time"] / 1000
            except ValueError:
                pass
        if ts is None:
            tm = re.match(r"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)\s", msg)
            if tm:
                try:
                    ts = datetime.fromisoformat(tm.group(1).replace("Z", "+00:00")).timestamp()
                except ValueError:
                    pass
        m = re.search(r"\[dev SMS\]\s+to=(\+?\d+)\s+text=(.*)$", msg, re.S)  # re.S: DB templates are multiline
        if not m:
            continue
        mobile, text = m.group(1), " ".join(m.group(2).split())
        if "کد" not in text:      # other SMS templates (orders, cheques) aren't OTPs
            continue
        codes = re.findall(r"\b\d{4,8}\b", text)
        if not codes:
            continue
        code = codes[-1]
        # Backend stamps [purpose=...] on every OTP line; older lines fall
        # back to the admin template's "مدیریت" wording.
        pm = re.search(r"\[purpose=(ADMIN_LOGIN|CUSTOMER)\]", text)
        if pm:
            purpose = pm.group(1)
            text = text[:pm.start()].rstrip()
        else:
            purpose = "ADMIN_LOGIN" if "مدیریت" in text else "CUSTOMER"
        if ts is None:
            try:
                ts = LOG_FILES["Backend"].stat().st_mtime
            except OSError:
                ts = time.time()
        key = (round(ts), mobile, code)
        if key in seen:
            continue
        seen.add(key)
        entries.append({"mobile": mobile, "code": code, "ts": ts,
                        "purpose": purpose, "text": text})
    entries.sort(key=lambda e: e["ts"], reverse=True)
    _OTP_CACHE["stamp"] = stamp
    _OTP_CACHE["entries"] = entries
    return entries[:limit]


def otp_status(entry, entries, ttl, now=None):
    """active | expired | superseded (a newer code exists for mobile+purpose)."""
    now = now or time.time()
    if now > entry["ts"] + ttl:
        return "expired"
    for other in entries:
        if (other is not entry and other["mobile"] == entry["mobile"]
                and other["purpose"] == entry["purpose"]
                and other["ts"] > entry["ts"]):
            return "superseded"
    return "active"


# --------------------------------------------------------------------------
# Log formatting: raw log line -> [(text, style), ...] colored segments.
#
# The backend log is pino JSON — unreadable raw. We parse it into
#   16:13:44 INFO  RouterExplorer  Mapped {/health, GET} route
#   16:14:02 INFO  GET /api/v1/products 200 · 41ms
# and color time / level / context / status separately. Frontend and
# Docker lines get the same treatment with their own conventions.
# --------------------------------------------------------------------------

LEVELS = {10: ("TRACE", "dim"), 20: ("DEBUG", "dim"), 30: ("INFO", "green"),
          40: ("WARN", "yellow"), 50: ("ERROR", "red"), 60: ("FATAL", "red")}


def status_style(code):
    try:
        code = int(code)
    except (TypeError, ValueError):
        return "white"
    if code < 300:
        return "green"
    if code < 400:
        return "cyan"
    if code < 500:
        return "yellow"
    return "red"


def format_backend_line(raw):
    line = clean(raw)
    if line.startswith("{"):
        try:
            obj = json.loads(line)
        except ValueError:
            obj = None
        if obj is not None:
            ts = obj.get("time")
            clock = (time.strftime("%H:%M:%S", time.localtime(ts / 1000))
                     if ts else "--:--:--")
            level, lstyle = LEVELS.get(obj.get("level", 30), ("INFO", "green"))
            segs = [(clock + " ", "dim"), (f"{level:<5} ", lstyle)]
            req, res = obj.get("req") or {}, obj.get("res") or {}
            if req.get("method") and req.get("url"):
                code = res.get("statusCode", "?")
                segs.append((f"{req['method']:<6} ", "magenta"))
                segs.append((f"{req['url']} ", "white"))
                segs.append((f"{code} ", status_style(code)))
                if obj.get("responseTime") is not None:
                    segs.append((f"· {obj['responseTime']}ms", "dim"))
                return segs
            ctx = obj.get("context", "")
            if ctx:
                segs.append((f"{ctx} ", "cyan" if ctx != "SMS:console" else "orange"))
            msg = str(obj.get("msg", ""))
            if "[dev SMS]" in msg:
                segs.append((msg, "orange"))
            elif level in ("ERROR", "FATAL"):
                segs.append((msg, "red"))
            elif level == "WARN":
                segs.append((msg, "yellow"))
            elif msg.startswith("Mapped {"):
                segs.append((msg, "dim"))
            elif "successfully started" in msg or "listening on" in msg:
                segs.append((msg, "green"))
            else:
                segs.append((msg, "white"))
            err = obj.get("err") or {}
            if err.get("message"):
                segs.append((f" — {err['message']}", "red"))
            return segs
    # Plain Nest / tsc watch lines.
    if "Found 0 errors" in line:
        return [(line, "green")]
    if re.search(r"\berror TS\d+|Found \d+ errors", line):
        return [(line, "red")]
    if "[dev SMS]" in line:
        return [(line, "orange")]
    if re.search(r"\b(WARN|WARNING)\b", line):
        return [(line, "yellow")]
    if re.search(r"\b(ERROR|FATAL)\b", line):
        return [(line, "red")]
    if line.startswith("====="):
        return [(line, "magenta")]
    return [(line, "white")]


def format_frontend_line(raw):
    line = clean(raw)
    if line.startswith("====="):
        return [(line, "magenta")]
    # Next.js request lines: " GET /products 200 in 123ms" (dev) etc.
    m = re.match(r"^\s*(GET|POST|PUT|PATCH|DELETE)\s+(\S+)\s+(\d{3})\b(.*)$", line)
    if m:
        method, url, code, rest = m.groups()
        return [(f"{method:<6} ", "magenta"), (f"{url} ", "white"),
                (f"{code} ", status_style(code)), (rest.strip(), "dim")]
    if "✓" in line or "Ready in" in line or "Compiled" in line:
        return [(line, "green")]
    if "⚠" in line or re.search(r"\bWarning\b", line):
        return [(line, "yellow")]
    if re.search(r"\b(Error|error|failed|Failed)\b", line):
        return [(line, "red")]
    if line.strip().startswith(("▲", "- Local:", "- Network:", "- Environments:")):
        return [(line, "cyan")]
    if "npm notice" in line:
        return [(line, "dim")]
    return [(line, "white")]


SERVICE_STYLES = {"postgres": "blue", "redis": "red", "minio": "orange",
                  "minio-init": "yellow", "api": "green"}


def format_docker_line(raw):
    line = clean(raw)
    m = re.match(r"^(postgres|redis|minio-init|minio|api)(?:-\d+)?\s*\|\s*(.*)$", line)
    if m:
        svc, rest = m.group(1), m.group(2)
        style = SERVICE_STYLES.get(svc, "cyan")
        body = "white"
        if re.search(r"\b(ERROR|FATAL|panic)\b", rest):
            body = "red"
        elif re.search(r"\b(WARN|WARNING)\b", rest):
            body = "yellow"
        elif re.search(r"ready|healthy|started|listening", rest, re.I):
            body = "green"
        return [(f"{svc:<11} ", style), (rest, body)]
    return [(line, "white")]


def format_log_line(raw, source):
    if source == "Backend":
        return format_backend_line(raw)
    if source == "Frontend":
        return format_frontend_line(raw)
    if source == "Docker":
        return format_docker_line(raw)
    return [(clean(raw), "white")]


# --------------------------------------------------------------------------
# Background probes (health / docker / git), refreshed off the UI thread
# --------------------------------------------------------------------------

class Probes:
    def __init__(self):
        self.lock = threading.Lock()
        self.data = {
            "frontend_http": (False, None, None, ""),
            "backend_http": (False, None, None, ""),
            "ready": {},
            "docker": {},          # service -> health/state
            "docker_logs": [],
            "docker_error": None,
            "git": {},
            "updated": None,
        }
        self.stop_flag = threading.Event()
        self.thread = threading.Thread(target=self._loop, daemon=True)

    def start(self):
        self.thread.start()

    def stop(self):
        self.stop_flag.set()

    def snapshot(self):
        with self.lock:
            return dict(self.data)

    def _loop(self):
        tick = 0
        while not self.stop_flag.is_set():
            self._probe_http()
            if tick % 3 == 0:      # docker + git are slower; every ~6s
                self._probe_docker()
                self._probe_git()
            with self.lock:
                self.data["updated"] = time.strftime("%H:%M:%S")
            tick += 1
            self.stop_flag.wait(2)

    def _probe_http(self):
        fe = http_probe("http://127.0.0.1:3000/")
        be = http_probe("http://127.0.0.1:3001/health")
        ready = {}
        ok, _code, _ms, body = http_probe("http://127.0.0.1:3001/ready")
        if body:
            try:
                ready = json.loads(body)
            except ValueError:
                ready = {}
        with self.lock:
            self.data["frontend_http"] = fe
            self.data["backend_http"] = be
            self.data["ready"] = ready

    def _probe_docker(self):
        rc, out = run(["docker", "info"], timeout=5)
        if rc != 0:
            with self.lock:
                self.data["docker"] = {}
                self.data["docker_logs"] = []
                self.data["docker_error"] = (
                    f"Docker not accessible as {os.environ.get('USER', '?')} "
                    "(run the stack as ru-bic)"
                )
            return
        services = {}
        for svc in ("postgres", "redis", "minio", "minio-init", "api"):
            rc, cid = run(["docker", "compose", "ps", "-aq", svc], cwd=BACKEND)
            cid = cid.strip().splitlines()[0] if cid.strip() else ""
            if not cid:
                services[svc] = "missing"
                continue
            rc, health = run(
                ["docker", "inspect", "-f",
                 "{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}",
                 cid],
            )
            services[svc] = health.strip() or "unknown"
        rc, logs = run(
            ["docker", "compose", "logs", "--tail", "120", "--no-color",
             "postgres", "redis", "minio"],
            cwd=BACKEND, timeout=10,
        )
        with self.lock:
            self.data["docker"] = services
            self.data["docker_logs"] = [clean(l) for l in logs.splitlines()][-160:]
            self.data["docker_error"] = None

    def _probe_git(self):
        git = {}
        # Monorepo: .git at project root covers frontend+backend+TUI.
        # Legacy layout: .git inside frontend/ only.
        repo = ROOT if (ROOT / ".git").exists() else FRONTEND
        git["monorepo"] = repo == ROOT
        base = ["git", "-c", f"safe.directory={repo}", "-C", str(repo)]
        rc, branch = run(base + ["branch", "--show-current"])
        git["branch"] = branch.strip() or "?"
        rc, status = run(base + ["status", "--porcelain"])
        paths = [l[3:].strip().strip('"') for l in status.splitlines() if l.strip()]
        git["dirty"] = len(paths)
        if git["monorepo"]:
            git["dirty_frontend"] = sum(1 for x in paths if x.startswith("frontend/"))
            git["dirty_backend"] = sum(1 for x in paths if x.startswith("backend/"))
            git["dirty_root"] = git["dirty"] - git["dirty_frontend"] - git["dirty_backend"]
        rc, counts = run(base + ["rev-list", "--left-right", "--count", "HEAD...@{upstream}"])
        parts = counts.split()
        if rc == 0 and len(parts) == 2:
            git["ahead"], git["behind"] = parts
        with self.lock:
            self.data["git"] = git


# --------------------------------------------------------------------------
# Actions: restart / stop servers, open URLs
# --------------------------------------------------------------------------

def node_path_env():
    env = dict(os.environ)
    if not any((Path(p) / "node").exists() for p in env.get("PATH", "").split(":")):
        for cand in sorted(Path("/home/ru-bic/.nvm/versions/node").glob("*/bin")):
            env["PATH"] = f"{cand}:{env.get('PATH', '')}"
            break
    return env


def stop_server(name):
    pid = read_pid(name)
    if not pid_alive(pid):
        return f"{name} was not running"
    try:
        os.killpg(pid, signal.SIGTERM)   # pid is the process-group id (setsid)
    except OSError:
        try:
            os.kill(pid, signal.SIGTERM)
        except OSError:
            return f"could not signal {name} (pid {pid})"
    for _ in range(25):
        if not pid_alive(pid):
            break
        time.sleep(0.2)
    if pid_alive(pid):
        try:
            os.killpg(pid, signal.SIGKILL)
        except OSError:
            pass
    return f"{name} stopped (pid {pid})"


def start_server(name):
    state = read_state()
    if name == "backend":
        cwd, script = BACKEND, state["backend_script"]
    else:
        cwd, script = FRONTEND, state["frontend_script"]
    logfile = ROOT / f"{name}.log"
    with open(logfile, "a") as fh:
        fh.write(f"\n===== dashboard restart {name} ({script}), "
                 f"{time.strftime('%Y-%m-%d %H:%M:%S')} =====\n")
        proc = subprocess.Popen(
            ["npm", "run", script],
            cwd=cwd, stdout=fh, stderr=subprocess.STDOUT,
            stdin=subprocess.DEVNULL, start_new_session=True, env=node_path_env(),
        )
    (ROOT / f"{name}.pid").write_text(f"{proc.pid}\n")
    return f"{name} starting (pid {proc.pid}, npm run {script})"


def restart_server(name):
    msg = stop_server(name)
    time.sleep(0.5)
    return f"{msg}; {start_server(name)}"


# --------------------------------------------------------------------------
# Overview content (shared by TUI and --snapshot)
# --------------------------------------------------------------------------

def status_word(ok):
    return "UP  " if ok else "DOWN"


def overview_lines(probes):
    d = probes.snapshot()
    state = read_state()
    lines = []

    fe_ok, fe_code, fe_ms, _ = d["frontend_http"]
    be_ok, be_code, be_ms, be_body = d["backend_http"]
    ready = d.get("ready") or {}

    lines.append(("Services", None))
    lines.append((f"  [{status_word(fe_ok)}] Frontend   http://localhost:3000"
                  + (f"   HTTP {fe_code} · {fe_ms}ms" if fe_code else "   no answer"), fe_ok))
    lines.append((f"  [{status_word(be_ok)}] Backend    http://localhost:3001/health"
                  + (f"   HTTP {be_code} · {be_ms}ms" if be_code else "   no answer"), be_ok))
    if ready:
        bits = ", ".join(f"{k}={v}" for k, v in ready.items() if k != "status")
        lines.append((f"         readiness: {bits}", None))
    docker = d.get("docker") or {}
    if d.get("docker_error"):
        lines.append((f"  [  ? ] Docker     {d['docker_error']}", None))
    else:
        for svc in ("postgres", "redis", "minio", "minio-init"):
            health = docker.get(svc, "missing")
            ok = health in ("healthy", "running", "exited")
            lines.append((f"  [{status_word(ok)}] {svc:<10} {health}", ok))

    lines.append(("", None))
    lines.append(("Processes", None))
    for name in ("backend", "frontend"):
        pid = read_pid(name)
        info = proc_info(pid)
        if pid_alive(pid):
            lines.append((
                f"  {name:<9} pid {pid} · up {fmt_duration(info['uptime_s'])}"
                f" · RSS {info['rss_mb']:.0f} MB" if info["rss_mb"] else
                f"  {name:<9} pid {pid} · up {fmt_duration(info['uptime_s'])}", True))
        else:
            lines.append((f"  {name:<9} not running (pid file: {pid or 'none'})", False))

    lines.append(("", None))
    lines.append(("Project", None))
    api_mode = env_value(FRONTEND / ".env.local", "NEXT_PUBLIC_API_MODE") or "?"
    node_env = env_value(BACKEND / ".env", "NODE_ENV") or "?"
    lines.append((f"  mode: {state['mode']} (run-all) · frontend API mode: {api_mode} · backend NODE_ENV: {node_env}", None))
    git = d.get("git") or {}
    if git:
        extra = ""
        if "ahead" in git:
            extra = f" · ahead {git['ahead']} / behind {git['behind']} vs upstream"
        if git.get("monorepo"):
            lines.append((f"  git (monorepo): branch {git.get('branch', '?')} · "
                          f"{git.get('dirty', 0)} dirty file(s) "
                          f"(frontend {git.get('dirty_frontend', 0)} · "
                          f"backend {git.get('dirty_backend', 0)} · "
                          f"root {git.get('dirty_root', 0)}){extra}", None))
        else:
            lines.append((f"  frontend git: branch {git.get('branch', '?')} · "
                          f"{git.get('dirty', 0)} dirty file(s){extra}", None))
            lines.append(("  backend git:  none yet (the open follow-up)", None))

    # Latest dev OTPs — full management lives in the OTP tab (key 6).
    otps = parse_otps(limit=20)
    if otps:
        ttl = otp_ttl_seconds()
        lines.append(("", None))
        lines.append(("Latest OTP codes (tab 6 to manage)", None))
        for e in otps[:3]:
            status = otp_status(e, otps, ttl)
            left = int(e["ts"] + ttl - time.time())
            when = time.strftime("%H:%M:%S", time.localtime(e["ts"]))
            lines.append((
                f"  {e['code']}  {e['mobile']}  {e['purpose']:<12} {when}"
                f"  {status}" + (f" ({left}s left)" if status == "active" else ""),
                status == "active"))

    # Recent errors summary.
    err_count = 0
    last_err = None
    for name, path in LOG_FILES.items():
        for l in tail_lines(path, 400):
            if re.search(r"\b(ERROR|FATAL|Unhandled|panic)\b", l):
                err_count += 1
                last_err = f"{name}: {clean(l)[-100:]}"
    lines.append(("", None))
    lines.append((f"Errors in recent logs: {err_count}", err_count == 0))
    if last_err:
        lines.append((f"  last: {last_err}", False))

    lines.append(("", None))
    lines.append(("URLs", None))
    for label, url in URLS.items():
        lines.append((f"  {label:<12} {url}", None))
    if d.get("updated"):
        lines.append(("", None))
        lines.append((f"probes updated {d['updated']} · refreshes every 2s", None))
    return lines


def error_lines():
    out = []
    for name, path in LOG_FILES.items():
        for l in tail_lines(path, 600):
            if re.search(r"\b(WARN|WARNING|ERROR|FATAL|Unhandled|panic|failed)\b", l, re.I):
                out.append(f"[{name}] {clean(l)}")
    return out[-300:] or ["(no warnings or errors in recent logs)"]


HELP_LINES = [
    "Tabs",
    "  1 Overview    health, processes, Docker, Git, latest dev OTP",
    "  2 Backend     live backend.log        3 Frontend   live frontend.log",
    "  4 Docker      compose status + container logs",
    "  5 Errors      recent WARN/ERROR from both logs",
    "  6 OTP         dev OTP codes from the console SMS log, with actions",
    "  7 DB          full database control (tables/users/rows/presets)",
    "  8 Help        this screen",
    "",
    "Keys",
    "  1-8 or Tab / Shift-Tab   switch tab",
    "  q                        close dashboard (the stack keeps running)",
    "  ↑ ↓ PgUp PgDn            scroll log tabs",
    "  g / G                    top / bottom of log",
    "  F                        toggle follow (auto-scroll) on log tabs",
    "  /                        filter current log (Enter applies, empty clears)",
    "",
    "Actions",
    "  b / f     restart backend / frontend (uses the mode run-all.sh recorded)",
    "  o         open storefront in browser",
    "  a         open admin panel          d   open API docs",
    "  S         stop backend + frontend (asks to confirm)",
    "  D         docker compose down — data volumes kept (asks to confirm)",
    "",
    "OTP tab",
    "  ↑ ↓       select a code          c / Enter   copy code to clipboard",
    "  m         mask / unmask codes    e           show / hide expired",
    "  x         hide selected          X           hide all expired",
    "  r         request a fresh customer OTP for the selected mobile",
    "            (admin codes need the password step, so r is customer-only)",
    "  i         invalidate active codes for the selected mobile in the",
    "            database (marks them consumed; asks to confirm)",
    "  l         reset OTP send limits for the selected mobile: deletes",
    "            its OtpCode rows, clearing the 60s cooldown, the 5/hour",
    "            and 10/day caps, and locked verify attempts. The 429s",
    "            are for users, not for the maintainer. (Active code dies.)",
    "  L         same reset for every mobile in the last 24h — also",
    "            clears the per-IP cap. Asks to confirm.",
    "  Codes come from the console SMS log line in backend.log — the DB",
    "  only stores a hash. With SMS_PROVIDER=http nothing is logged and",
    "  this tab stays empty, as it should outside local development.",
    "",
    "DB tab (full local database control)",
    "  Tables:  ↑↓ select · Enter browse rows · u users/members",
    "           P batch-clear presets · C clear selected table",
    "           / filter tables · R refresh · Esc back",
    "  Users:   n new member (name/mobile/type/email; admins get an",
    "           argon2id-hashed password + optional role; customers",
    "           log in by OTP) · e status ACTIVE/BLOCKED · t type",
    "           g role · d soft-delete (sessions revoked) · r restore",
    "           D permanent delete (soft-deleted only) · s search",
    "           Soft-deleted users stay listed here even though the",
    "           admin panel hides them.",
    "  Rows:    Enter detail · d delete row by PK · C clear table",
    "           PgUp/PgDn page (50/page) · h/l shift columns",
    "  Presets: OTP codes, sessions, carts, notifications, SMS/audit",
    "           logs, idempotency keys, purge soft-deleted users.",
    "  Safety:  every write confirms with exact target/count; batch",
    "           and permanent deletes need typed confirmation;",
    "           _prisma_migrations is protected; sensitive columns",
    "           are masked; writes append to dashboard-db-audit.log.",
    "",
    "Notes",
    "  Closing the dashboard never stops the stack. If you launched with",
    "  ./run-all.sh, that terminal keeps the stack in the",
    "  foreground afterwards; Ctrl+C there stops backend + frontend.",
    "  Docker probes need Docker access — run as ru-bic, not muse.",
]


# --------------------------------------------------------------------------
# Curses UI
# --------------------------------------------------------------------------

class Dashboard:
    def __init__(self, stdscr, probes):
        self.scr = stdscr
        self.probes = probes
        self.tab = 0
        self.scroll = {name: 0 for name in TABS}   # lines scrolled up from bottom
        self.follow = True
        self.filter_text = ""
        self.message = ""
        self.message_until = 0
        self.confirm = None      # (prompt, callable)
        self.filtering = False
        self.filter_buffer = ""
        # OTP tab state
        self.otp_index = 0
        self.otp_masked = False
        self.otp_show_expired = True
        self.otp_hidden = set()  # (round(ts), mobile, code) hidden this session
        # DB tab state
        self.prompt = None       # {label, buffer, callback, masked}
        self.db_loaded = False
        self.db_error = ""
        self.db_info = []
        self.db_tables = []
        self.db_users = []
        self.db_view = "tables"  # tables|users|rows|detail|presets
        self.db_index = 0
        self.db_sel_row = 0
        self.db_search = ""
        self.db_table = ""
        self.db_columns = []
        self.db_pk = []
        self.db_rows = []
        self.db_row_total = 0
        self.db_page = 0
        self.db_col_offset = 0
        self.db_detail_row = None

    # -- OTP tab --------------------------------------------------------------
    def otp_entries(self):
        """Visible OTP entries, each annotated with status and seconds left."""
        ttl = otp_ttl_seconds()
        now = time.time()
        all_entries = parse_otps()
        visible = []
        for e in all_entries:
            if (round(e["ts"]), e["mobile"], e["code"]) in self.otp_hidden:
                continue
            status = otp_status(e, all_entries, ttl, now)
            if status == "expired" and not self.otp_show_expired:
                continue
            if self.filter_text and self.filter_text.lower() not in (
                    f"{e['mobile']} {e['code']} {e['purpose']}".lower()):
                continue
            visible.append({**e, "status": status,
                            "left": int(e["ts"] + ttl - now)})
        if visible:
            self.otp_index = max(0, min(self.otp_index, len(visible) - 1))
        else:
            self.otp_index = 0
        return visible

    def otp_lines(self):
        """Segment lines: [(text, style), ...] per row; selection flagged."""
        entries = self.otp_entries()
        ttl = otp_ttl_seconds()
        out = [
            ([("Dev OTP codes", "orange"), (" from backend.log (console SMS) · TTL ", "dim"),
              (f"{ttl}s", "cyan"), (" · ", "dim"),
              ("expired shown" if self.otp_show_expired else "expired hidden", "yellow")], None),
            ([("↑↓ select · c copy · m mask · r request fresh (customer) · "
               "i invalidate · l reset limits · L reset all limits · x hide · e expired", "dim")], None),
            ([("", "white")], None),
            ([(f"  {'CODE':<8} {'MOBILE':<14} {'PURPOSE':<13} {'SENT':<9} STATUS", "cyan")], None),
        ]
        if not entries:
            out.append(([("  (no OTP codes in backend.log yet — request one from the "
                          "login page, or press r on a previous entry)", "dim")], None))
            out.append(([("  With SMS_PROVIDER=http codes are never logged; "
                          "this tab is for local console mode.", "dim")], None))
            return out
        for i, e in enumerate(entries):
            code = "******" if self.otp_masked else e["code"]
            when = time.strftime("%H:%M:%S", time.localtime(e["ts"]))
            status = e["status"] + (f" · {e['left']}s left" if e["status"] == "active" else "")
            marker = "▶" if i == self.otp_index else " "
            code_style = {"active": "green", "expired": "dim",
                          "superseded": "yellow"}[e["status"]]
            status_style = {"active": "green", "expired": "red",
                            "superseded": "yellow"}[e["status"]]
            purpose_style = "magenta" if e["purpose"] == "ADMIN_LOGIN" else "cyan"
            segs = [(f"{marker} ", "orange"),
                    (f"{code:<8} ", code_style),
                    (f"{e['mobile']:<14} ", "white"),
                    (f"{e['purpose']:<13} ", purpose_style),
                    (f"{when:<9} ", "dim"),
                    (status, status_style)]
            out.append((segs, "selected" if i == self.otp_index else None))
        return out

    def selected_otp(self):
        entries = self.otp_entries()
        return entries[self.otp_index] if entries else None

    def copy_code(self, code):
        for cmd in (["wl-copy"], ["xclip", "-selection", "clipboard"], ["xsel", "--clipboard"]):
            try:
                p = subprocess.run(cmd, input=code, text=True, timeout=3,
                                   capture_output=True)
                if p.returncode == 0:
                    return f"copied {code} to clipboard ({cmd[0]})"
            except (OSError, subprocess.TimeoutExpired):
                continue
        # OSC 52: ask the terminal itself to set the clipboard.
        import base64
        seq = f"\x1b]52;c;{base64.b64encode(code.encode()).decode()}\x07"
        curses.def_prog_mode()
        curses.endwin()
        try:
            sys.stdout.write(seq)
            sys.stdout.flush()
        finally:
            curses.reset_prog_mode()
            self.scr.refresh()
        return f"sent {code} to terminal clipboard (OSC 52)"

    def request_fresh_otp(self, entry):
        if entry["purpose"] == "ADMIN_LOGIN":
            return ("admin OTP needs the password step — use the admin login page; "
                    "the new code will appear here")
        body = json.dumps({"mobile": entry["mobile"]}).encode()
        req = urllib.request.Request(
            "http://127.0.0.1:3001/api/v1/auth/customer/otp/request",
            data=body, headers={"content-type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                data = json.loads(resp.read().decode("utf-8", "replace"))
            return f"fresh OTP requested for {entry['mobile']} — watch this tab"
        except urllib.error.HTTPError as e:
            try:
                data = json.loads(e.read().decode("utf-8", "replace"))
                msg = data.get("message") or data.get("error") or str(e.code)
            except Exception:  # noqa: BLE001
                msg = str(e.code)
            return f"OTP request refused ({e.code}): {msg}"
        except Exception as e:  # noqa: BLE001
            return f"OTP request failed: {e} (is the backend up?)"

    def invalidate_otp(self, entry):
        mobile = entry["mobile"]
        if not re.fullmatch(r"\+?\d{10,15}", mobile):
            return f"refusing to touch DB for unexpected mobile format: {mobile}"
        sql = ("UPDATE \"OtpCode\" SET \"consumedAt\" = now() "
               f"WHERE mobile = '{mobile}' AND \"consumedAt\" IS NULL "
               "AND \"expiresAt\" > now();")
        rc, out = run(
            ["docker", "compose", "exec", "-T", "postgres",
             "psql", "-U", "almas", "-d", "almas",
             "-v", "ON_ERROR_STOP=1", "-t", "-A", "-c", sql],
            cwd=BACKEND, timeout=15)
        if rc != 0:
            return f"invalidate failed: {out.strip()[-100:]}"
        m = re.search(r"UPDATE\s+(\d+)", out)
        n = m.group(1) if m else "?"
        return f"invalidated {n} active code(s) for {mobile} in the database"

    def reset_otp_limits(self, entry=None):
        """Dev escape hatch: clear OTP send limits by deleting OtpCode rows.

        Every OTP 429 derives from those rows — 60s cooldown (last row),
        5/hour + 10/day per mobile, 20/hour per IP, locked attempts — so
        deleting them resets the limits completely. With an entry, only
        that mobile's rows go; without, the last 24h for everyone (which
        also clears the per-IP cap). Any still-active code dies with its
        row; request a fresh one afterwards (r).
        """
        if entry is not None:
            mobile = entry["mobile"]
            if not re.fullmatch(r"\+?\d{10,15}", mobile):
                return f"refusing to touch DB for unexpected mobile format: {mobile}"
            sql = f"DELETE FROM \"OtpCode\" WHERE mobile = '{mobile}';"
            scope = f"for {mobile}"
        else:
            sql = ("DELETE FROM \"OtpCode\" "
                   "WHERE \"createdAt\" >= now() - interval '24 hours';")
            scope = "for everyone (last 24h, IP cap included)"
        rc, out = run(
            ["docker", "compose", "exec", "-T", "postgres",
             "psql", "-U", "almas", "-d", "almas",
             "-v", "ON_ERROR_STOP=1", "-t", "-A", "-c", sql],
            cwd=BACKEND, timeout=15)
        if rc != 0:
            return f"reset limits failed: {out.strip()[-100:]}"
        m = re.search(r"DELETE\s+(\d+)", out)
        n = m.group(1) if m else "?"
        return (f"OTP limits reset {scope}: deleted {n} code row(s) — "
                "cooldown/caps cleared, request a fresh code with r")

    # -- Database tab ---------------------------------------------------------
    def db_load_tables(self):
        ok, rows, err = db_query(
            "SELECT current_database(), pg_size_pretty(pg_database_size(current_database()));"
            "SELECT relname, n_live_tup, pg_size_pretty(pg_total_relation_size(relid)) "
            "FROM pg_stat_user_tables ORDER BY relname;")
        self.db_error = "" if ok else err
        self.db_info = rows[0] if ok and rows else []
        self.db_tables = [
            {"name": r[0], "rows": int(r[1]), "size": r[2]}
            for r in rows[1:] if len(r) >= 3] if ok else []
        self.db_loaded = True

    def db_load_users(self):
        ok, rows, err = db_query(
            'SELECT u.id, u."fullName", u.mobile, coalesce(u.email,\'\'), u.type, '
            'u.status, coalesce(r.key,\'-\'), '
            'coalesce(to_char(u."deletedAt",\'YYYY-MM-DD\'),\'-\'), '
            'to_char(u."createdAt",\'YYYY-MM-DD\'), '
            '(u."passwordHash" IS NOT NULL) '
            'FROM "User" u LEFT JOIN "Role" r ON r.id = u."roleId" '
            'ORDER BY u."createdAt" DESC LIMIT 500;')
        self.db_error = "" if ok else err
        keys = ["id", "name", "mobile", "email", "type", "status", "role",
                "deleted", "created", "has_pw"]
        self.db_users = [dict(zip(keys, r)) for r in rows] if ok else []

    def db_visible_tables(self):
        items = self.db_tables
        if self.filter_text:
            items = [t for t in items
                     if self.filter_text.lower() in t["name"].lower()]
        return items

    def db_visible_users(self):
        items = self.db_users
        q = (self.db_search or self.filter_text).lower()
        if q:
            items = [u for u in items if q in
                     f"{u['name']} {u['mobile']} {u['email']} {u['type']} "
                     f"{u['status']} {u['role']}".lower()]
        return items

    def db_fk_refs(self, table):
        ok, rows, _ = db_query(
            "SELECT conrelid::regclass::text FROM pg_constraint "
            "WHERE contype='f' AND confrelid = :'t'::regclass;",
            {"t": '"' + table + '"'})
        return [r[0].strip('"') for r in rows] if ok else []

    def db_open_table(self, table):
        if table in DB_PROTECTED_TABLES:
            self.say(f"{table} is protected (Prisma migrations)")
            return
        ok, cols, err = db_query(
            "SELECT column_name, data_type FROM information_schema.columns "
            "WHERE table_schema='public' AND table_name=:'t' "
            "ORDER BY ordinal_position;", {"t": table})
        if not ok:
            self.say(f"DB error: {err}", seconds=8)
            return
        ok2, pk, _ = db_query(
            "SELECT a.attname FROM pg_index i "
            "JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey) "
            "WHERE i.indrelid=:'t'::regclass AND i.indisprimary;",
            {"t": '"' + table + '"'})
        self.db_table = table
        self.db_columns = [(r[0], r[1]) for r in cols]
        self.db_pk = [r[0] for r in pk] if ok2 else []
        self.db_page = 0
        self.db_col_offset = 0
        self.db_index = 0
        self.db_view = "rows"
        self.db_load_rows()

    def db_load_rows(self):
        table = db_quote_ident(self.db_table)
        ok, rows, err = db_query(f"SELECT count(*) FROM {table};")
        self.db_row_total = int(rows[0][0]) if ok and rows else 0
        order = ""
        if self.db_pk:
            order = " ORDER BY " + ", ".join(
                db_quote_ident(c) for c in self.db_pk)
        elif any(c == "createdAt" for c, _ in self.db_columns):
            order = ' ORDER BY "createdAt" DESC'
        cols = ", ".join(
            f"CASE WHEN {db_quote_ident(c)} IS NULL THEN '∅' "
            f"ELSE left({db_quote_ident(c)}::text, 120) END"
            for c, _ in self.db_columns)
        ok, rows, err = db_query(
            f"SELECT {cols} FROM {table}{order} LIMIT 50 OFFSET {self.db_page * 50};")
        self.db_error = "" if ok else err
        self.db_rows = rows if ok else []
        self.db_index = max(0, min(self.db_index, max(0, len(self.db_rows) - 1)))

    def db_lines(self):
        if not self.db_loaded:
            self.db_load_tables()
        head = [([("Database", "orange"),
                  ("  full local control · every write confirms first · "
                   "audit: dashboard-db-audit.log", "dim")], None)]
        if self.db_error:
            return head + [
                ([(f"  DB unavailable: {self.db_error}", "red")], None),
                ([("  Start infra (./run-all.sh) or check backend/.env "
                   "DATABASE_URL, then press R to retry.", "dim")], None)]
        if self.db_view == "users":
            return head + self.db_user_lines()
        if self.db_view == "rows":
            return head + self.db_row_lines()
        if self.db_view == "detail":
            return head + self.db_detail_lines()
        if self.db_view == "presets":
            return head + self.db_preset_lines()
        info = self.db_info
        out = head + [
            ([("  db ", "dim"), (info[0] if info else "?", "cyan"),
              (" · size ", "dim"), (info[1] if len(info) > 1 else "?", "cyan"),
              (f" · {len(self.db_tables)} tables", "dim")], None),
            ([("↑↓ select · Enter browse rows · u users/members · P batch-clear "
               "presets · C clear table · / filter · R refresh", "dim")], None),
            ([("", "white")], None),
            ([(f"  {'TABLE':<34} {'ROWS~':>8}  SIZE", "cyan")], None),
        ]
        tables = self.db_visible_tables()
        self.db_index = max(0, min(self.db_index, max(0, len(tables) - 1)))
        self.db_sel_row = self.db_index + len(out)
        for i, t in enumerate(tables):
            marker = "▶" if i == self.db_index else " "
            prot = "  🔒 protected" if t["name"] in DB_PROTECTED_TABLES else ""
            out.append(([(f"{marker} {t['name']:<34} {t['rows']:>8}  {t['size']}{prot}",
                          "yellow" if prot else "white")],
                        "selected" if i == self.db_index else None))
        return out

    def db_user_lines(self):
        users = self.db_visible_users()
        self.db_index = max(0, min(self.db_index, max(0, len(users) - 1)))
        out = [
            ([("Users / members", "orange"),
              (f"  {len(users)} shown"
               + (f" · search: {self.db_search}" if self.db_search else "")
               + " · includes soft-deleted", "dim")], None),
            ([("↑↓ select · n new member · e status · t type · g role · "
               "d soft-delete · r restore · D permanent delete · s search · "
               "Esc tables", "dim")], None),
            ([("", "white")], None),
            ([(f"  {'NAME':<22} {'MOBILE':<13} {'TYPE':<9} {'STATUS':<8} "
               f"{'ROLE':<14} {'DELETED':<11} CREATED", "cyan")], None),
        ]
        self.db_sel_row = self.db_index + len(out) + 1
        for i, u in enumerate(users):
            marker = "▶" if i == self.db_index else " "
            deleted = u["deleted"] != "-"
            style = "red" if deleted else ("magenta" if u["type"] == "ADMIN" else "white")
            out.append(([(f"{marker} {u['name'][:22]:<22} "
                          f"{db_mask_mobile(u['mobile']):<13} {u['type']:<9} "
                          f"{u['status']:<8} {u['role'][:14]:<14} "
                          f"{u['deleted']:<11} {u['created']}", style)],
                        "selected" if i == self.db_index else None))
        return out

    def db_row_lines(self):
        cols = self.db_columns[self.db_col_offset:self.db_col_offset + 6]
        pages = max(1, (self.db_row_total + 49) // 50)
        out = [
            ([(self.db_table, "orange"),
              (f"  {self.db_row_total} rows · page {self.db_page + 1}/{pages}"
               f" · PK: {','.join(self.db_pk) or 'none'}"
               f" · cols {self.db_col_offset + 1}-{self.db_col_offset + len(cols)}"
               f"/{len(self.db_columns)}", "dim")], None),
            ([("↑↓ select · Enter detail · d delete row · C clear table · "
               "PgUp/PgDn page · h/l columns · Esc tables", "dim")], None),
            ([("", "white")], None),
            ([("  " + " │ ".join(f"{c[:18]:<18}" for c, _ in cols), "cyan")], None),
        ]
        self.db_sel_row = self.db_index + len(out) + 1
        col_idx = [self.db_columns.index(c) for c in cols]
        for i, row in enumerate(self.db_rows):
            marker = "▶" if i == self.db_index else " "
            cells = []
            for ci in col_idx:
                name = self.db_columns[ci][0]
                val = row[ci] if ci < len(row) else ""
                if DB_SENSITIVE_COL.search(name) and val not in ("", "∅"):
                    val = "•••"
                cells.append(f"{val[:18]:<18}")
            out.append(([(f"{marker} " + " │ ".join(cells), "white")],
                        "selected" if i == self.db_index else None))
        if not self.db_rows:
            out.append(([("  (table is empty)", "dim")], None))
        return out

    def db_detail_lines(self):
        out = [
            ([(f"{self.db_table} row", "orange"),
              ("  Esc back · j/k scroll", "dim")], None),
            ([("", "white")], None),
        ]
        self.db_sel_row = 0
        row = self.db_detail_row or []
        for i, (name, typ) in enumerate(self.db_columns):
            val = row[i] if i < len(row) else ""
            if DB_SENSITIVE_COL.search(name) and val not in ("", "∅"):
                val = "••• (hidden)"
            out.append(([(f"  {name:<24}", "cyan"), (f"({typ}) ", "dim"),
                         (val, "white")], None))
        return out

    def db_preset_lines(self):
        out = [
            ([("Batch clear presets", "orange"),
              ("  counts previewed, typed confirmation required", "dim")], None),
            ([("↑↓ select · Enter clear preset · Esc tables", "dim")], None),
            ([("", "white")], None),
        ]
        self.db_index = max(0, min(self.db_index, len(DB_CLEAR_PRESETS) - 1))
        self.db_sel_row = self.db_index + len(out) + 1
        for i, (label, _tables) in enumerate(DB_CLEAR_PRESETS):
            marker = "▶" if i == self.db_index else " "
            out.append(([(f"{marker} {label}", "white")],
                        "selected" if i == self.db_index else None))
        return out

    # -- prompts --------------------------------------------------------------
    def db_prompt(self, label, callback, masked=False, initial=""):
        self.prompt = {"label": label, "buffer": initial,
                       "callback": callback, "masked": masked}

    def db_typed_confirm(self, word, prompt, action):
        def check(value):
            if value.strip() == word:
                self.say(action(), seconds=10)
            else:
                self.say(f"cancelled — you typed {value!r}, needed {word!r}")
        self.db_prompt(f"{prompt}  Type {word} to confirm:", check)

    # -- user actions -----------------------------------------------------------
    def db_selected_user(self):
        users = self.db_visible_users()
        return users[self.db_index] if users else None

    def db_refresh_users(self):
        self.db_load_users()
        self.db_load_tables()

    def db_user_write(self, sql, variables, action, detail=""):
        ok, n, err = db_exec(sql, variables)
        if not ok:
            return f"DB error: {err}"
        db_audit(action, "User", n, detail)
        self.db_refresh_users()
        return f"{action}: {n} row(s) updated"

    def db_new_member(self):
        data = {}

        def ask_name():
            self.db_prompt("New member — full name:", got_name)

        def got_name(v):
            if not v.strip():
                return self.say("cancelled — name is required")
            data["name"] = v.strip()
            self.db_prompt("Mobile (09xxxxxxxxx):", got_mobile)

        def got_mobile(v):
            mobile = re.sub(r"\D", "", v)
            if mobile.startswith("98") and len(mobile) == 12:
                mobile = "0" + mobile[2:]
            if not re.fullmatch(r"09\d{9}", mobile):
                return self.say("cancelled — mobile must be 09xxxxxxxxx")
            data["mobile"] = mobile
            self.db_prompt("Type: c = CUSTOMER, a = ADMIN:", got_type,
                           initial="c")

        def got_type(v):
            data["type"] = "ADMIN" if v.strip().lower().startswith("a") else "CUSTOMER"
            self.db_prompt("Email (optional, Enter to skip):", got_email)

        def got_email(v):
            data["email"] = v.strip().lower() or None
            if data["email"] and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",
                                                  data["email"]):
                return self.say("cancelled — invalid email")
            if data["type"] == "ADMIN":
                self.db_prompt("Admin password (argon2id hashed, min 8):",
                               got_password, masked=True)
            else:
                confirm_create()

        def got_password(v):
            if len(v) < 8:
                return self.say("cancelled — admin password needs 8+ chars")
            data["password"] = v
            self.db_prompt("Role name (optional, e.g. SUPER_ADMIN):",
                           got_role)

        def got_role(v):
            data["role"] = v.strip() or None
            confirm_create()

        def confirm_create():
            summary = (f"Create {data['type']} {data['name']} "
                       f"({db_mask_mobile(data['mobile'])})"
                       + (f" role={data['role']}" if data.get("role") else "")
                       + "? Customers log in by OTP; admins by password+OTP.")
            self.confirm = (summary, do_create)

        def do_create():
            pw_hash = None
            if data["type"] == "ADMIN":
                pw_hash = db_hash_password(data.pop("password", ""))
                if not pw_hash:
                    return ("could not hash password (backend argon2/node "
                            "missing) — member NOT created")
            role_id = None
            if data.get("role"):
                ok, rows, err = db_query(
                    'SELECT id FROM "Role" WHERE key=:\'r\';',
                    {"r": data["role"]})
                if not ok or not rows:
                    return f"role {data['role']!r} not found — member NOT created"
                role_id = rows[0][0]
            sql = ('INSERT INTO "User" (id, mobile, email, "fullName", '
                   '"passwordHash", type, status, "roleId", "createdAt", '
                   '"updatedAt") VALUES (:\'id\', :\'mobile\', '
                   + ("NULL" if not data["email"] else ":'email'") + ", "
                   ":'name', "
                   + ("NULL" if not pw_hash else ":'pw'") + ", "
                   ":'type'::\"UserType\", 'ACTIVE', "
                   + ("NULL" if not role_id else ":'role'") + ", now(), now());")
            variables = {"id": db_new_id(), "mobile": data["mobile"],
                         "name": data["name"], "type": data["type"]}
            if data["email"]:
                variables["email"] = data["email"]
            if pw_hash:
                variables["pw"] = pw_hash
            if role_id:
                variables["role"] = role_id
            ok, n, err = db_exec(sql, variables)
            if not ok:
                return f"create failed: {err}"
            db_audit("user.create", "User", n,
                     f"type={data['type']} mobile={db_mask_mobile(data['mobile'])}")
            self.db_refresh_users()
            return f"member created: {data['name']} ({data['type']})"

        ask_name()

    def db_user_action(self, key):
        user = self.db_selected_user()
        if key == ord("n"):
            self.db_new_member()
            return True
        if key == ord("s"):
            self.db_prompt("Search users (name/mobile/email/type/status):",
                           lambda v: setattr(self, "db_search", v.strip())
                           or setattr(self, "db_index", 0),
                           initial=self.db_search)
            return True
        if not user:
            self.say("no user selected")
            return True
        uid = user["id"]
        if key == ord("e"):
            if user["deleted"] != "-":
                self.say("user is soft-deleted — press r to restore first")
            else:
                nxt = "BLOCKED" if user["status"] == "ACTIVE" else "ACTIVE"
                self.confirm = (
                    f"Set {user['name']} status {user['status']} → {nxt}?",
                    lambda: self.db_user_write(
                        'UPDATE "User" SET status=:\'s\'::"UserStatus", '
                        '"updatedAt"=now() WHERE id=:\'id\';',
                        {"s": nxt, "id": uid}, "user.status",
                        f"status={nxt}"))
        elif key == ord("t"):
            nxt = "CUSTOMER" if user["type"] == "ADMIN" else "ADMIN"
            if nxt == "ADMIN" and user["has_pw"] != "t":
                self.say("cannot promote: no passwordHash — create an admin "
                         "with n (password is hashed) instead", seconds=8)
            else:
                self.confirm = (
                    f"Change {user['name']} type {user['type']} → {nxt}?",
                    lambda: self.db_user_write(
                        'UPDATE "User" SET type=:\'t\'::"UserType", '
                        '"updatedAt"=now() WHERE id=:\'id\';',
                        {"t": nxt, "id": uid}, "user.type", f"type={nxt}"))
        elif key == ord("g"):
            def set_role(v):
                name = v.strip()
                if not name:
                    self.confirm = (
                        f"Clear role of {user['name']}?",
                        lambda: self.db_user_write(
                            'UPDATE "User" SET "roleId"=NULL, "updatedAt"=now() '
                            'WHERE id=:\'id\';', {"id": uid}, "user.role"))
                    return
                ok, rows, err = db_query(
                    'SELECT id FROM "Role" WHERE key=:\'r\';', {"r": name})
                if not ok or not rows:
                    self.say(f"role {name!r} not found", seconds=8)
                    return
                self.confirm = (
                    f"Set {user['name']} role → {name}?",
                    lambda rid=rows[0][0]: self.db_user_write(
                        'UPDATE "User" SET "roleId"=:\'r\', "updatedAt"=now() '
                        'WHERE id=:\'id\';', {"r": rid, "id": uid},
                        "user.role", f"role={name}"))
            self.db_prompt("Role name (empty clears):", set_role)
        elif key == ord("d"):
            if user["deleted"] != "-":
                self.say("already soft-deleted — D permanent, r restore")
            else:
                self.confirm = (
                    f"Soft-delete {user['name']} ({db_mask_mobile(user['mobile'])})? "
                    "Status DELETED, sessions revoked, restorable.",
                    lambda: self.db_user_write(
                        'BEGIN; UPDATE "RefreshToken" SET "revokedAt"=now() '
                        'WHERE "userId"=:\'id\' AND "revokedAt" IS NULL; '
                        'UPDATE "User" SET status=\'DELETED\', '
                        '"deletedAt"=now(), "updatedAt"=now() WHERE id=:\'id\'; '
                        'COMMIT;',
                        {"id": uid}, "user.soft_delete"))
        elif key == ord("r"):
            if user["deleted"] == "-":
                self.say("user is not deleted")
            else:
                self.confirm = (
                    f"Restore {user['name']} to ACTIVE?",
                    lambda: self.db_user_write(
                        'UPDATE "User" SET status=\'ACTIVE\', "deletedAt"=NULL, '
                        '"updatedAt"=now() WHERE id=:\'id\';',
                        {"id": uid}, "user.restore"))
        elif key == ord("D"):
            if user["deleted"] == "-":
                self.say("permanent delete needs soft-delete first (d)")
            else:
                refs = self.db_fk_refs("User")
                self.db_typed_confirm(
                    "DELETE",
                    f"PERMANENTLY delete {user['name']} "
                    f"({db_mask_mobile(user['mobile'])}). "
                    f"FK refs from: {', '.join(refs) or 'none'} "
                    "(rows there may block it).",
                    lambda: self.db_user_write(
                        'DELETE FROM "User" WHERE id=:\'id\';',
                        {"id": uid}, "user.delete_permanent"))
        else:
            return False
        return True

    # -- table / preset actions -------------------------------------------------
    def db_clear_table(self, table):
        if table in DB_PROTECTED_TABLES:
            self.say(f"{table} is protected (Prisma migrations)")
            return
        ok, rows, err = db_query(
            f"SELECT count(*) FROM {db_quote_ident(table)};")
        count = rows[0][0] if ok and rows else "?"
        refs = self.db_fk_refs(table)

        def do_clear():
            ok2, n, err2 = db_exec(
                f"DELETE FROM {db_quote_ident(table)};")
            if not ok2:
                return f"clear failed: {err2}"
            db_audit("table.clear", table, n)
            self.db_load_tables()
            if self.db_view == "rows":
                self.db_load_rows()
            return f"cleared {table}: {n} row(s) deleted"

        self.db_typed_confirm(
            table,
            f"Clear ALL {count} row(s) from {table}? "
            f"FK refs from: {', '.join(refs) or 'none'}.",
            do_clear)

    def db_run_preset(self, label, tables):
        if tables == ["__deleted_users__"]:
            ok, rows, err = db_query(
                'SELECT count(*) FROM "User" WHERE "deletedAt" IS NOT NULL;')
            count = rows[0][0] if ok and rows else "?"

            def purge():
                ok2, n, err2 = db_exec(
                    'DELETE FROM "User" WHERE "deletedAt" IS NOT NULL;')
                if not ok2:
                    return (f"purge blocked (FK dependencies): {err2} — "
                            "delete them one by one in users view (D)")
                db_audit("preset.purge_deleted_users", "User", n)
                self.db_refresh_users()
                return f"purged {n} soft-deleted user(s) permanently"

            self.db_typed_confirm(
                "DELETE",
                f"PERMANENTLY delete {count} soft-deleted user(s)? "
                "Orders/wallets referencing them will block this.",
                purge)
            return
        counts = []
        for t in tables:
            ok, rows, _ = db_query(
                f"SELECT count(*) FROM {db_quote_ident(t)};")
            counts.append(f"{t}={rows[0][0] if ok and rows else '?'}")

        def do_clear():
            sql = "BEGIN; " + " ".join(
                f"DELETE FROM {db_quote_ident(t)};" for t in tables) + " COMMIT;"
            ok2, n, err2 = db_exec(sql)
            if not ok2:
                return f"preset failed (rolled back): {err2}"
            db_audit("preset.clear", ",".join(tables), n)
            self.db_load_tables()
            return f"cleared {label}: {n} row(s) deleted"

        self.db_typed_confirm(
            "CLEAR",
            f"Batch clear {label} ({', '.join(counts)})?",
            do_clear)

    def db_delete_row(self):
        if not self.db_pk:
            self.say("table has no primary key — row delete unavailable, "
                     "use C to clear or psql")
            return
        if not self.db_rows:
            self.say("no row selected")
            return
        row = self.db_rows[self.db_index]
        col_pos = {c: i for i, (c, _t) in enumerate(self.db_columns)}
        where = " AND ".join(
            f"{db_quote_ident(c)}::text = :'pk{i}'"
            for i, c in enumerate(self.db_pk))
        variables = {f"pk{i}": row[col_pos[c]]
                     for i, c in enumerate(self.db_pk)}
        label = ", ".join(f"{c}={row[col_pos[c]][:24]}" for c in self.db_pk)

        def do_delete():
            ok, n, err = db_exec(
                f"DELETE FROM {db_quote_ident(self.db_table)} WHERE {where};",
                variables)
            if not ok:
                return f"delete failed: {err}"
            db_audit("row.delete", self.db_table, n)
            self.db_load_rows()
            self.db_load_tables()
            return f"deleted {n} row(s) from {self.db_table}"

        self.confirm = (f"Delete row {label} from {self.db_table}?", do_delete)

    def db_handle_key(self, key):
        view = self.db_view
        if key == ord("R"):
            self.db_loaded = False
            self.db_load_tables()
            if view == "users":
                self.db_load_users()
            elif view == "rows":
                self.db_load_rows()
            self.say("database view refreshed")
            return True
        if key == 27:  # Esc: back one level
            if view in ("rows", "users", "presets"):
                self.db_view = "tables"
                self.db_index = 0
            elif view == "detail":
                self.db_view = "rows"
            return True
        if view == "detail":
            if key in (curses.KEY_DOWN, ord("j")):
                self.scroll["DB"] = max(0, self.scroll["DB"] - 1)
            elif key in (curses.KEY_UP, ord("k")):
                self.scroll["DB"] += 1
            else:
                return False
            return True
        # selection movement shared by tables/users/rows/presets
        counts = {"tables": len(self.db_visible_tables()),
                  "users": len(self.db_visible_users()),
                  "rows": len(self.db_rows),
                  "presets": len(DB_CLEAR_PRESETS)}
        total = counts.get(view, 0)
        if key in (curses.KEY_UP, ord("k")):
            self.db_index = max(0, self.db_index - 1)
            return True
        if key in (curses.KEY_DOWN, ord("j")):
            self.db_index = min(max(0, total - 1), self.db_index + 1)
            return True
        if view == "tables":
            tables = self.db_visible_tables()
            if key in (10, 13, curses.KEY_ENTER) and tables:
                self.db_open_table(tables[self.db_index]["name"])
            elif key == ord("u"):
                self.db_load_users()
                self.db_view = "users"
                self.db_index = 0
            elif key == ord("P"):
                self.db_view = "presets"
                self.db_index = 0
            elif key == ord("C") and tables:
                self.db_clear_table(tables[self.db_index]["name"])
            else:
                return False
            return True
        if view == "users":
            return self.db_user_action(key)
        if view == "presets":
            if key in (10, 13, curses.KEY_ENTER):
                label, tables = DB_CLEAR_PRESETS[self.db_index]
                self.db_run_preset(label, tables)
                return True
            return False
        if view == "rows":
            if key in (10, 13, curses.KEY_ENTER) and self.db_rows:
                self.db_detail_row = self.db_rows[self.db_index]
                self.db_view = "detail"
                self.scroll["DB"] = 10 ** 9
            elif key == ord("d"):
                self.db_delete_row()
            elif key == ord("C"):
                self.db_clear_table(self.db_table)
            elif key == curses.KEY_NPAGE:
                if (self.db_page + 1) * 50 < self.db_row_total:
                    self.db_page += 1
                    self.db_index = 0
                    self.db_load_rows()
            elif key == curses.KEY_PPAGE:
                if self.db_page > 0:
                    self.db_page -= 1
                    self.db_index = 0
                    self.db_load_rows()
            elif key == ord("l"):
                self.db_col_offset = min(
                    max(0, len(self.db_columns) - 1), self.db_col_offset + 3)
            elif key == ord("h"):
                self.db_col_offset = max(0, self.db_col_offset - 3)
            else:
                return False
            return True
        return False

    # -- content per tab ----------------------------------------------------
    def tab_lines(self):
        """Segment lines for every tab except Overview (drawn as cards)."""
        name = TABS[self.tab]
        if name in LOG_FILES:
            raw = tail_lines(LOG_FILES[name], 500)
            if self.filter_text:
                raw = [l for l in raw if self.filter_text.lower() in clean(l).lower()]
            lines = [(format_log_line(l, name), None) for l in raw]
            return lines or [([("(log is empty)", "dim")], None)]
        if name == "Docker":
            d = self.probes.snapshot()
            out = []
            if d.get("docker_error"):
                out.append(([(d["docker_error"], "red")], None))
            else:
                for svc, health in (d.get("docker") or {}).items():
                    ok = health in ("healthy", "running", "exited")
                    dot = "●" if ok else "○"
                    out.append(([(f"  {dot} ", "green" if ok else "red"),
                                 (f"{svc:<12} ", SERVICE_STYLES.get(svc, "cyan")),
                                 (health, "green" if ok else "red")], None))
                out.append(([("", "white")], None))
                out.append(([("--- container logs (postgres, redis, minio) ---", "cyan")], None))
                out.extend((format_docker_line(l), None)
                           for l in d.get("docker_logs") or [])
            return out
        if name == "Errors":
            raw = []
            for src_name, path in LOG_FILES.items():
                for l in tail_lines(path, 600):
                    if re.search(r"\b(WARN|WARNING|ERROR|FATAL|Unhandled|panic|failed)\b",
                                 clean(l), re.I):
                        raw.append((src_name, l))
            if self.filter_text:
                raw = [(s, l) for s, l in raw
                       if self.filter_text.lower() in clean(l).lower()]
            if not raw:
                return [([("(no warnings or errors in recent logs — nice)", "green")], None)]
            out = []
            for src_name, l in raw[-300:]:
                tag_style = "magenta" if src_name == "Backend" else "cyan"
                out.append(([(f"[{src_name}] ", tag_style)]
                            + format_log_line(l, src_name), None))
            return out
        if name == "OTP":
            return self.otp_lines()
        if name == "DB":
            return self.db_lines()
        # Help: headings cyan, key column orange.
        out = []
        for l in HELP_LINES:
            if l and not l.startswith(" "):
                out.append(([(l, "cyan")], None))
            elif l.startswith("  ") and l.strip():
                m = re.match(r"^(\s+\S+(?:\s/\s\S+)?)(\s{2,}.*)$", l)
                if m:
                    out.append(([(m.group(1), "orange"), (m.group(2), "white")], None))
                else:
                    out.append(([(l, "white")], None))
            else:
                out.append(([(l, "dim")], None))
        return out

    # -- drawing --------------------------------------------------------------
    # Style name -> color pair (initialized in main). Bold variants via "+b".
    PAIRS = {"green": 1, "red": 2, "yellow": 3, "cyan": 4, "magenta": 5,
             "blue": 6, "white": 7, "dim": 8, "orange": 9, "pink": 10,
             "teal": 11, "lime": 12, "purple": 13}
    TAB_STYLES = ["cyan", "magenta", "teal", "blue", "red", "orange", "lime", "purple"]

    def attr(self, style):
        if not style:
            return 0
        bold = style.endswith("+b")
        base = style[:-2] if bold else style
        a = curses.color_pair(self.PAIRS.get(base, 7))
        if bold or base in ("orange", "pink", "lime"):
            a |= curses.A_BOLD
        if base == "dim":
            a |= curses.A_DIM
        return a

    def put(self, y, x, text, style="white", max_x=None):
        height, width = self.scr.getmaxyx()
        if y < 0 or y >= height or x >= width:
            return x
        limit = width - 1 if max_x is None else min(max_x, width - 1)
        if x >= limit:
            return x
        text = text[:max(0, limit - x)]
        try:
            self.scr.addstr(y, x, text, self.attr(style))
        except curses.error:
            pass
        return x + len(text)

    def put_segments(self, y, x, segments, max_x=None, selected=False):
        for text, style in segments:
            if selected:
                # Selected row: reverse video across the whole line.
                height, width = self.scr.getmaxyx()
                limit = width - 1 if max_x is None else min(max_x, width - 1)
                chunk = text[:max(0, limit - x)]
                try:
                    self.scr.addstr(y, x, chunk,
                                    curses.A_REVERSE | curses.A_BOLD)
                except curses.error:
                    pass
                x += len(chunk)
            else:
                x = self.put(y, x, text, style, max_x)
        return x

    def draw_card(self, x, y, w, h, title, style="cyan"):
        """Rounded-border card; returns (inner_x, inner_y, inner_w, inner_h)."""
        if w < 8 or h < 3:
            return x + 2, y + 1, max(0, w - 4), max(0, h - 2)
        a = self.attr(style)
        scr = self.scr
        try:
            scr.addstr(y, x, "╭" + "─" * (w - 2) + "╮", a)
            scr.addstr(y + h - 1, x, "╰" + "─" * (w - 2) + "╯", a)
            for row in range(y + 1, y + h - 1):
                scr.addstr(row, x, "│", a)
                scr.addstr(row, x + w - 1, "│", a)
        except curses.error:
            pass
        self.put(y, x + 2, f" {title} ", style + "+b", x + w - 1)
        return x + 2, y + 1, w - 4, h - 2

    def draw_otp_ring(self, cx, cy, rx, ry, fraction, style):
        """Countdown ring: filled arc = time remaining, dim arc = elapsed."""
        import math
        steps = 48
        for i in range(steps):
            angle = -math.pi / 2 + (i / steps) * 2 * math.pi
            px = int(round(cx + rx * math.cos(angle)))
            py = int(round(cy + ry * math.sin(angle)))
            filled = (i / steps) < fraction
            self.put(py, px, "●" if filled else "·",
                     style if filled else "dim")

    def draw_overview(self, top, body_h, width):
        d = self.probes.snapshot()
        state = read_state()
        fe_ok, fe_code, fe_ms, _ = d["frontend_http"]
        be_ok, be_code, be_ms, _ = d["backend_http"]
        ready = d.get("ready") or {}
        docker = d.get("docker") or {}

        # Layout: two columns when wide, stacked when narrow.
        wide = width >= 96
        left_w = int(width * 0.54) if wide else width
        right_x = left_w + 1 if wide else 0
        right_w = width - right_x if wide else width

        # --- Services card ---
        svc_h = 9 if wide else 8
        ix, iy, iw, _ = self.draw_card(0, top, left_w, svc_h, "Services", "cyan")
        rows = [
            ("Frontend", fe_ok,
             f"localhost:3000 · HTTP {fe_code} · {fe_ms}ms" if fe_code else "localhost:3000 · no answer"),
            ("Backend", be_ok,
             f"localhost:3001 · HTTP {be_code} · {be_ms}ms" if be_code else "localhost:3001 · no answer"),
        ]
        if ready:
            bits = " · ".join(f"{k}={'✓' if v is True else v}"
                               for k, v in ready.items() if k != "status")
            rows.append(("Readiness", be_ok, bits))
        if d.get("docker_error"):
            rows.append(("Docker", False, "not accessible (run as ru-bic)"))
        else:
            for svc in ("postgres", "redis", "minio"):
                health = docker.get(svc, "missing")
                rows.append((svc.capitalize(), health in ("healthy", "running"), health))
        for i, (label, ok, detail) in enumerate(rows[:svc_h - 2]):
            y = iy + i
            self.put(y, ix, "● " if ok else "○ ", "green" if ok else "red", ix + iw)
            self.put(y, ix + 2, f"{label:<11}", "white+b", ix + iw)
            self.put(y, ix + 13, detail, "green" if ok else "red", ix + iw)

        # --- OTP card with countdown ring ---
        otp_y = top if wide else top + svc_h
        otp_h = 17 if wide else 15
        otp_h = min(otp_h, top + body_h - otp_y)
        if otp_h >= 9:
            ix, iy, iw, ih = self.draw_card(right_x, otp_y, right_w, otp_h,
                                            "OTP code", "orange")
            entries = parse_otps(limit=20)
            ttl = otp_ttl_seconds()
            now = time.time()
            active = [e for e in entries
                      if otp_status(e, entries, ttl, now) == "active"]
            entry = active[0] if active else (entries[0] if entries else None)
            cx = right_x + right_w // 2
            cy = iy + ih // 2
            rx = max(8, min(15, right_w // 3))
            ry = max(3, ih // 2 - 1)
            if entry is None:
                self.draw_otp_ring(cx, cy, rx, ry, 0.0, "dim")
                self.put(cy, cx - 5, "no code yet", "dim", right_x + right_w - 1)
                self.put(cy + ry + 1, ix, "Request one from the login page;",
                         "dim", ix + iw)
                self.put(cy + ry + 2, ix, "it appears here with its countdown.",
                         "dim", ix + iw)
            else:
                left = entry["ts"] + ttl - now
                fraction = max(0.0, min(1.0, left / ttl)) if ttl else 0.0
                status = otp_status(entry, entries, ttl, now)
                ring_style = ("green" if fraction > 0.5 else
                              "yellow" if fraction > 0.25 else "red")
                if status != "active":
                    ring_style = "dim"
                self.draw_otp_ring(cx, cy, rx, ry, fraction, ring_style)
                code = "******" if self.otp_masked else entry["code"]
                spaced = " ".join(code)
                self.put(cy - 1, cx - len(spaced) // 2, spaced,
                         "white+b", right_x + right_w - 1)
                label = (f"{int(left)}s left" if status == "active"
                         else status)
                self.put(cy, cx - len(label) // 2, label,
                         ring_style, right_x + right_w - 1)
                who = f"{entry['mobile']} · {entry['purpose']}"
                self.put(cy + 1, cx - len(who) // 2, who,
                         "cyan", right_x + right_w - 1)
                hint = "tab 6: copy · resend · invalidate"
                self.put(otp_y + otp_h - 2, cx - len(hint) // 2, hint,
                         "dim", right_x + right_w - 1)

        if not wide:
            return

        # --- Processes + Project cards (left column, under Services) ---
        y = top + svc_h
        proc_h = 5
        if y + proc_h <= top + body_h:
            ix, iy, iw, _ = self.draw_card(0, y, left_w, proc_h, "Processes", "magenta")
            for i, name in enumerate(("backend", "frontend")):
                pid = read_pid(name)
                info = proc_info(pid)
                if pid_alive(pid):
                    rss = f" · RSS {info['rss_mb']:.0f} MB" if info["rss_mb"] else ""
                    self.put(iy + i, ix, "● ", "green", ix + iw)
                    self.put(iy + i, ix + 2, f"{name:<9}", "white+b", ix + iw)
                    self.put(iy + i, ix + 11,
                             f"pid {pid} · up {fmt_duration(info['uptime_s'])}{rss}",
                             "white", ix + iw)
                else:
                    self.put(iy + i, ix, "○ ", "red", ix + iw)
                    self.put(iy + i, ix + 2, f"{name:<9}", "white+b", ix + iw)
                    self.put(iy + i, ix + 11, "not running", "red", ix + iw)
            y += proc_h

        proj_h = 6
        if y + proj_h <= top + body_h:
            ix, iy, iw, _ = self.draw_card(0, y, left_w, proj_h, "Project", "purple")
            api_mode = env_value(FRONTEND / ".env.local", "NEXT_PUBLIC_API_MODE") or "?"
            node_env = env_value(BACKEND / ".env", "NODE_ENV") or "?"
            git = d.get("git") or {}
            lines = [
                [("mode ", "dim"), (state["mode"], "lime"),
                 (" · API ", "dim"), (api_mode, "cyan"),
                 (" · NODE_ENV ", "dim"), (node_env, "yellow")],
                ([("git ", "dim"), (git.get("branch", "?"), "teal"),
                  (f" · {git.get('dirty', 0)} dirty", "white")]
                 if git.get("monorepo") else
                 [("frontend git ", "dim"), (git.get("branch", "?"), "teal"),
                  (f" · {git.get('dirty', 0)} dirty", "white")]),
                ([("monorepo ", "dim"),
                  (f"front {git.get('dirty_frontend', 0)} · back {git.get('dirty_backend', 0)} · root {git.get('dirty_root', 0)}", "white")]
                 if git.get("monorepo") else
                 [("backend git ", "dim"), ("none yet", "yellow"),
                  (" (open follow-up)", "dim")]),
                [("probes ", "dim"), (d.get("updated") or "-", "white"),
                 (" · refresh 2s", "dim")],
            ]
            for i, segs in enumerate(lines[:proj_h - 2]):
                self.put_segments(iy + i, ix, segs, ix + iw)
            y += proj_h

        # --- URLs + errors card (right column, under OTP) ---
        y = top + otp_h
        url_h = top + body_h - y
        if url_h >= 5:
            ix, iy, iw, ih = self.draw_card(right_x, y, right_w, url_h,
                                            "URLs & errors", "teal")
            err_count = 0
            for path in LOG_FILES.values():
                for l in tail_lines(path, 400):
                    if re.search(r"\b(ERROR|FATAL|Unhandled|panic)\b", clean(l)):
                        err_count += 1
            rows = [(label, url, "cyan") for label, url in URLS.items()]
            for i, (label, url, style) in enumerate(rows[:max(0, ih - 1)]):
                self.put(iy + i, ix, f"{label:<12}", "dim", ix + iw)
                self.put(iy + i, ix + 12, url, style, ix + iw)
            if ih >= 2:
                self.put(iy + ih - 1, ix, "errors in recent logs: ", "dim", ix + iw)
                self.put(iy + ih - 1, ix + 23, str(err_count),
                         "green" if err_count == 0 else "red", ix + iw)

    def draw(self):
        scr = self.scr
        height, width = scr.getmaxyx()
        scr.erase()
        if height < 8 or width < 40:
            scr.addstr(0, 0, "Terminal too small for the dashboard.")
            scr.refresh()
            return

        # Header: title + colored tabs
        title = " ◆ Almas Akhavan "
        self.put(0, 0, title, "orange")
        x = len(title) + 1
        for i, name in enumerate(TABS):
            label = f" {i + 1}:{name} "
            if x + len(label) >= width:
                break
            style = self.TAB_STYLES[i % len(self.TAB_STYLES)]
            if i == self.tab:
                try:
                    scr.addstr(0, x, label,
                               self.attr(style) | curses.A_REVERSE | curses.A_BOLD)
                except curses.error:
                    pass
            else:
                self.put(0, x, label, style)
            x += len(label) + 1
        clock = time.strftime("%H:%M:%S")
        if width > len(clock) + 2:
            self.put(0, width - len(clock) - 1, clock, "dim")
        scr.hline(1, 0, curses.ACS_HLINE, width)

        # Body
        body_h = height - 4
        name = TABS[self.tab]
        if name == "Overview":
            self.draw_overview(2, body_h, width)
        else:
            lines = self.tab_lines()
            scroll = self.scroll[name]
            if self.follow and name in ("Backend", "Frontend", "Docker", "Errors"):
                scroll = 0
            max_scroll = max(0, len(lines) - body_h)
            scroll = min(scroll, max_scroll)
            self.scroll[name] = scroll
            if name in ("OTP", "Help", "DB"):
                start = 0
                if name == "OTP":
                    sel_row = self.otp_index + 4
                    if sel_row >= body_h:
                        start = sel_row - body_h + 1
                elif name == "DB" and self.db_view != "detail":
                    if self.db_sel_row >= body_h:
                        start = self.db_sel_row - body_h + 1
                elif name == "DB":  # detail: scroll from top
                    max_scroll = max(0, len(lines) - body_h)
                    start = max(0, max_scroll - min(scroll, max_scroll))
                end = start + body_h
            else:
                end = len(lines) - scroll
                start = max(0, end - body_h)
            for row, (segments, flag) in enumerate(lines[start:end]):
                self.put_segments(2 + row, 0, segments, width - 1,
                                  selected=(flag == "selected"))

        # Footer
        scr.hline(height - 2, 0, curses.ACS_HLINE, width)
        if self.prompt:
            shown = "•" * len(self.prompt["buffer"]) if self.prompt["masked"] \
                else self.prompt["buffer"]
            self.put(height - 1, 0,
                     f" {self.prompt['label']} {shown}_   (Enter ok · Esc cancel)",
                     "yellow")
        elif self.filtering:
            footer = f" filter: {self.filter_buffer}_   (Enter apply · Esc cancel)"
            self.put(height - 1, 0, footer, "yellow")
        elif self.confirm:
            self.put(height - 1, 0, f" {self.confirm[0]}  ", "yellow")
            self.put(height - 1, len(self.confirm[0]) + 3, "[y/n]", "red")
        elif self.message and time.time() < self.message_until:
            self.put(height - 1, 0, f" {self.message}", "lime")
        else:
            if name == "DB":
                keys = [(" q", "orange"), (" close · ", "dim"),
                        ("↑↓", "orange"), (" select · ", "dim"),
                        ("Enter", "orange"), (" open · ", "dim"),
                        ("u", "orange"), (" users · ", "dim"),
                        ("P", "orange"), (" presets · ", "dim"),
                        ("C", "orange"), (" clear · ", "dim"),
                        ("R", "orange"), (" refresh · ", "dim"),
                        ("Esc", "orange"), (" back", "dim")]
            elif name == "OTP":
                keys = [(" q", "orange"), (" close · ", "dim"),
                        ("↑↓", "orange"), (" select · ", "dim"),
                        ("c", "orange"), (" copy · ", "dim"),
                        ("m", "orange"), (" mask · ", "dim"),
                        ("r", "orange"), (" request fresh · ", "dim"),
                        ("i", "orange"), (" invalidate · ", "dim"),
                        ("l/L", "orange"), (" reset limits · ", "dim"),
                        ("x/X", "orange"), (" hide · ", "dim"),
                        ("e", "orange"), (" expired on/off", "dim")]
            else:
                follow = "follow:on" if self.follow else "follow:off"
                filt = f" filter:{self.filter_text}" if self.filter_text else ""
                keys = [(" q", "orange"), (" close · ", "dim"),
                        ("1-8", "orange"), (" tabs · ", "dim"),
                        ("↑↓", "orange"), (" scroll · ", "dim"),
                        ("F", "orange"), (f" {follow} · ", "dim"),
                        ("/", "orange"), (f" filter{filt} · ", "dim"),
                        ("b/f", "orange"), (" restart · ", "dim"),
                        ("o/a/d", "orange"), (" open · ", "dim"),
                        ("S", "orange"), (" stop · ", "dim"),
                        ("D", "orange"), (" docker down", "dim")]
            self.put_segments(height - 1, 0, keys, width - 1)
        scr.refresh()

    def say(self, msg, seconds=5):
        self.message = msg
        self.message_until = time.time() + seconds

    # -- input ----------------------------------------------------------------
    def handle_key(self, key):
        name = TABS[self.tab]

        if self.prompt:
            if key in (10, 13, curses.KEY_ENTER):
                prompt, self.prompt = self.prompt, None
                prompt["callback"](prompt["buffer"])
            elif key == 27:
                self.prompt = None
                self.say("cancelled")
            elif key in (curses.KEY_BACKSPACE, 127, 8):
                self.prompt["buffer"] = self.prompt["buffer"][:-1]
            elif isinstance(key, str) and len(key) == 1 and key.isprintable():
                self.prompt["buffer"] += key
            elif isinstance(key, int) and 32 <= key < 127:
                self.prompt["buffer"] += chr(key)
            return True

        if self.filtering:
            if key in (10, 13, curses.KEY_ENTER):
                self.filter_text = self.filter_buffer
                self.filtering = False
                self.scroll[name] = 0
            elif key == 27:
                self.filtering = False
            elif key in (curses.KEY_BACKSPACE, 127, 8):
                self.filter_buffer = self.filter_buffer[:-1]
            elif isinstance(key, str) and len(key) == 1 and key.isprintable():
                self.filter_buffer += key
            elif isinstance(key, int) and 32 <= key < 127:
                self.filter_buffer += chr(key)
            return True

        if self.confirm:
            prompt, action = self.confirm
            self.confirm = None
            if key in (ord("y"), ord("Y")):
                self.say(action(), seconds=8)
            else:
                self.say("cancelled")
            return True

        if key in (ord("q"), ord("Q")):
            return False
        if ord("1") <= key <= ord("8"):
            self.tab = key - ord("1")
        elif key == 9:                      # Tab
            self.tab = (self.tab + 1) % len(TABS)
        elif key == curses.KEY_BTAB:        # Shift-Tab
            self.tab = (self.tab - 1) % len(TABS)
        elif name == "DB" and key != ord("/") and self.db_handle_key(key):
            pass
        elif name == "OTP" and key in (curses.KEY_UP, ord("k")):
            self.otp_index = max(0, self.otp_index - 1)
        elif name == "OTP" and key in (curses.KEY_DOWN, ord("j")):
            self.otp_index += 1
            self.otp_entries()              # clamps the index
        elif name == "OTP" and key in (ord("c"), 10, 13, curses.KEY_ENTER):
            entry = self.selected_otp()
            self.say(self.copy_code(entry["code"]) if entry else "no OTP selected", seconds=6)
        elif name == "OTP" and key == ord("m"):
            self.otp_masked = not self.otp_masked
            self.say("codes masked" if self.otp_masked else "codes visible")
        elif name == "OTP" and key == ord("e"):
            self.otp_show_expired = not self.otp_show_expired
            self.otp_index = 0
            self.say("expired codes shown" if self.otp_show_expired else "expired codes hidden")
        elif name == "OTP" and key == ord("x"):
            entry = self.selected_otp()
            if entry:
                self.otp_hidden.add((round(entry["ts"]), entry["mobile"], entry["code"]))
                self.say(f"hid code for {entry['mobile']} (view only, code still valid)")
            else:
                self.say("no OTP selected")
        elif name == "OTP" and key == ord("X"):
            hidden = 0
            for e in self.otp_entries():
                if e["status"] == "expired":
                    self.otp_hidden.add((round(e["ts"]), e["mobile"], e["code"]))
                    hidden += 1
            self.otp_index = 0
            self.say(f"hid {hidden} expired code(s) from view")
        elif name == "OTP" and key == ord("r"):
            entry = self.selected_otp()
            if entry:
                self.confirm = (
                    f"Request a fresh customer OTP for {entry['mobile']}?",
                    lambda e=entry: self.request_fresh_otp(e),
                )
            else:
                self.say("no OTP selected")
        elif name == "OTP" and key == ord("l"):
            entry = self.selected_otp()
            if entry:
                self.confirm = (
                    f"Reset OTP send limits for {entry['mobile']}? "
                    "(deletes its code rows; active code dies)",
                    lambda e=entry: self.reset_otp_limits(e),
                )
            else:
                self.say("no OTP selected")
        elif name == "OTP" and key == ord("L"):
            self.confirm = (
                "Reset OTP send limits for EVERYONE (last 24h)? "
                "(active codes die)",
                lambda: self.reset_otp_limits(None),
            )
        elif name == "OTP" and key == ord("i"):
            entry = self.selected_otp()
            if entry:
                self.confirm = (
                    f"Invalidate active OTP code(s) for {entry['mobile']} in the database?",
                    lambda e=entry: self.invalidate_otp(e),
                )
            else:
                self.say("no OTP selected")
        elif key in (curses.KEY_UP, ord("k")):
            self.scroll[name] += 1
            self.follow = False
        elif key in (curses.KEY_DOWN, ord("j")):
            self.scroll[name] = max(0, self.scroll[name] - 1)
        elif key == curses.KEY_PPAGE:
            self.scroll[name] += 20
            self.follow = False
        elif key == curses.KEY_NPAGE:
            self.scroll[name] = max(0, self.scroll[name] - 20)
        elif key == ord("g"):
            self.scroll[name] = 10 ** 9
            self.follow = False
        elif key == ord("G"):
            self.scroll[name] = 0
            self.follow = True
        elif key in (ord("F"), ord("f")) and name in ("Backend", "Frontend", "Docker", "Errors") and key == ord("F"):
            self.follow = not self.follow
            if self.follow:
                self.scroll[name] = 0
        elif key == ord("/"):
            self.filtering = True
            self.filter_buffer = self.filter_text
        elif key == ord("b"):
            self.say("restarting backend…")
            self.draw()
            self.say(restart_server("backend"), seconds=8)
        elif key == ord("f"):
            self.say("restarting frontend…")
            self.draw()
            self.say(restart_server("frontend"), seconds=8)
        elif key == ord("o"):
            self._open(URLS["storefront"])
        elif key == ord("a"):
            self._open(URLS["admin"])
        elif key == ord("d"):
            self._open(URLS["api docs"])
        elif key == ord("S"):
            self.confirm = (
                "Stop backend + frontend? (Docker keeps running)",
                lambda: f"{stop_server('frontend')}; {stop_server('backend')}",
            )
        elif key == ord("D"):
            self.confirm = (
                "docker compose down? (data volumes are kept)",
                self._docker_down,
            )
        return True

    def _open(self, url):
        rc, _ = run(["xdg-open", url], timeout=5)
        self.say(f"opened {url}" if rc == 0 else f"could not open browser for {url}")

    def _docker_down(self):
        rc, out = run(["docker", "compose", "down"], cwd=BACKEND, timeout=60)
        return "docker infra stopped (data kept)" if rc == 0 else f"docker down failed: {out.strip()[-80:]}"

    def run(self):
        curses.curs_set(0)
        self.scr.timeout(250)   # smooth OTP countdown ring
        # Ctrl+C closes the dashboard only, never the stack.
        signal.signal(signal.SIGINT, lambda *_: sys.exit(0))
        while True:
            self.draw()
            try:
                key = self.scr.get_wch()
            except KeyboardInterrupt:
                return
            except curses.error:
                key = -1
            if isinstance(key, str) and len(key) == 1 and not self.prompt \
                    and not self.filtering:
                key = ord(key) if ord(key) < 128 else -1
            if key == -1:
                continue
            if not self.handle_key(key):
                return


def main():
    probes = Probes()
    if "--snapshot" in sys.argv:
        probes._probe_http()    # one synchronous round for the text view
        probes._probe_docker()
        probes._probe_git()
        with probes.lock:
            probes.data["updated"] = time.strftime("%H:%M:%S")
        for text, _ok in overview_lines(probes):
            print(text)
        return

    probes.start()
    try:
        def _main(stdscr):
            curses.start_color()
            curses.use_default_colors()
            # 256-color palette when available, basic ANSI otherwise.
            # Pair numbers match Dashboard.PAIRS.
            if curses.COLORS >= 256:
                palette = [118, 203, 220, 81, 213, 75, 255,
                           244, 208, 219, 43, 154, 141]
            else:
                palette = [curses.COLOR_GREEN, curses.COLOR_RED,
                           curses.COLOR_YELLOW, curses.COLOR_CYAN,
                           curses.COLOR_MAGENTA, curses.COLOR_BLUE,
                           curses.COLOR_WHITE, curses.COLOR_WHITE,
                           curses.COLOR_YELLOW, curses.COLOR_MAGENTA,
                           curses.COLOR_CYAN, curses.COLOR_GREEN,
                           curses.COLOR_MAGENTA]
            for i, fg in enumerate(palette, start=1):
                curses.init_pair(i, fg, -1)
            Dashboard(stdscr, probes).run()

        curses.wrapper(_main)
    finally:
        probes.stop()


if __name__ == "__main__":
    main()
