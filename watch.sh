#!/usr/bin/env bash
# Pretty live log viewer for the Almas Akhavan project.
# Usage: ./watch.sh [setup|backend|frontend|all] [lines]
#        ./watch.sh --test   # print colorized sample lines (no log file touched)
# Standard line format: see LOG-FORMAT.md. Older line shapes still colorize.
DIR="$(cd "$(dirname "$0")" && pwd)"

colorize() {
python3 -u -c '
import sys, re
R="\033[0m"; DIM="\033[2m"; B="\033[1m"
CY="\033[36m"; MG="\033[35m"; GR="\033[32m"; RD="\033[31m"; YL="\033[33m"; BL="\033[34m"; WH="\033[37m"
# Area tags get distinct bright colors; other tags keep legacy colors.
area_colors={"A":"\033[96m","B":"\033[95m","C":"\033[94m","D":"\033[93m"}
tag_colors={"backend":BL,"frontend":MG,"full-auth":CY,"live-wire":MG,"summary":GR,
            "setup":CY,"deep-test":WH,"log-format":CY,"tooling":CY}
level_style={"PASS":(GR+B,"✔"),"FAIL":(RD+B,"✘"),"WARN":(YL+B,"⚠"),"INFO":(DIM,"·"),
             "START":(CY+B,"▶"),"PHASE-START":(CY+B,"▶"),"DONE":(MG+B,"■"),
             "PHASE-END":(MG+B,"■"),"WAIT":(YL,"…")}
def tags_str(tags):
    out=[]
    for t in tags:
        c=area_colors.get(t) or tag_colors.get(t,CY)
        out.append(f"{c}{B}[{t}]{R}")
    return "".join(out)
def hl(msg, base=""):
    # Highlight status=NNN; dim expected=/got= tokens. base re-applied after resets.
    def sub(m):
        k,v=m.group(1),m.group(2)
        if k=="status" and v.isdigit():
            c=GR if v.startswith("2") else YL if v.startswith(("3","4")) else RD
            return f"{c}{B}status={v}{R}{base}"
        return f"{DIM}{k}={v}{R}{base}"
    return re.sub(r"\b(status|expected|got)=([^\s]+)", sub, msg)
def emit(ts, tags, rest):
    # rest may start with a level (standard) or PHASE-START/END inside INFO msg.
    m=re.match(r"^(PASS|FAIL|INFO|WARN|START|DONE|WAIT)\b\s*(.*)$", rest)
    if m:
        lvl,msg=m.groups()
        lc,icon=level_style[lvl]
        phase=re.match(r"^(PHASE-START|PHASE-END)\b", msg)
        if phase:
            lc,icon=level_style[phase.group(1)]
            msg=f"{B}{msg}{R}"
            print(f"{DIM}{ts}{R} {tags_str(tags)} {lc}{icon} {lvl}{R} {msg}")
            return
        verb=re.match(r"^(CREATE|EDIT|DELETE)\b", msg)
        if verb:
            icon={"CREATE":"＋","EDIT":"✎","DELETE":"－"}[verb.group(1)]
        base=RD if lvl=="FAIL" else YL if lvl=="WARN" else DIM if lvl=="INFO" else ""
        print(f"{DIM}{ts}{R} {tags_str(tags)} {lc}{icon} {lvl}{R} {base}{hl(msg,base)}{R}")
        return
    # Tagged line without a level: legacy keyword coloring.
    low=rest.lower(); icon="·"; mc=""
    if rest.startswith("CREATE "): icon="＋"; mc=GR
    elif rest.startswith("EDIT "): icon="✎"; mc=YL
    elif rest.startswith("DELETE "): icon="－"; mc=RD
    elif any(k in low for k in ["error","fail","denied","exit=1","exception"]): icon="✘"; mc=RD
    elif any(k in low for k in ["warn","waiting","retry","pending"]): icon="⚠"; mc=YL
    elif any(k in low for k in ["ok","passed","healthy","complete","exit=0","200","success","done","running"]): icon="✔"; mc=GR
    elif any(k in low for k in ["starting","install","build","cloning","transfer"]): icon="▶"; mc=CY
    print(f"{DIM}{ts}{R} {tags_str(tags)} {mc}{icon} {rest}{R}")
for line in sys.stdin:
    line=line.rstrip("\n")
    if line.startswith("==>"):
        print(f"\n{B}{MG}{line}{R}"); continue
    # Standard: [2026-12-20T23:15:00+03:30] [deep-test][A][check-id] PASS ...
    m=re.match(r"^\[(\d{4}-\d{2}-\d{2}T(\d{2}:\d{2}:\d{2})[+-]\d{2}:\d{2})\]\s+((?:\[[^\]]+\])+)\s+(.*)$", line)
    if m:
        emit(m.group(2), re.findall(r"\[([^\]]+)\]", m.group(3)), m.group(4)); continue
    # Transitional: 2026-12-20T22:46:35 [deep-test][C] PASS ... (no brackets/offset)
    m=re.match(r"^\d{4}-\d{2}-\d{2}T(\d{2}:\d{2}:\d{2})(?:[+-]\d{2}:\d{2})?\s+((?:\[[^\]]+\])+)\s+(.*)$", line)
    if m:
        emit(m.group(1), re.findall(r"\[([^\]]+)\]", m.group(2)), m.group(3)); continue
    # Legacy: 2026-12-20 21:07:00 +0330 [tag] CREATE ...
    m=re.match(r"^\d{4}-\d{2}-\d{2} (\d{2}:\d{2}:\d{2}) [+-]\d{4} \[([^\]]+)\] (.*)$", line)
    if m:
        emit(m.group(1), [m.group(2)], m.group(3)); continue
    low=line.lower()
    if "error" in low or "fail" in low: print(f"{RD}{line}{R}")
    elif "warn" in low: print(f"{YL}{line}{R}")
    else: print(line)
'
}

if [ "${1:-}" = "--test" ] || [ "${WATCH_TEST:-}" = "1" ]; then
  printf '\033[1;35mwatch.sh --test: sample lines only, no log file touched\033[0m\n'
  cat <<'SAMPLES' | colorize
[2026-12-20T23:15:00+03:30] [deep-test][A][phase] INFO PHASE-START auth pass=0 fail=0 warn=0 total=0 expected=- got=- status=- -
[2026-12-20T23:15:01+03:30] [deep-test][A][api] INFO POST /api/v1/auth/otp/verify expected=- got=- status=200 142ms
[2026-12-20T23:15:01+03:30] [deep-test][A][auth-otp-verify] PASS customer OTP verify returns session expected=200+token got=200+token status=200 142ms
[2026-12-20T23:15:02+03:30] [deep-test][B][cart-merge] FAIL guest cart merges on login expected=2-items got=1-item status=200 98ms
[2026-12-20T23:15:03+03:30] [deep-test][C][pos-login] WARN admin login throttled, backing off expected=login got=RATE_LIMITED status=429 65ms
[2026-12-20T23:15:04+03:30] [deep-test][D][api] INFO GET /api/v1/products?limit=20 expected=- got=- status=200 37ms
[2026-12-20T23:16:00+03:30] [log-format][tooling][file-create] INFO CREATE LOG-FORMAT.md +123 -0 expected=- got=created status=- -
[2026-12-20T23:16:20+03:30] [log-format][tooling][file-edit] INFO EDIT watch.sh +88 -24 expected=- got=edited status=- -
[2026-12-20T23:17:00+03:30] [deep-test][A][cmd] PASS npm run build exit=0 expected=exit-0 got=exit-0 status=- 4210ms
[2026-12-20T23:20:00+03:30] [deep-test][A][phase] INFO PHASE-END auth pass=18 fail=2 warn=1 total=21 expected=- got=- status=- 300000ms
2026-12-20T22:46:35 [deep-test][C] PASS auth.pos-otp-verify status=200
[2026-12-20T22:52:54+03:30] [deep-test][B][retest2] DONE retest pass=0/20
2026-12-20 21:07:00 +0330 [setup] CREATE backend/src/index.ts
2026-12-20 21:08:00 +0330 [backend] EDIT backend/.env.example
2026-12-20 21:09:00 +0330 [frontend] DELETE frontend/tmp.txt
2026-12-20 21:10:00 +0330 [setup] build complete exit=0 success
2026-12-20 21:11:00 +0330 [backend] error: connection denied
==> /home/ru-bic/muse/almas-akhavan/setup.log <==
plain warn line from a server log
plain error line from a server log
SAMPLES
  exit 0
fi

WHAT="${1:-setup}"
LINES="${2:-40}"
case "$WHAT" in
  setup)    FILES=("$DIR/setup.log") ;;
  backend)  FILES=("$DIR/backend.log") ;;
  frontend) FILES=("$DIR/frontend.log") ;;
  all)      FILES=("$DIR/setup.log" "$DIR/backend.log" "$DIR/frontend.log") ;;
  *) echo "usage: $0 [setup|backend|frontend|all] [lines] | $0 --test"; exit 1 ;;
esac
printf '\033[1;35m👀 watching %s — Ctrl+C to stop\033[0m\n' "${FILES[*]}"
tail -n "$LINES" -F "${FILES[@]}" 2>/dev/null | colorize
