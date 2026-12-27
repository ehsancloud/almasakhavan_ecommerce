# Deep Test C — POS / Frontend Sweep / Integrity (Almas Akhavan, RubikPC)

Date: 2026-12-20 (Asia/Tehran). Branch `muse/live-api@01a0512`, backend :3001, frontend :3000. Test-only, no code fixes. Throwaway data tagged `DEEPTEST-C`, cleaned up (see Leftovers). Every check logged to `setup.log` as `[deep-test][C]` (format changed mid-run per instruction; later lines use `[ISO+03:30] [deep-test][C][check-id] PASS|FAIL ... expected= got= status=`).

## Summary counts

| Area | Result |
|---|---|
| POS API suite (first pass) | 46 PASS / 28 FAIL of 74 — 21 of the FAILs were one cascade (DELETE empty-JSON-body 400, below) + balance/stock expectations downstream of it; resolved in cleanup pass |
| POS cleanup/re-verify pass | 18/18 PASS (genuine pos@ login + OTP, proper DELETEs) |
| Frontend route sweep | 88/88 routes HTTP 200, no 500/404; Persian strings present on 5/5 key pages |
| Backend `npm test` | 46/46 PASS (3 files: domain 24, integration 14, e2e 8) |
| Frontend `npm run lint` / `tsc --noEmit` | both exit 0, no output |
| DB integrity | all checks 0 mismatches/orphans (6 orders at final run) |

## Auth note (environment, not a product bug per se)

Admin OTP login was rate-limited for most of the run by parallel test tracks sharing localhost: OTP caps are 5/hour + 10/day per mobile and 20/hour per IP (`auth.service.ts requestOtp`). `admin@` hit 14 ADMIN_LOGIN codes/day (daily cap), IP hit exactly 20/hour. Genuine login as `pos@almasakhavan.ir` (POS_MANAGER, same seed password from `backend/.env`, read programmatically, never printed) succeeded at 22:46 and again 23:10 after the IP window freed; OTP read from `backend.log` programmatically, never printed/logged. First POS pass ran before that window freed. Implication: parallel agents / shared NAT can lock out admin OTP login for hours — worth knowing operationally.

## POS coverage (all via API, DEEPTEST-C data)

- Dashboard: `GET /pos/dashboard` and `/in-store/dashboard` 200 with accountStatus/activeCustomers/pendingCheques/todaySales/upcomingCheques etc.
- Parties: create CUSTOMER + SUPPLIER 201, list+search `q=DEEPTEST-C` matched 2, get, PATCH update, balance endpoint initial 0/SETTLED.
- Sales invoice: create CREDIT qty2 @10,000 → F-1003 payable 20,000 UNPAID; stock 50→48; party balance +20,000 DEBTOR; get OK. Settle 5,000 CASH → paidAmount 5,000, payment doc created, balance 15,000. Cancel (DELETE, proper headers in cleanup pass) → CANCELED, stock 50→52 at that point (see net-zero below).
- Purchase: create RECEIVED qty2 @8,000 → P-203 total 16,000, inventoryApplied=true, supplier balance −16,000 CREDITOR; get OK; delete → stock/balance reversed.
- Stock net zero: variant baseline 50 → sales −2 → purchase +2 → sales-cancel +2 → purchase-delete −2 → final 50. Verified at each step in cleanup pass.
- Cheques: create RECEIVED 7,000 due +2d → appears in `/pos/cheques/upcoming?days=30` and list search; transition CLEARED (paid) → balance −7,000 relative; transition BOUNCED after CLEARED → ledger reversed. Second ISSUED cheque: PENDING→UNPAID→BOUNCED OK; invalid BOUNCED→PENDING rejected 409 `INVALID_CHEQUE_TRANSITION`.
- Payment docs: RECEIPT_FROM_CUSTOMER 3,000 (R-306) and PAYMENT_TO_SUPPLIER 4,000 (R-307) created, listed, balances moved correctly; cancel (DELETE) reversed both.
- Ledger/balances: party history entries with running `balanceAfter`; reports `balances` listed both test parties; reports sales/purchases/cheques/payments all 200.
- Wholesale: public `POST /wholesale-requests` 201 NEW → list `q=DEEPTEST-C` → PATCH status CONTACTED → convert → party created, lead CONVERTED.
- Inventory: list 25 variants; `?lowStock=true` returned 2 variants stock=3,3 (all ≤5).
- Aliases: `/in-store/parties`, `/in-store/inventory`, `/in-store/dashboard` 200.

## Failures / findings (with evidence)

1. **POS settings inaccessible to POS_MANAGER (403).** `GET/PATCH /pos/settings` as pos@ (POS_MANAGER) → 403. Root cause in DB: POS_MANAGER role permissions lack `pos.settings.write`, and even the GET settings route requires `pos.settings.write` (`pos.controller.ts` posSettings). Only SUPER_ADMIN has it. So the in-store settings page is unusable for the POS manager role; settings get/update could not be tested as POS_MANAGER, and SUPER_ADMIN login was OTP-capped (above). **Untestable this run** beyond the 403 evidence.
2. **Canceling a partially-settled sales invoice does not reverse the settle payment doc.** After settle 5,000 then invoice cancel, customer balance was −5,000 (settle credit remains, payment doc still RECORDED) until the payment doc was manually canceled, then 0. `cancelSalesInvoice` reverses SALES_INVOICE + SALES_INVOICE_PAYMENT ledger refs but not PAYMENT_DOC docs created by `settleInvoice`. Money-wise the customer keeps a 5,000 credit — may be intended (refund owed) but nothing flags it; invoice shows CANCELED while its payment doc stays live.
3. **DELETE with `Content-Type: application/json` and empty body → 400 INTERNAL_ERROR** `"Body cannot be empty when content-type is set to 'application/json'"` on every DELETE endpoint (sales-invoices, purchases, payment-docs, cheques, parties, wholesale-leads). This was my harness's header choice; the frontend client (`src/api/client.ts`) only sets Content-Type when a body exists, so the UI is not affected. Still a backend robustness wart: error is INTERNAL_ERROR, not a clean 400 validation, and any API client that sets the header globally breaks all deletes.
4. **Unauthenticated admin/in-store/account routes return 200 shells, no server redirect.** All 88 routes returned 200 without auth, including `/admin/*`, `/in-store/*`, `/account/*`. Auth gating is client-side only at the HTTP layer (data APIs still require auth). Not a data leak by itself, but no SSR redirect to login.
5. **Reports cheques count=0** in the default 30-day window while test cheques existed — window is on dueDate (from=now−30d to=now), so future-due cheques are excluded. Arguably correct, surprising.
6. Auth rate-limit lockout described above (parallel tracks): admin OTP login 429 for ~45 min.

First-pass cascade accounting: 28 FAIL = auth 429 (1) + DELETE-400 cascade incl. downstream balance/stock/report expectations (21) + settings 403 (3) + ledger/balances final-zero expectations downstream of cascade (3, overlapping). Cleanup pass re-verified every cascaded item PASS with correct DELETE headers; remaining real findings are #1–#5 above.

## Frontend sweep

Enumerated `frontend/src/app/**/page.tsx`: **88 routes** (route groups stripped, dynamic segments sampled: product slug `tarom-hashemi`, blog slug `rice-cooking-tips`, reports slug `sales`, ids `1`, codes `10002`). Curl each on :3000 without auth: **88× 200, 0× 500/404/redirect**.
Persian content checks (status 200, strings found, Persian char count): `/` الماس/برنج (4402), `/products` برنج/محصول (810), `/blog` وبلاگ/برنج (4050), `/admin/login` ورود/مدیر (163), `/checkout/success` سفارش/موفق (1493).

## Backend tests / frontend checks

- Backend `npm test`: **46/46 PASS** (domain 24, integration 14, e2e 8), exit 0. Servers not rebuilt/restarted.
- Frontend `npm run lint`: exit 0. `npx tsc --noEmit`: exit 0.

## DB integrity (direct SQL, run 3×; final after cleanup)

- Orders: 6 total; `total = subtotal − discountTotal + shippingCost` mismatch **0**; subtotal vs Σ item lineTotals mismatch 0; item `lineTotal = unitPrice×qty` mismatch 0. Historical **#10002**: qty 2, subtotal 500,000, shipping 80,000, total 580,000 — internally consistent (the qty double-count is a checkout/cart bug, not arithmetic). Others: #10001 CANCELED 1,330,000; #10003/#10004 PAID 330,000; #10005 COMPLETED sub 330,000 disc 33,000 ship 10,000 total 307,000; #10006 CANCELED 210,000.
- Orphans: payments→order 0; orderItems→order/variant/product 0/0/0; ledger/cheque/paymentDoc→party 0/0/0. Payments 8 total, 4 PAID.
- Stock: negative stock 0; reserved>stock 0; 25 variants; stock vs last movement `balanceAfter` mismatch 0; stock vs Σ movement delta mismatch 0; variants without movements 0. Spot: DEEPTEST-B-792889-5KG stock 50, 5 movements, Σdelta 50 (includes my net-zero POS movements).
- POS totals: salesInvoice payable≠subtotal−discount 0; purchase total≠subtotal+shipping 0; sales/purchase item lineTotal mismatches 0.

## Cleanup & leftovers

Cleanup pass deleted/canceled everything DEEPTEST-C via API: payment docs R-306/R-307 + settle doc canceled, sales invoice F-1003 canceled, purchase P-203 deleted, cheques (2) deleted, wholesale lead deleted, parties (customer, supplier, converted) deleted; party list search `DEEPTEST-C` returns 0; balances 0 before deletion; stock back to baseline 50.
Leftovers by design (soft-delete/audit): DB rows remain with `deletedAt`/CANCELED status — parties 3, lead 1, cheques 2, canceled invoice + 3 canceled payment docs, deleted purchase, plus ledger/stock-movement/audit rows (net stock and balance zero). Sequence counters advanced (F-1003, P-203, R-306/307 consumed). OTP codes created for pos@ login attempts. Test scripts in `/tmp/deeptest_c*.py` on RubikPC.

## Untestable / not covered

- POS settings get/update success path (403 for POS_MANAGER; SUPER_ADMIN OTP daily-capped).
- Cheque remind SMS (would send via console adapter; skipped to avoid noise — endpoint exists).
- Browser-level POS UI interaction (API + route sweep only, per track scope).
- Invoice print HTML, report xlsx/print exports (not in scope list).
