# Almas Akhavan — Log Format Spec

Standard for every line agents append to `setup.log` (and any deep-test /
tooling log in this directory) from 2026-12-20 on. `watch.sh` colorizes this
format and stays backward-compatible with older lines. One event = one line.
No multi-line entries; put detail in a report file and reference its path.

## Standard line

```
[<ISO timestamp +03:30>] [deep-test][<area>][<check-id>] <PASS|FAIL|INFO|WARN> <what> expected=<...> got=<...> status=<http> <ms>
```

- Timestamp: ISO 8601 local time with offset, in square brackets:
  `[2026-12-20T23:15:00+03:30]`. Generate with
  `date +%Y-%m-%dT%H:%M:%S+03:30` on RubikPC. Never a bare time, never UTC
  without offset, never unbracketed.
- `[deep-test]`: stream tag. Other streams use their own first tag, e.g.
  `[log-format]`, `[setup]`, `[backend]`, `[frontend]` — same shape after it.
- `<area>`: single letter for the test area — `[A]`, `[B]`, `[C]`, `[D]`
  (watch.sh gives each its own color). Non-test streams use a short word
  instead, e.g. `[tooling]`.
- `<check-id>`: stable, kebab-case id for the check/step, e.g.
  `[auth-otp-verify]`, `[cart-merge]`, `[file-create]`. Reuse the same id on
  retest so lines grep together; add a run suffix only when needed
  (`[auth-otp-verify-r2]`).
- Level: exactly one of `PASS`, `FAIL`, `INFO`, `WARN` (uppercase).
  `PASS`/`FAIL` = a check with an expectation; `INFO` = progress/facts;
  `WARN` = non-fatal problem, retry, throttle wait, skipped-with-reason.
- `<what>`: short human description, no trailing period needed.
- `expected=<...>` / `got=<...>`: the assertion, always present on
  `PASS`/`FAIL`. Use `expected=-` / `got=-` when genuinely not applicable
  (pure INFO). Quote values containing spaces: `got="2 items"`. Keep values
  short; counts, codes, and ids beat payloads.
- `status=<http>`: HTTP status for API checks (`status=200`), `status=-`
  when no HTTP call was made, `status=0` for network failure/timeout.
- `<ms>`: wall-clock duration of the check/call as `<n>ms` (e.g. `142ms`),
  or `-` if not measured. Always the last token.

## Required line types

### Check (assertion result)

```
[2026-12-20T23:15:01+03:30] [deep-test][A][auth-otp-verify] PASS customer OTP verify returns session expected=200+token got=200+token status=200 142ms
[2026-12-20T23:15:02+03:30] [deep-test][B][cart-merge] FAIL guest cart merges on login expected=2-items got=1-item status=200 98ms
[2026-12-20T23:15:03+03:30] [deep-test][C][pos-login] WARN admin login throttled, backing off expected=login got=RATE_LIMITED status=429 65ms
```

### API call (every call, logged whether or not it is itself a check)

Method + path + status are mandatory; path without query secrets (see
Redaction). Log the call line before/with its check line.

```
[2026-12-20T23:15:01+03:30] [deep-test][A][api] INFO POST /api/v1/auth/otp/verify expected=- got=- status=200 142ms
[2026-12-20T23:15:04+03:30] [deep-test][D][api] INFO GET /api/v1/products?limit=20 expected=- got=- status=200 37ms
[2026-12-20T23:15:05+03:30] [deep-test][B][api] WARN DELETE /api/v1/admin/banners/cmxw7k3p expected=- got=- status=401 12ms
```

### File create / edit / delete (every file touched, its own line, diff stats)

Verb is `CREATE`, `EDIT`, or `DELETE`, then path (relative to
`/home/ru-bic/muse/almas-akhavan/` when inside it), then `+<added> -<removed>`
line counts. New file: `-0`; deleted file: `+0`. Add `bytes=<n>` when useful.

```
[2026-12-20T23:16:00+03:30] [log-format][tooling][file-create] INFO CREATE LOG-FORMAT.md +123 -0 expected=- got=created status=- -
[2026-12-20T23:16:20+03:30] [log-format][tooling][file-edit] INFO EDIT watch.sh +88 -24 expected=- got=edited status=- -
[2026-12-20T23:16:25+03:30] [deep-test][B][file-delete] INFO DELETE tmp/probe-banner.png +0 -0 expected=- got=deleted status=- -
```

### Command (every command run on RubikPC that matters: builds, tests, services)

Command as run (secrets redacted), exit code mandatory as `exit=<n>`.
`PASS` iff `exit=0` and output matched expectation; otherwise `FAIL`.

```
[2026-12-20T23:17:00+03:30] [deep-test][A][cmd] PASS npm run build exit=0 expected=exit-0 got=exit-0 status=- 4210ms
[2026-12-20T23:17:30+03:30] [deep-test][C][cmd] FAIL npm test -- auth exit=1 expected=exit-0 got=exit-1 status=- 8930ms
```

### Phase start / end (with running totals)

Phase boundaries are `INFO` lines whose `<what>` starts with
`PHASE-START` / `PHASE-END`. End lines carry running totals for the whole
run so far: `pass=<n> fail=<n> warn=<n> total=<n>`.

```
[2026-12-20T23:15:00+03:30] [deep-test][A][phase] INFO PHASE-START auth pass=0 fail=0 warn=0 total=0 expected=- got=- status=- -
[2026-12-20T23:20:00+03:30] [deep-test][A][phase] INFO PHASE-END auth pass=18 fail=2 warn=1 total=21 expected=- got=- status=- 300000ms
[2026-12-20T23:20:01+03:30] [deep-test][A][phase] INFO PHASE-START catalog pass=18 fail=2 warn=1 total=21 expected=- got=- status=- -
```

A final run summary is a `PHASE-END` for the last phase (or
`[summary]` area) with the grand totals — never a free-form paragraph.

## Redaction (hard rules)

- Never log secrets: no OTP codes, passwords, tokens (access/refresh/API),
  cookies, `Authorization` headers, connection strings, or `.env` values.
  Log that one was used, not its value: `got=token-issued`, `otp=sent`.
- IDs (user/product/order/banner/…) truncated to first 8 chars:
  `id=cmxw7k3p`, never the full cuid/uuid. In paths too:
  `/api/v1/admin/banners/cmxw7k3p`.
- Phone numbers / emails: mask all but last 2–4 chars if they must appear
  (`phone=***67`); prefer a label (`phone=test-customer`).
- Query strings: drop sensitive params entirely (`?token=…` → no query).

## Conventions

- Append only. Never rewrite, truncate, or reorder `setup.log`; concurrent
  agents append single lines (keep each line < ~500 chars so appends stay
  atomic in practice).
- Greppability: `grep '\[deep-test\]\[B\]' setup.log`,
  `grep ' FAIL ' setup.log`, `grep '\[cart-merge\]' setup.log` must work —
  that is why tags, level, and `key=value` tokens never change shape.
- Older lines (pre-spec: `2026-12-20 21:07:00 +0330 [tag] CREATE …`,
  unbracketed timestamps, `START`/`DONE`/`WAIT`) stay as history;
  `watch.sh` still colorizes them. New lines always use this spec.
- `watch.sh` colors: `PASS` green, `FAIL` red, `WARN` yellow, `INFO` dim,
  areas `[A]`/`[B]`/`[C]`/`[D]` distinct colors, timestamp dim.
  Preview with `./watch.sh --test` (prints samples, touches no log file).
