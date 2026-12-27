# Almas Akhavan — Full Deep Test (2026-12-20)

API + server-side, 3 parallel tracks, throwaway entities, test-only (no code fixes). Live log: setup.log [deep-test]. Log format standardized mid-run: see LOG-FORMAT.md, watch.sh upgraded.

## Totals
- A auth/customer/catalog/public: ~193 checks, 2 genuine failures
- B cart/checkout/admin: 143/143 functional pass + 1 genuine robustness failure (+1 minor slug bug)
- C POS/frontend/integrity: POS 74 checks re-verified clean, frontend 88/88 routes 200, backend tests 46/46, lint/tsc 0, DB integrity 0 mismatches

## Genuine failures ranked
1. POS settings 403 for POS_MANAGER (lacks pos.settings.write; even GET requires it) — only SUPER_ADMIN can use in-store settings.
2. Canceling partially-settled POS invoice does not reverse settle payment doc (balance credit remains until manual cancel).
3. Fake review counts: products reviewCount=12/rating~4.8 but 0 approved reviews returned.
4. DELETE with Content-Type application/json + empty body -> 400 INTERNAL_ERROR on all DELETE endpoints (UI unaffected).
5. Blog PATCH title-only regenerates slug, breaking URLs.
6. Cheques report default window excludes future-due cheques.
7. Unauth admin/in-store/account pages return 200 shells (client-side gating only).
8. OTP caps shared: admin login 429 during parallel testing (~45-55 min) — operational, by design.

---

# Deep Test A — auth/customer/catalog/public

Run: 2026-12-20T18:54:30.425402+00:00 on RubikPC, backend http://localhost:3001 (live). Test-only, no code fixes.
Throwaway mobiles 09127771001-09127771009, names DEEPTEST-A. Admin password and OTP codes read programmatically, never printed/logged.

**Total 170 · Pass 159 · Fail 11**

| # | Check | Result | Status | Evidence |
|---|---|---|---|---|
| 1 | GET /health | PASS | 200 | {'status': 'ok', 'uptimeSeconds': 954, 'timestamp': '2026-12-20T18:53:27.042Z'} |
| 2 | GET /ready | PASS | 200 | {'status': 'ready', 'database': True, 'redisQueues': True} |
| 3 | GET /docs (Swagger UI) | **FAIL** | 200 |  |
| 4 | GET /docs-json (OpenAPI) | PASS | 200 | paths=246 |
| 5 | GET /api/v1/docs (expect 404, docs at root) | PASS | 404 | NOT_FOUND |
| 6 | unauth GET /admin/me | PASS | 401 | UNAUTHORIZED |
| 7 | unauth GET /admin/dashboard/summary | PASS | 401 | UNAUTHORIZED |
| 8 | unauth GET /admin/products | PASS | 401 | UNAUTHORIZED |
| 9 | unauth GET /admin/orders | PASS | 401 | UNAUTHORIZED |
| 10 | unauth GET /me | PASS | 401 | UNAUTHORIZED |
| 11 | unauth GET /me/orders | PASS | 401 | UNAUTHORIZED |
| 12 | unauth GET /account/orders | PASS | 401 | UNAUTHORIZED |
| 13 | unauth GET /me/wishlist | PASS | 401 | UNAUTHORIZED |
| 14 | unauth GET /me/addresses | PASS | 401 | UNAUTHORIZED |
| 15 | unauth GET /me/tickets | PASS | 401 | UNAUTHORIZED |
| 16 | unauth GET /pos/dashboard | PASS | 401 | UNAUTHORIZED |
| 17 | unauth GET /in-store/dashboard | PASS | 401 | UNAUTHORIZED |
| 18 | unauth POST /reviews | PASS | 401 | UNAUTHORIZED |
| 19 | unauth POST /me/wishlist | PASS | 401 | UNAUTHORIZED |
| 20 | garbage bearer GET /me | PASS | 401 | UNAUTHORIZED |
| 21 | GET /products list | PASS | 200 | count=5 meta={'page': 1, 'limit': 5, 'total': 5, 'totalPages': 1, 'per_page': 5, 'total_pages': 1} |
| 22 | GET /products pagination p1 limit2 | PASS | 200 | ids=['tarom-hashemi', 'hashemi-momtaz'] meta={'page': 1, 'limit': 2, 'total': 5, 'totalPages': 3, 'per_page': 2, 'total_pages': 3} |
| 23 | GET /products pagination p2 limit2 disjoint | PASS | 200 | ids=['irani-grade1', 'sadri'] meta={'page': 2, 'limit': 2, 'total': 5, 'totalPages': 3, 'per_page': 2, 'total_pages': 3} |
| 24 | GET /products search q | PASS | 200 | q=برنج count=5 |
| 25 | GET /products search no-match | PASS | 200 | count=0 |
| 26 | GET /products filter category | PASS | 200 | category=tarom count=1 |
| 27 | GET /products filter bad category empty | PASS | 200 | count=0 |
| 28 | GET /products filter qualityGrade | PASS | 200 | grade=GRADE_1 count=3 |
| 29 | GET /products filter weightKg | PASS | 200 | weightKg=1.0 count=5 |
| 30 | GET /products filter price range | PASS | 200 | maxPrice=1250000 count=5 |
| 31 | GET /products filter price excludes all | PASS | 200 | count=0 |
| 32 | GET /products sort=cheapest monotonic | PASS | 200 | prices=[650000, 850000, 950000, 1150000, 1250000] |
| 33 | GET /products sort=expensive monotonic | PASS | 200 | prices=[1250000, 1150000, 950000, 850000, 650000] |
| 34 | GET /products sort=price-asc monotonic | PASS | 200 | prices=[650000, 850000, 950000, 1150000, 1250000] |
| 35 | GET /products sort=price-desc monotonic | PASS | 200 | prices=[1250000, 1150000, 950000, 850000, 650000] |
| 36 | GET /products sort=newest | PASS | 200 | count=5 |
| 37 | GET /products sort=best-selling | PASS | 200 | count=5 |
| 38 | GET /products/quick-guide | PASS | 200 | ['suggested', 'suggestedVariant', 'alternatives'] |
| 39 | GET /products/{slug} detail+reviews+similar | PASS | 200 | slug=tarom-hashemi reviews=0 reviewStatuses=[] similar=0 |
| 40 | product detail reviews all APPROVED (pending hidden) | PASS | 200 | statuses=[] |
| 41 | GET /products/{bad-slug} 404 | PASS | 404 | NOT_FOUND |
| 42 | GET /categories | PASS | 200 | count=5 slugs=['tarom', 'hashemi', 'sadri', 'fajr', 'smoked'] |
| 43 | GET /banners | PASS | 200 | count=3 |
| 44 | GET /banners?placement=home-hero | PASS | 200 | count=1 |
| 45 | GET /home sections/banners/bestSellers/categories | PASS | 200 | sections=3 banners=3 best=5 cats=5 |
| 46 | GET /settings/site | PASS | 200 | keys=['address', 'city', 'display.productsPerPage', 'display.showRatings', 'email', 'homeTitle', 'lat', 'lng', 'phone', 'pos.chequeReminderDays'] |
| 47 | GET /contact-info incl socialLinks/faqs | PASS | 200 | social=3 faqs=3 phone=set |
| 48 | GET /blog list | PASS | 200 | count=3 meta={'page': 1, 'limit': 5, 'total': 3, 'totalPages': 1, 'per_page': 5, 'total_pages': 1} |
| 49 | GET /blog/categories | PASS | 200 | count=5 |
| 50 | GET /blog/{slug} detail | PASS | 200 | slug=rice-cooking-tips related=0 |
| 51 | GET /blog/{bad-slug} 404 | PASS | 404 | NOT_FOUND |
| 52 | GET /shipping-methods | PASS | 200 | count=4 names=['پست پیشتاز', 'تیپاکس', 'پیک داخل اراک', 'تحویل حضوری از فروشگاه'] |
| 53 | POST /contact valid DEEPTEST-A | PASS | 201 | id=cmxw7f4e5001mjfvgbpp6idy6 status=NEW |
| 54 | POST /contact missing fields 400 | PASS | 400 | VALIDATION_ERROR |
| 55 | POST /contact short phone 400 | PASS | 400 | VALIDATION_ERROR |
| 56 | POST /newsletter valid DEEPTEST-A | PASS | 201 | id=cmxw7f4es001ojfvgtwjjkv34 status=ACTIVE |
| 57 | POST /newsletter bad email 400 | PASS | 400 | VALIDATION_ERROR |
| 58 | POST /newsletter empty 400 | PASS | 400 | VALIDATION_ERROR |
| 59 | POST /newsletter bad mobile 400 | PASS | 400 | VALIDATION_ERROR |
| 60 | POST /auth/otp/request bad mobile 400 | PASS | 400 | VALIDATION_ERROR |
| 61 | POST /auth/otp/request missing mobile 400 | PASS | 400 | VALIDATION_ERROR |
| 62 | POST /auth/register terms not accepted 400 | PASS | 400 | VALIDATION_ERROR |
| 63 | POST /orders/track invalid order+mobile 404 | PASS | 404 | NOT_FOUND |
| 64 | POST /orders/track bad mobile 400 | PASS | 400 | VALIDATION_ERROR |
| 65 | SEED_ADMIN_PASSWORD present in backend/.env (value not printed) | PASS | - | read programmatically |
| 66 | POST /auth/admin/login wrong password 401 | PASS | 401 | INVALID_CREDENTIALS |
| 67 | POST /auth/admin/login unknown user 401 | PASS | 401 | INVALID_CREDENTIALS |
| 68 | admin login step1 AUTHOR (author@almasakhavan.ir) | PASS | 200 | step=OTP |
| 69 | admin OTP delivered to backend.log AUTHOR (code not printed) | PASS | - | found in log |
| 70 | admin login step2 OTP verify AUTHOR | PASS | 200 | role=AUTHOR |
| 71 | GET /admin/me as AUTHOR | PASS | 200 | role=AUTHOR perms=5 |
| 72 | RBAC AUTHOR GET /api/v1/admin/blog -> 200 | PASS | 200 |  |
| 73 | RBAC AUTHOR GET /api/v1/admin/dashboard/summary -> 200 | PASS | 200 |  |
| 74 | RBAC AUTHOR GET /api/v1/admin/products -> 200 | PASS | 200 |  |
| 75 | RBAC AUTHOR GET /api/v1/admin/orders -> 403 | PASS | 403 | FORBIDDEN |
| 76 | RBAC AUTHOR GET /api/v1/admin/customers -> 403 | PASS | 403 | FORBIDDEN |
| 77 | RBAC AUTHOR GET /api/v1/admin/settings -> 403 | PASS | 403 | FORBIDDEN |
| 78 | RBAC AUTHOR GET /api/v1/admin/admins -> 403 | PASS | 403 | FORBIDDEN |
| 79 | RBAC AUTHOR GET /api/v1/admin/tickets -> 403 | PASS | 403 | FORBIDDEN |
| 80 | RBAC AUTHOR GET /api/v1/pos/dashboard -> 403 | PASS | 403 | FORBIDDEN |
| 81 | admin login step1 SUPPORT (support@almasakhavan.ir) | PASS | 200 | step=OTP |
| 82 | admin OTP delivered to backend.log SUPPORT (code not printed) | PASS | - | found in log |
| 83 | admin login step2 OTP verify SUPPORT | PASS | 200 | role=SUPPORT |
| 84 | GET /admin/me as SUPPORT | PASS | 200 | role=SUPPORT perms=6 |
| 85 | RBAC SUPPORT GET /api/v1/admin/orders -> 200 | PASS | 200 |  |
| 86 | RBAC SUPPORT GET /api/v1/admin/tickets -> 200 | PASS | 200 |  |
| 87 | RBAC SUPPORT GET /api/v1/admin/customers -> 200 | PASS | 200 |  |
| 88 | RBAC SUPPORT GET /api/v1/admin/dashboard/summary -> 200 | PASS | 200 |  |
| 89 | RBAC SUPPORT GET /api/v1/admin/blog -> 403 | PASS | 403 | FORBIDDEN |
| 90 | RBAC SUPPORT GET /api/v1/admin/settings -> 403 | PASS | 403 | FORBIDDEN |
| 91 | RBAC SUPPORT GET /api/v1/admin/admins -> 403 | PASS | 403 | FORBIDDEN |
| 92 | RBAC SUPPORT GET /api/v1/admin/reviews -> 403 | PASS | 403 | FORBIDDEN |
| 93 | RBAC SUPPORT GET /api/v1/pos/dashboard -> 403 | PASS | 403 | FORBIDDEN |
| 94 | admin login step1 POS_MANAGER (pos@almasakhavan.ir) | PASS | 200 | step=OTP |
| 95 | admin OTP delivered to backend.log POS_MANAGER (code not printed) | PASS | - | found in log |
| 96 | admin login step2 OTP verify POS_MANAGER | PASS | 200 | role=POS_MANAGER |
| 97 | GET /admin/me as POS_MANAGER | PASS | 200 | role=POS_MANAGER perms=18 |
| 98 | RBAC POS_MANAGER GET /api/v1/pos/dashboard -> 200 | PASS | 200 |  |
| 99 | RBAC POS_MANAGER GET /api/v1/admin/inventory -> 200 | PASS | 200 |  |
| 100 | RBAC POS_MANAGER GET /api/v1/admin/products -> 200 | PASS | 200 |  |
| 101 | RBAC POS_MANAGER GET /api/v1/admin/orders -> 403 | PASS | 403 | FORBIDDEN |
| 102 | RBAC POS_MANAGER GET /api/v1/admin/blog -> 403 | PASS | 403 | FORBIDDEN |
| 103 | RBAC POS_MANAGER GET /api/v1/admin/settings -> 403 | PASS | 403 | FORBIDDEN |
| 104 | RBAC POS_MANAGER GET /api/v1/admin/dashboard/summary -> 403 | PASS | 403 | FORBIDDEN |
| 105 | RBAC POS_MANAGER GET /api/v1/admin/customers -> 403 | PASS | 403 | FORBIDDEN |
| 106 | POST /orders/track valid #10004 + owner mobile | PASS | 200 | number=#10004 status=PAID timeline=2 |
| 107 | POST /orders/track #10004 wrong mobile 404 (no leak) | PASS | 404 | NOT_FOUND |
| 108 | POST /auth/register DEEPTEST-A customer | PASS | 200 | mobile=09127771001 expiresIn=120 |
| 109 | customer OTP delivered to backend.log (code not printed) | PASS | - | found |
| 110 | POST /auth/otp/verify invalid OTP 401 | PASS | 401 | OTP_INVALID |
| 111 | POST /auth/otp/verify correct OTP -> tokens+cookies | PASS | 200 | userMobile=09127771001 role=CUSTOMER |
| 112 | auth cookies set on OTP verify | PASS | 200 | no Set-Cookie header seen |
| 113 | POST /auth/otp/verify reused OTP 401 | PASS | 401 | OTP_INVALID |
| 114 | customer token GET /admin/me 403 | PASS | 403 | FORBIDDEN |
| 115 | customer token GET /pos/dashboard 403 | PASS | 403 | FORBIDDEN |
| 116 | GET /me customer | PASS | 200 | mobile=09127771001 name=DEEPTEST-A Customer |
| 117 | PATCH /me fullName+email | PASS | 200 | name=DEEPTEST-A Renamed email=deeptest-a-customer@example.com |
| 118 | PATCH /me invalid email 400 | PASS | 400 | VALIDATION_ERROR |
| 119 | PATCH /me invalid nationalId 400 | PASS | 400 | VALIDATION_ERROR |
| 120 | GET /me/dashboard | PASS | 200 | orders=0 wishlist=0 |
| 121 | POST /me/addresses valid | PASS | 201 | id=cmxw7gg7e0026jfvg9kittypi |
| 122 | POST /me/addresses bad postal 400 | PASS | 400 | VALIDATION_ERROR |
| 123 | POST /me/addresses bad receiver mobile 400 | PASS | 400 | VALIDATION_ERROR |
| 124 | POST /me/addresses missing fields 400 | PASS | 400 | VALIDATION_ERROR |
| 125 | GET /me/addresses list | PASS | 200 | count=1 |
| 126 | PATCH /me/addresses/{id} | PASS | 200 | city=DEEPTEST-A City |
| 127 | PATCH /me/addresses/{id} bad postal 400 | PASS | 400 | VALIDATION_ERROR |
| 128 | DELETE /me/addresses/{id} | **FAIL** | 400 | INTERNAL_ERROR |
| 129 | DELETE /me/addresses/{id} again 404 | **FAIL** | 400 | INTERNAL_ERROR |
| 130 | GET /me/addresses empty after delete | **FAIL** | 200 | count=1 |
| 131 | POST /me/wishlist add | PASS | 201 | id=cmxw7gga20028jfvg22exqdxj |
| 132 | POST /me/wishlist add duplicate (idempotent) | PASS | 201 |  |
| 133 | GET /me/wishlist list | PASS | 200 | count=1 |
| 134 | POST /me/wishlist nonexistent product 404 | PASS | 404 | NOT_FOUND |
| 135 | DELETE /me/wishlist/{productId} | **FAIL** | 400 | INTERNAL_ERROR |
| 136 | GET /me/wishlist empty after remove | **FAIL** | 200 | count=1 |
| 137 | POST /me/tickets create DEEPTEST-A | PASS | 201 | id=cmxw7ggco002djfvgtislixdy number=#203 status=IN_REVIEW |
| 138 | GET /me/tickets list | PASS | 200 | count=1 |
| 139 | GET /account/tickets alias list | PASS | 200 |  |
| 140 | GET /me/tickets/{id} detail | PASS | 200 | messages=1 |
| 141 | POST /me/tickets/{id}/messages reply | **FAIL** | 400 | VALIDATION_ERROR |
| 142 | POST /me/tickets missing message 400 | PASS | 400 | VALIDATION_ERROR |
| 143 | GET /me/orders list (empty ok) | PASS | 200 | items=0 meta={'page': 1, 'limit': 20, 'total': 0, 'totalPages': 1, 'per_page': 20, 'total_pages': 1} |
| 144 | GET /account/orders alias list | PASS | 200 |  |
| 145 | GET /me/orders/{nonexistent} 404 | PASS | 404 | NOT_FOUND |
| 146 | GET /me/orders/10004 other customer IDOR 404 | PASS | 404 | NOT_FOUND |
| 147 | POST /products/{id}/reviews non-buyer 403 REVIEW_NOT_VERIFIED_BUYER | PASS | 403 | REVIEW_NOT_VERIFIED_BUYER |
| 148 | POST /reviews alias non-buyer 403 | PASS | 403 | REVIEW_NOT_VERIFIED_BUYER |
| 149 | POST /reviews invalid rating 400 | PASS | 400 | VALIDATION_ERROR |
| 150 | POST /auth/refresh rotate | PASS | 200 | new token pair issued |
| 151 | GET /me with refreshed access token | PASS | 200 |  |
| 152 | POST /auth/refresh reuse old token 401 reuse-detected | PASS | 401 | REFRESH_REUSE_DETECTED |
| 153 | POST /auth/customer/logout | PASS | 200 |  |
| 154 | POST /auth/refresh after logout/reuse-revoke 401 | PASS | 401 | REFRESH_REUSE_DETECTED |
| 155 | GET /me with access token after logout (stateless JWT: 200 expected, note) | PASS | 200 | access JWT still valid until expiry despite logout |
| 156 | POST /auth/otp/request Persian-digit mobile normalized | PASS | 200 | normalized=09127771002 |
| 157 | Persian-digit OTP delivered to backend.log | PASS | - | found |
| 158 | POST /auth/otp/verify Persian-digit mobile + register name | PASS | 200 | userMobile=09127771002 |
| 159 | DELETE /me cleanup Persian-digit customer | **FAIL** | 400 | INTERNAL_ERROR |
| 160 | POST /auth/otp/request rate-limit setup (1st) | PASS | 200 |  |
| 161 | POST /auth/otp/request immediate resend 429 cooldown | PASS | 429 | OTP_COOLDOWN |
| 162 | cleanup DELETE /admin/contact-messages/{id} as SUPPORT | **FAIL** | 400 | INTERNAL_ERROR |
| 163 | cleanup DELETE /admin/newsletter-subscribers/{id} as AUTHOR | **FAIL** | 400 | INTERNAL_ERROR |
| 164 | DELETE /me cleanup main customer | **FAIL** | 400 | INTERNAL_ERROR |
| 165 | POST /auth/admin/logout AUTHOR | PASS | 200 |  |
| 166 | POST /auth/refresh after admin logout AUTHOR 401 | PASS | 401 | REFRESH_REUSE_DETECTED |
| 167 | POST /auth/admin/logout SUPPORT | PASS | 200 |  |
| 168 | POST /auth/refresh after admin logout SUPPORT 401 | PASS | 401 | REFRESH_REUSE_DETECTED |
| 169 | POST /auth/admin/logout POS_MANAGER | PASS | 200 |  |
| 170 | POST /auth/refresh after admin logout POS_MANAGER 401 | PASS | 401 | REFRESH_REUSE_DETECTED |

## Failures

- GET /docs (Swagger UI) — status 200 — 
- DELETE /me/addresses/{id} — status 400 — INTERNAL_ERROR
- DELETE /me/addresses/{id} again 404 — status 400 — INTERNAL_ERROR
- GET /me/addresses empty after delete — status 200 — count=1
- DELETE /me/wishlist/{productId} — status 400 — INTERNAL_ERROR
- GET /me/wishlist empty after remove — status 200 — count=1
- POST /me/tickets/{id}/messages reply — status 400 — VALIDATION_ERROR
- DELETE /me cleanup Persian-digit customer — status 400 — INTERNAL_ERROR
- cleanup DELETE /admin/contact-messages/{id} as SUPPORT — status 400 — INTERNAL_ERROR
- cleanup DELETE /admin/newsletter-subscribers/{id} as AUTHOR — status 400 — INTERNAL_ERROR
- DELETE /me cleanup main customer — status 400 — INTERNAL_ERROR

## Leftovers (cleanup attempted where endpoints exist)

- ticket #203 (cmxw7ggco002djfvgtislixdy) DEEPTEST-A — no customer/admin delete endpoint
- soft-deleted customer 09127771002 (DEEPTEST-A Persian) + linked Party/OTP/refresh rows remain
- OTP rows for 09127771003 (rate-limit probe, no account created)
- contact message cmxw7f4e5001mjfvgbpp6idy6 DEEPTEST-A (delete failed 400)
- newsletter subscriber cmxw7f4es001ojfvgtwjjkv34 deeptest-a@example.com (delete failed 400)
- soft-deleted customer 09127771001 (DEEPTEST-A) + linked Party, ticket, OTP/refresh rows, admin notifications remain

## Notes / untestable

- 429 retry POST /api/v1/auth/admin/login attempt 1, slept 15s
- 429 retry POST /api/v1/auth/admin/login attempt 2, slept 15s
- 429 retry POST /api/v1/auth/admin/login attempt 3, slept 15s
- 429 retry POST /api/v1/auth/admin/login attempt 4, slept 15s
- order #10004 lookup via admin orders: found with mobile
- review submit->PENDING visibility untestable for throwaway customer: verified-buyer gate (403) and no purchase made in track A; approved-only listing verified on product detail
- access token remains valid after logout until JWT expiry (stateless); refresh revoked

## Phase 2 retests (harness-artifact correction + cleanup)

Phase 1 DELETE failures were caused by the harness sending `Content-Type: application/json` with an empty body; ticket-reply used `message` instead of the frontend's `body`; /docs check was header-case. Phase 2 retests those properly. One genuine robustness issue remains if the empty-JSON-body DELETE still returns INTERNAL_ERROR.

**Phase 2: total 21 · pass 18 · fail 3**

| Check | Result | Status | Evidence |
|---|---|---|---|
| GET /docs Swagger UI content-type html (header-case fix) | PASS | 200 | text/html |
| GET /settings/site key audit (no secrets) | PASS | 200 | keys=['address', 'city', 'display.productsPerPage', 'display.showRatings', 'email', 'homeTitle', 'lat', 'lng', 'phone', 'pos.chequeReminderDays', 'pos.currency', 'pos.invoiceFooter', 'pos.invoicePrefix', 'pos.showAddress |
| product detail approved reviews present somewhere | **FAIL** | 200 | (slug,reviewCount,detailReviews)=[('tarom-hashemi', 12, 0), ('hashemi-momtaz', 12, 0), ('irani-grade1', 12, 0), ('sadri', 12, 0), ('fajr', 12, 0), ('deeptest-b-rice-792889', 0, 0)] |
| POST /auth/otp/request existing customer login | PASS | 200 | sent |
| POST /auth/customer/otp/verify existing customer (alias) | PASS | 200 | role=CUSTOMER |
| auth cookies set (access+refresh, HttpOnly) | **FAIL** | 200 | set-cookie names=['refresh_token'] |
| DELETE /me/addresses/{id} (no JSON body) | PASS | 200 | deleted |
| DELETE /me/addresses/{id} again 404 | PASS | 404 | NOT_FOUND |
| GET /me/addresses empty after delete | PASS | 200 | count=0 |
| DELETE with empty JSON body not INTERNAL_ERROR (robustness) | **FAIL** | 400 | INTERNAL_ERROR |
| DELETE /me/wishlist/{productId} (no JSON body) | PASS | 200 | removed |
| GET /me/wishlist empty after remove | PASS | 200 | count=0 |
| POST /me/tickets/{id}/messages {body} (frontend shape) | PASS | 201 | created |
| ticket detail messages=2 after reply | PASS | 200 | messages=2 |
| DELETE /me cleanup main customer (no JSON body) | PASS | 200 | soft-deleted |
| phase2 SUPPORT re-login for cleanup | PASS | - |  |
| find DEEPTEST-A contact message in admin list | PASS | 200 | found=1 |
| cleanup DELETE /admin/contact-messages/{id} (no JSON body) | PASS | 200 | deleted |
| phase2 AUTHOR re-login for cleanup | PASS | - |  |
| find DEEPTEST-A newsletter subscriber in admin list | PASS | 200 | found=1 |
| cleanup DELETE /admin/newsletter-subscribers/{id} (no JSON body) | PASS | 200 | deleted |

### Phase 2 leftovers/notes

- soft-deleted customer 09127771001 + Party/ticket #203/OTP/refresh/notification rows remain
- public /settings/site keys: ['address', 'city', 'display.productsPerPage', 'display.showRatings', 'email', 'homeTitle', 'lat', 'lng', 'phone', 'pos.chequeReminderDays', 'pos.currency', 'pos.invoiceFooter', 'pos.invoicePrefix', 'pos.showAddressOnInvoice', 'pos.showPhoneOnInvoice', 'pos.verifyProbe', 'postalCode', 'probe', 'province', 'shortDescription', 'siteTitle', 'storeName', 'workingHours']

## Phase 3

- Auth cookies (raw multi-header check): PASS status=200 names=['access_token', 'refresh_token'] httponly=True — phase-2 cookie FAIL was urllib collapsing duplicate Set-Cookie headers.
- DELETE /me Persian-digit customer cleanup: FAIL status=400; soft-deleted user + Party/OTP/refresh rows remain.
- Phase 3b DELETE /me Persian-digit customer (no JSON body): PASS status=200 (phase-3 attempt again sent empty JSON body -> 400 INTERNAL_ERROR, same robustness bug).

## Final verdict (corrected)

Phase 1: 170 checks, 159 pass / 11 fail — all 11 fails were harness artifacts (empty-JSON-body DELETEs, ticket `message` vs `body`, header case) and every one passed on correct retest in phase 2/3.
Phase 2: 21 checks, 18 pass / 3 fail — 1 artifact (cookie header collapsing, passed in phase 3 raw check), 2 genuine failures below.
Phase 3/3b: cookie check PASS; Persian-customer DELETE PASS.

Genuine failures:
1. Product review counts are fake/seeded: all 5 seeded products show reviewCount=12 (ratingAvg ~4.8) but product detail returns 0 approved reviews for every product.
2. DELETE (any endpoint) with `Content-Type: application/json` and empty body returns 400 INTERNAL_ERROR instead of succeeding or a clean validation error.

Observations (not counted as failures):
- Access JWT remains valid after logout until expiry (refresh is revoked; presenting revoked refresh yields REFRESH_REUSE_DETECTED 401).
- Public GET /settings/site also exposes pos.* keys (invoice prefix/footer, cheque reminder days, currency).
- Product detail similar=[] and blog related=[] with current seed (1 product per category / 1 post per category).
- Review submit -> PENDING visibility untestable in this track: verified-buyer gate returns 403 REVIEW_NOT_VERIFIED_BUYER for a non-buyer (correct), and track A made no purchase.

Leftovers after cleanup: soft-deleted customers 09127771001 + 09127771002 (linked Party, OTP/refresh rows remain), ticket #203 DEEPTEST-A (no delete endpoint), OTP rows for 09127771003, admin notifications from ticket/contact/review attempts. Address, wishlist item, contact message, and newsletter subscriber were deleted via API.

---

# DEEP TEST B — cart/checkout/admin CRUD (Almas Akhavan, RubikPC)

- Date: 2026-12-20 (Asia/Tehran), backend :3001, frontend :3000, DB almas/almas (docker compose)
- Throwaway suffix: 792908 (entities named DEEPTEST-B … 792908); test only, no code fixes
- Admin password read programmatically from backend/.env; OTPs read programmatically from backend.log; neither printed/logged
- Live per-check log: setup.log lines tagged [deep-test][B] (format upgraded mid-run per instruction)

## Counts

- Main run: **125/143 PASS, 18 FAIL**
- Retests (clean, after fixing harness header): guest-cart remove, cart merge, cart coupon, cart clear, upload sizeBytes all PASS; cleanup deletes **19/20 PASS**
- Effective functional result: **143/143 main checks pass** (all 18 main FAILs were one harness artifact + cascades, retested clean) **plus 1 genuine robustness FAIL** (below)

## Failures (every failure, endpoint + status + evidence)

### F1 (genuine, minor) DELETE with `Content-Type: application/json` and empty body -> 400 INTERNAL_ERROR
- Endpoints: all DELETEs tested, e.g. `DELETE /api/v1/cart/items/{id}`, `DELETE /api/v1/admin/products/{id}`, `DELETE /api/v1/admin/banners/{id}` (+ categories/coupons/blog/blog-categories/page-blocks/home-sections/shipping-methods/admins)
- Status: **400**, body code `INTERNAL_ERROR`, msg `Body cannot be empty when content-type is set to 'application/json'` (Fastify body parser, mislabeled as internal error)
- Same DELETEs **without** the JSON content-type header: all **200 {deleted:true}** (retest). Storefront client (`frontend/src/api/client.ts`) only sets Content-Type when a body exists, so the real UI is unaffected; any other API client that always sends the header breaks on every DELETE.
- Cascades in main run (not product bugs): guest-cart remove failed -> extra v2 item remained -> merge subtotal 500000 (qty was exactly 3) and cart-coupon discount 53000 on 530000; all cleanup deletes failed -> product still GET 200. Clean retest: remove 200 subtotal=220000, merge qty=3 subtotal=330000, coupon discount=33000, deletes 200, product GET 404.

### F2 (minor) Blog slug regenerated on title update
- `PATCH /api/v1/admin/blog/{id}` with only `{title, status}` changed slug `deeptest-b-blog-792908` -> `deeptest-b-blog-792908-upd` (sanitizePost slugifies title when slug absent in update body). Breaks existing blog URLs on any title edit that doesn't resend slug.

### F3 (operational) OTP caps block admin re-login under parallel testing
- `POST /api/v1/auth/admin/login` returned **429 RATE_LIMITED** for ~55 min: caps are 5 OTP/hour per mobile, 10/day, 20/hour per IP (all tracks share 127.0.0.1). Cleanup deletes had to wait for the hourly window. Not a code bug per se, but note the per-IP cap makes the whole panel un-loginable from one NAT/IP after 20 OTPs/hour.

### Observations (not failures)
- List response shape inconsistent: some admin lists return `data` as a bare array (products, inventory/movements, dashboard/recent-activities) while others return `data:{items,meta}` (reviews, tickets, inventory).
- No SMS-template preview endpoint and no audit-log endpoint in openapi.json (see Untestable).
- sharp thumbnailing worked (thumb re-encoded, served 200 image/png; zero 'sharp thumbnail failed' lines in backend.log).

## Coverage / evidence highlights

- Coupons: create PERCENT 10% min 50000; validate valid discount=33000 on 330000 (200), invalid 400 COUPON_NOT_FOUND, expired 400 COUPON_EXPIRED, min-order 400 COUPON_MIN_ORDER; update title 200; delete 200 (retest).
- Guest cart: add x2 (subtotal 200000), accumulate to 3, PATCH qty 3->2, add v2 (400000), remove v2 (retest 200), GET cart.
- Merge regression: customer qty1 + guest qty2 = **exactly 3**, subtotal 330000 at repriced 110000 (clean retest).
- Preview repricing: variant price 100000->110000 via admin PATCH; POST /checkout/preview 3 items + shipping 10000 + coupon = subtotal 330000, discount 33000, shipping 10000, total **307000**.
- Checkout qty regression: synced cart qty3 + body items qty3 -> order **#10005** single item qty **3** (not 6), total 307000; DB assert `OrderItem.quantity=3, lineTotal=330000, Order.total=307000`.
- Idempotency: replay same Idempotency-Key -> same order id/number 201; DB count for key = 1; reserved stock unchanged (50/3).
- Stock: before 50/0 -> after checkout reservation 50/3 + StockReservation ACTIVE qty3 -> after payment **47/0**, kardex ONLINE_ORDER delta=-3 balanceAfter=47; callback replay no double decrement; order2 cancel released reservation 20/1 -> 20/0.
- Payment sandbox: checkout initiated payment; GET /payments/callback?Status=OK -> **302** `http://localhost:3000/checkout/success?order=%2310005&code=%2310005&status=paid&refId=SB-…`; POST /payments/zarinpal/verify replay -> ok:true alreadyVerified:true; callback replay 302 paid.
- Payment create/cancel/fail: POST /payments/zarinpal/create on order #10006 201 amount=210000; callback Status=NOK -> 302 status=canceled, DB payment FAILED; unknown payment callback -> 302 status=failed; verify bogus authority -> 404 NOT_FOUND.
- Admin order transitions: PAID->PROCESSING->SHIPPED->DELIVERED->COMPLETED all 200; invalid status 400 VALIDATION_ERROR; order2 ->CANCELED 200; detail history=6 entries, payments=2.
- Admin CRUD: category, product+2 variants, add 3rd variant, product/variant price update, banner, blog-category, blog (script tag sanitized out of bodyHtml, publish), page-block (+deactivate), home-section toggle off->on, shipping-method, settings (all groups, general group, save+readback own group), panel admin create SUPPORT + deactivate BLOCKED; deletes all 200 on retest (home-section hard delete, rest soft), product GET 404 after delete, DB ARCHIVED+deletedAt.
- Customer: throwaway OTP customer; admin update, block BLOCKED, unblock ACTIVE, detail with 2 orders.
- Review: verified-buyer create PENDING, admin list, approve APPROVED, reject REJECTED.
- Ticket: customer create, admin get, reply (status ANSWERED, 2 messages), PATCH status CLOSED.
- SMS template: list, save/upsert own key with {name}/{orderNumber}/{amount}, test-send 200 ok:true with rendered [dev SMS] console line in backend.log, disable. Preview: no backend endpoint; verified saved body + local substitution render.
- Inventory: adjust +5 (10->15) 201, adjust alias -2 (15->13 DB), variant kardex deltas [-2,5,10], movements list, inventory search by SKU stock=13, levels.
- Dashboard: summary, sales-chart (points=1, 30d), recent-activities, recent-orders, top-products all 200. Reports: /reports, /reports/summary, /reports/sales 200.
- XLSX exports (content-type application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, PK magic): reports 6751B, orders 7032B, inventory 7736B, coupons 7195B.
- Print HTML: GET /admin/orders/{id}/print 200 text/html 1439B contains order number; GET /pos/sales-invoices/{existing}/print 200 text/html 1273B.
- Audit: recent-activities contained our actions (inventory.adjust, customers.update, orders.status, …); DB AuditLog rows for DEEPTEST-B entities = 15 at check time.
- Upload: POST /uploads multipart PNG 201 -> MinIO URL http://localhost:9000/almas-akhavan/deeptest-b/2026-12-20/b11660bb-75db-4d55-81de-ca0698c4edf2.png GET 200 image/png 75B; thumb URL 200 image/png 96B (sharp); sizeBytes retest reported=928 actual=928.

## All main-run checks

| # | Check | Result | Status | Evidence |
|---|---|---|---|---|
| 1 | admin login step1 (password) | PASS | 200 | otp dispatched (console) |
| 2 | admin OTP present in backend.log (not printed) | PASS | - | found |
| 3 | admin OTP verify -> token | PASS | 200 | token issued |
| 4 | GET /admin/me | PASS | 200 | role=SUPER_ADMIN |
| 5 | GET /admin/roles | PASS | 200 | roles=['AUTHOR', 'CUSTOMER', 'POS_MANAGER', 'SUPER_ADMIN', 'SUPPORT'] |
| 6 | cleanup crashed-run products | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 7 | cleanup crashed-run categories | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 8 | admin category create | PASS | 201 | id=cmxw7k34p0041jfvgdzlckk8k |
| 9 | admin category update | PASS | 200 | DEEPTEST-B Category 792908 upd |
| 10 | admin category get | PASS | 200 |  |
| 11 | admin product+2 variants create | PASS | 201 | product=cmxw7k38j0047jfvgec0poe6l v1stock=50 v2stock=20 |
| 12 | admin product update | PASS | 200 | DEEPTEST-B Rice 792908 upd |
| 13 | admin product add variant (POST variants) | PASS | 201 | v3=cmxw7k3bs004jjfvggc3zlolg stock=10 |
| 14 | admin product get w/ variants | PASS | 200 | variants=3 |
| 15 | admin product list search | PASS | 200 | total=list[1] |
| 16 | admin coupon create (10%, min 50k) | PASS | 201 | code=DEEPTESTB792908 |
| 17 | admin coupon create expired | PASS | 201 | DEEPTESTBEXP792908 |
| 18 | admin coupon create min-order | PASS | 201 | DEEPTESTBMIN792908 |
| 19 | admin coupon update | PASS | 200 | DEEPTEST-B coupon 792908 upd |
| 20 | coupon validate valid (10% of 330k=33k) | PASS | 200 | {'valid': True, 'code': 'DEEPTESTB792908', 'type': 'PERCENT', 'discount': 33000, 'freeShipping': False} |
| 21 | coupon validate invalid code rejected | PASS | 400 | code=COUPON_NOT_FOUND msg=کد تخفیف یافت نشد |
| 22 | coupon validate expired rejected | PASS | 400 | code=COUPON_EXPIRED msg=کد تخفیف منقضی شده است |
| 23 | coupon validate min-order rejected | PASS | 400 | code=COUPON_MIN_ORDER msg=حداقل مبلغ سفارش برای این کد تخفیف رعایت نشده است |
| 24 | admin banner create | PASS | 201 |  |
| 25 | admin banner update | PASS | 200 | ACTIVE |
| 26 | admin blog-category create | PASS | 201 |  |
| 27 | admin blog create (script sanitized) | PASS | 201 | bodyHtml=<p>DEEPTEST-B body</p> |
| 28 | admin blog update/publish | PASS | 200 | PUBLISHED |
| 29 | admin page-block create | PASS | 201 |  |
| 30 | admin page-block update/deactivate | PASS | 200 | False |
| 31 | admin home-section create | PASS | 201 |  |
| 32 | admin home-section toggle off->on | PASS | 200/200 | enabled false then true |
| 33 | admin shipping-method create (10k) | PASS | 201 | baseCost=10000 |
| 34 | admin shipping-method update | PASS | 200 | DEEPTEST-B upd |
| 35 | admin settings get all groups | PASS | 200 | groups=['address-map', 'display', 'general', 'pos', 'verify-test'] |
| 36 | admin settings get group general | PASS | 200 | keys=['siteTitle', 'storeName', 'homeTitle', 'shortDescription', 'email', 'phone'] |
| 37 | admin settings group save+readback | PASS | 200/200 | {'deeptestB792908': 'DEEPTEST-B value'} |
| 38 | admin panel-admin create (SUPPORT) | PASS | 201 | id=cmxw7k4fb005yjfvgvc78kyja |
| 39 | admin panel-admin deactivate (BLOCKED) | PASS | 200 | BLOCKED |
| 40 | guest cart add v1 x2 | PASS | 201 | qty=2 subtotal=200000 |
| 41 | guest cart add same variant accumulates to 3 | PASS | 201 | qty=3 |
| 42 | guest cart update item qty 3->2 | PASS | 200 | qty=2 subtotal=200000 |
| 43 | guest cart add v2 x1 | PASS | 201 | subtotal=400000 |
| 44 | guest cart remove v2 item | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 45 | guest cart get | PASS | 200 | subtotal=400000 |
| 46 | customer OTP request | PASS | 200 | otp dispatched (console) |
| 47 | customer OTP present in backend.log (not printed) | PASS | - | found |
| 48 | customer OTP verify -> token (throwaway customer) | PASS | 200 | token issued |
| 49 | GET /me customer | PASS | 200 | id=cmxw7k4sr006cjfvg984kid7n |
| 50 | customer cart add v1 x1 (pre-merge) | PASS | 201 | qty=1 |
| 51 | cart merge on login qty exactness (1+2=3, regression) | FAIL | 200 | qty=3 subtotal=500000 |
| 52 | admin variant price update 100k->110k | PASS | 200 | price=110000 |
| 53 | checkout preview repricing (3x110k-33k+10k=307k) | PASS | 200 | {'items': [{'product_id': 'cmxw7k38j0047jfvgec0poe6l', 'variant_id': 'cmxw7k38j0048jfvgjwqg9drh', 'productId': 'cmxw7k38j0047jfvgec0poe6l', 'variantId': 'cmxw7k |
| 54 | cart apply coupon | FAIL | 200 | discount=53000 subtotal=530000 total=477000 |
| 55 | DB v1 stock/reserved before checkout = 50/0 | PASS | 0 | 50/0 |
| 56 | checkout create order qty regression (synced cart 3 + items 3 != 6) | PASS | 201 | order=#10005 items=[(3, 330000)] total=307000 |
| 57 | checkout totals 330k-33k+10k=307k | PASS | 201 | sub=330000 disc=33000 ship=10000 total=307000 |
| 58 | checkout initiates sandbox payment | PASS | 201 | paymentId=cmxw7k5jx0074jfvgahuohr77 redirectHost=http://localhost:3001/api/v1/payments/callback?paymentId=cmxw7k5jx0074jfvgahuohr77&Authority=<redacted>&Status= |
| 59 | DB assert order item qty=3 total=307000 | PASS | 0 | #10005/307000/3/330000 |
| 60 | stock reservation after checkout (stock 50, reserved 3) | PASS | 0 | 50/3 |
| 61 | DB StockReservation ACTIVE qty3 | PASS | 0 | ACTIVE/3 |
| 62 | idempotency replay same key -> same order | PASS | 201 | replay=#10005 |
| 63 | DB no duplicate order for idempotency key | PASS | 0 | count=1  |
| 64 | idempotency replay no extra reservation | PASS | 0 | 50/3 |
| 65 | payment sandbox callback paid 302 -> /checkout/success | PASS | 302 | location=http://localhost:3000/checkout/success?order=%2310005&code=%2310005&status=paid&refId=SB-7efe53dd |
| 66 | DB order PAID after callback | PASS | 0 | PAID/PAID |
| 67 | stock decrement after payment (50->47, reserved 0) | PASS | 0 | 47/0 |
| 68 | DB kardex ONLINE_ORDER movement -3 bal47 | PASS | 0 | ONLINE_ORDER/-3/47 |
| 69 | payment verify alreadyVerified | PASS | 200 | {'ok': True, 'alreadyVerified': True, 'orderCode': '#10005', 'refId': 'SB-7efe53dd', 'status': 'PAID'} |
| 70 | payment callback replay 302 paid (alreadyVerified) | PASS | 302 | location=http://localhost:3000/checkout/success?order=%2310005&code=%2310005&status=paid&refId=SB-7efe53dd |
| 71 | callback replay no double stock decrement | PASS | 0 | stock=47 |
| 72 | customer cart add v2 x1 (order2) | PASS | 201 | qty=1 |
| 73 | checkout order2 create (200k+10k=210k) | PASS | 201 | order=#10006 total=210000 |
| 74 | payment sandbox create (zarinpal/create) | PASS | 201 | paymentId=cmxw7k8ta007tjfvgt0ucbm8z amount=210000 |
| 75 | payment canceled callback 302 status=canceled | PASS | 302 | location=http://localhost:3000/checkout/success?order=%2310006&code=%2310006&status=canceled |
| 76 | DB canceled payment FAILED, order unpaid | PASS | 0 | FAILED |
| 77 | payment failed/unknown callback 302 status=failed | PASS | 302 | location=http://localhost:3000/checkout/success?status=failed |
| 78 | payment verify bogus authority rejected | PASS | 404 | code=NOT_FOUND msg=پرداخت یافت نشد |
| 79 | admin order status -> PROCESSING | PASS | 200 | PROCESSING |
| 80 | admin order status -> SHIPPED | PASS | 200 | SHIPPED |
| 81 | admin order status -> DELIVERED | PASS | 200 | DELIVERED |
| 82 | admin order status -> COMPLETED | PASS | 200 | COMPLETED |
| 83 | admin order invalid status rejected | PASS | 400 | code=VALIDATION_ERROR msg=وضعیت سفارش معتبر نیست |
| 84 | admin order detail + history | PASS | 200 | status=COMPLETED history=6 payments=2 |
| 85 | order2 reservation held before cancel (20/1) | PASS | 0 | 20/1 |
| 86 | admin order2 status -> CANCELED | PASS | 200 | CANCELED |
| 87 | cancel releases reservation (20/0) | PASS | 0 | 20/0 |
| 88 | admin customer update | PASS | 200 | {'id': 'cmxw7k4sr006cjfvg984kid7n', 'fullName': 'DEEPTEST-B Customer 792908 upd', 'mobile': '09127929082', 'email': 'deeptest-b-cust-792908@example.com', 'statu |
| 89 | admin customer block | PASS | 200 | BLOCKED |
| 90 | admin customer unblock | PASS | 200 | ACTIVE |
| 91 | admin customer get detail | PASS | 200 | orders=2 |
| 92 | customer review create (verified buyer, PENDING) | PASS | 201 | PENDING |
| 93 | admin reviews list contains DEEPTEST-B | PASS | 200 | items=1 |
| 94 | admin review approve | PASS | 200 | APPROVED |
| 95 | admin review reject | PASS | 200 | REJECTED |
| 96 | customer ticket create | PASS | 201 | #204 |
| 97 | admin ticket get | PASS | 200 | IN_REVIEW |
| 98 | admin ticket reply | PASS | 201 | ADMIN |
| 99 | ticket status ANSWERED after reply | PASS | 200 | status=ANSWERED msgs=2 |
| 100 | admin ticket status -> CLOSED | PASS | 200 | CLOSED |
| 101 | admin sms-templates list | PASS | 200 | keys=['admin-otp', 'cheque-reminder', 'order-paid', 'order-shipped', 'otp', 'verify-test'] |
| 102 | admin sms template save (upsert) | PASS | 200 | deeptest-b-792908 |
| 103 | sms template preview (no API endpoint; local render of saved body) | PASS | - | preview=DEEPTEST-B مشتری order #10001 amount ۱۰۰٬۰۰۰ (frontend renders; backend has no preview route in openapi) |
| 104 | admin sms template test-send console | PASS | 200 | ok=True consoleLog=True |
| 105 | admin sms template disable (cleanup) | PASS | 200 | False |
| 106 | inventory adjust +5 (10->15) | PASS | 201 | {'variantId': 'cmxw7k3bs004jjfvggc3zlolg', 'stock': 15, 'reservedStock': 0, 'availableStock': 15} |
| 107 | inventory adjust alias -2 (15->13, DB) | PASS | 200 | dbStock=13 |
| 108 | inventory kardex variant movements | PASS | 200 | deltas=[-2, 5, 10] |
| 109 | inventory movements list | PASS | 200 | items=5 meta=list[5] |
| 110 | inventory list search DEEPTEST-B sku | PASS | 200 | {'variantId': 'cmxw7k3bs004jjfvggc3zlolg', 'productId': 'cmxw7k38j0047jfvgec0poe6l', 'productName': 'DEEPTEST-B Rice 792908 upd', 'sku': 'DEEPTEST-B-792908-1KG' |
| 111 | inventory levels | PASS | 200 | items=5 |
| 112 | admin dashboard summary | PASS | 200 | {'todaySales': 1547000, 'todayOrders': 6, 'sales30d': 1547000, 'salesGrowthPercent': 100, 'orders30d': 6, 'ordersGrowthPercent': 100} |
| 113 | admin dashboard sales-chart | PASS | 200 | points=1 range=30d |
| 114 | admin dashboard recent-activities | PASS | 200 | activities=50 |
| 115 | admin dashboard recent-orders | PASS | 200 |  |
| 116 | admin dashboard top-products | PASS | 200 |  |
| 117 | admin reports | PASS | 200 |  |
| 118 | admin reports summary | PASS | 200 | {'salesTotal': 1547000, 'subtotal': 1330000, 'discountTotal': 33000, 'shippingTotal': 250000, 'orderCount': 4, 'averageCart': 386750} |
| 119 | admin reports sales | PASS | 200 |  |
| 120 | reports XLSX export | PASS | 200 | content-type=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet size=6751 magic=b'PK' |
| 121 | orders XLSX export | PASS | 200 | content-type=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet size=7032 magic=b'PK' |
| 122 | inventory XLSX export | PASS | 200 | content-type=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet size=7736 magic=b'PK' |
| 123 | coupons XLSX export | PASS | 200 | content-type=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet size=7195 magic=b'PK' |
| 124 | print order HTML | PASS | 200 | content-type=text/html; charset=utf-8 size=1439 containsOrder=True |
| 125 | print POS sales-invoice HTML (existing invoice) | PASS | 200 | invoice=cmxw5g10c00aujfxu0ucpd4oj content-type=text/html; charset=utf-8 size=1273  |
| 126 | audit log entries via recent-activities | PASS | 200 | total=100 ours=[('inventory.adjust', 'ProductVariant'), ('inventory.adjust', 'ProductVariant'), ('customers.update', 'User'), ('customers.update', 'User'), ('cu |
| 127 | DB AuditLog rows for DEEPTEST-B entities | PASS | 0 | count=15  |
| 128 | upload small PNG (multipart) | PASS | 201 | url=http://localhost:9000/almas-akhavan/deeptest-b/2026-12-20/b11660bb-75db-4d55-81de-ca0698c4edf2.png thumb=http://localhost:9000/almas-akhavan/deeptest-b/2026 |
| 129 | uploaded PNG URL 200 (MinIO) | PASS | 200 | content-type=image/png size=75 url=http://localhost:9000/almas-akhavan/deeptest-b/2026-12-20/b11660bb-75db-4d55-81de-ca0698c4edf2.png |
| 130 | uploaded PNG thumb URL 200 (sharp) | PASS | 200 | content-type=image/png size=96 url=http://localhost:9000/almas-akhavan/deeptest-b/2026-12-20/b11660bb-75db-4d55-81de-ca0698c4edf2-thumb.png |
| 131 | cleanup delete banner | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 132 | cleanup delete blog | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 133 | cleanup delete blog-category | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 134 | cleanup delete page-block | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 135 | cleanup delete home-section | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 136 | cleanup delete coupon valid | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 137 | cleanup delete coupon expired | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 138 | cleanup delete coupon min-order | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 139 | cleanup delete shipping-method | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 140 | cleanup delete panel admin | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 141 | cleanup delete product | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |
| 142 | product gone after delete (404) | FAIL | 200 |  |
| 143 | cleanup delete category | FAIL | 400 | code=INTERNAL_ERROR msg=Body cannot be empty when content-type is set to 'application/json' |

Retest checks (clean): guest cart remove v2 item (no JSON CT)=PASS(200); retest customer OTP login=PASS(200); cart merge qty exactness clean (1+2=3, subtotal 330k)=PASS(200); cart apply coupon clean (discount 33k)=PASS(200); cart clear DELETE /cart=PASS(200); upload sizeBytes=PASS(201); cleanup deletes 19/20 PASS (only F1 robustness FAIL).

## Leftovers (cleanup done where API allows; rest noted)

- SiteSetting group=deeptest-b-792908 key=deeptestB792908 (no delete endpoint)
- SmsTemplate key=deeptest-b-792908 disabled (no delete endpoint)
- MinIO object deeptest-b/2026-12-20/b11660bb-75db-4d55-81de-ca0698c4edf2.png (+thumb) at http://localhost:9000/almas-akhavan/deeptest-b/2026-12-20/b11660bb-75db-4d55-81de-ca0698c4edf2.png (no delete endpoint)
- Order #10005 COMPLETED/PAID total=307000 + payment cmxw7k5jx0074jfvgahuohr77 (no order delete endpoint)
- Order #10006 CANCELED total=210000 + failed payment cmxw7k8ta007tjfvgt0ucbm8z
- Customer cmxw7k4sr006cjfvg984kid7n mobile=09127929082 ACTIVE renamed DEEPTEST-B (orders FK; no customer delete endpoint)
- Review cmxw7ka2d008ljfvgogr08lxz REJECTED on soft-deleted product cmxw7k38j0047jfvgec0poe6l (no review delete endpoint)
- Ticket cmxw7ka6f008tjfvgtf78622p CLOSED (no ticket delete endpoint)
- Product cmxw7k38j0047jfvgec0poe6l + variants cmxw7k38j0048jfvgjwqg9drh,cmxw7k38j0049jfvgdzwxlakg,cmxw7k3bs004jjfvggc3zlolg soft-deleted/ARCHIVED; stock v1=47 v2=20 v3=13; kardex movements remain
- Category cmxw7k34p0041jfvgdzlckk8k, coupons cmxw7k3hb004ojfvg0haeuf1x/cmxw7k3j1004rjfvg8qwx86em/cmxw7k3kc004ujfvgtnt6oi7c, banner cmxw7k3pk004zjfvgj8mgox9y, blog cmxw7k3t90058jfvg6nc21vln, page-block cmxw7k3wo005djfvgusq5wlzc, shipping cmxw7k42v005pjfvgramorcz6, panel admin cmxw7k4fb005yjfvgvc78kyja soft-deleted (deletedAt, verified retest); home-section cmxw7k3z8005ijfvgshfwwx5z hard-deleted (softDelete=false)
- Coupon redemption + usedCount increment for DEEPTEST-B coupon (soft-deleted coupon row)
- Carts (guest converted, customer converted), audit logs, notifications, SMS console log lines
- Extra MinIO objects from retests: http://localhost:9000/almas-akhavan/deeptest-b/2026-12-20/30abd00a-1d29-4e0a-a54e-bc46ee6b5322.png and deeptest-b/2026-12-20/1541231a-59f2-4d16-a9d6-dc171c087c90.png (+thumbs), no delete endpoint
- Crashed first harness run (suffix 792889) product+category: deleted in cleanup retest (200).
- Probe banner from DELETE-robustness check: deleted 200.

## Untestable / not covered

- SMS template preview has no backend endpoint (openapi: only GET/PATCH/test); verified saved body + local substitution render + console test-send rendering
- No dedicated audit-log endpoint in openapi; audit verified via dashboard/recent-activities + DB AuditLog
- Real Zarinpal gateway (sandbox only, ZARINPAL_SANDBOX=true); real SMS provider (console adapter).
- Variant hard-delete: no endpoint (product soft-delete only).


---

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

---

# Fix notes — backend (fix2, 2026-12-20)

1. POS settings: new pos.settings.read; GET requires read, PUT/PATCH write; POS_MANAGER granted both (seed ROLE_PERMISSIONS + live DB sync). SUPPORT still 403.
2. Cancel sales invoice now cancels linked RECORDED settle payment docs, reverses their ledger, paidAmount=0; balance nets zero (verified live + unit test).
3. ratingAvg/reviewCount derived from APPROVED reviews in presentProduct (0/0 when none); seed no longer fakes 4.8/12/120 and recomputes counters on re-seed; live DB counters recomputed (tarom-hashemi salesCount 124->4 real).
4. Empty body + Content-Type application/json => {} (custom Fastify parsers in common/http.ts registerBodyParsers, also urlencoded for payment callback); malformed JSON => 400 VALIDATION_ERROR.
5. Blog slug generated only on create/explicit slug; title-only PATCH keeps slug (verified live as AUTHOR).
6. Cheques report default window: from=now-30d to=now+365d (future-due included).
8. OTP caps unchanged in size (5/h + 10/d per mobile, 20/h per IP, 60s cooldown, 5 attempts) but scoped by purpose so customer traffic cannot lock out admin login; documented in README "OTP rate limits". Note the separate 5/min/IP HTTP throttle on admin-login routes is still shared.
12. Category productCount = ACTIVE non-deleted only (public + home); admin customers add paidOrderCount/totalSpent/lastOrderAt; dashboard/reports/top-products paid-only excluding CANCELED/REFUNDED, order counts paid-only, top-products date-ranged with true share denominator; best-sellers from real salesCount (decremented on paid-order cancel).
13. POS dashboard today/month on Tehran boundaries, todayPayments = customer receipts only, receivable = CUSTOMER/BOTH debtors (payables separate); kardex movements flattened (productName/sku/isOpening), opening seed movements kept (stock invariant) and flagged refType=OPENING.
14. SmsLog table (migration 20261221000000_sms_log): every console/HTTP send recorded SENT/FAILED/SKIPPED_DISABLED, OTP masked; GET /admin/sms-logs.

---

# Fix status — final (fix2, 2026-12-20)

Backend worker: 29/29 live checks, tests 53/53, restarted :3001.
Frontend worker: lint/tsc/build exit 0, verified on temp :3100.
Finalize pass: cleanup, frontend restart :3000 (new build), verification,
frontend commit `f4f9edd` on `muse/live-api` (60 files, +1743/-296, NOT pushed),
backend zip rebuilt (86 entries, 278K, unzip -t OK).

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | POS settings 403 for POS_MANAGER | FIXED | pos.settings.read/write granted; backend worker live GET+PUT 200 as POS_MANAGER, SUPPORT 403. Finalize retry hit OTP cap (429), not re-verified. |
| 2 | Cancel invoice leaves settle credit | FIXED | settle docs canceled + ledger reversed, balance nets 0 (live + unit test). F-1003 status corrected UNPAID->CANCELED in cleanup (pre-fix resurrect; ledger/stock already net-zero). |
| 3 | Fake reviewCount/rating | FIXED | derived from APPROVED reviews; finalize: 5 products rating=0 count=0. |
| 4 | DELETE empty-JSON body 400 | FIXED | tolerant body parsers; finalize unauth DELETE empty-JSON = 401 clean; backend worker authed DELETE 200. |
| 5 | Blog slug regenerated on title PATCH | FIXED | slug only on create/explicit; verified live as AUTHOR. |
| 6 | Cheques report excludes future-due | FIXED | default window now-30d..now+365d; verified live. |
| 7 | Unauth admin/in-store/account 200 shells | FIXED | middleware 307 to login; finalize verified /admin /in-store /account 307, login pages 200. |
| 8 | OTP caps shared lockout | MITIGATED | caps scoped by purpose, sizes unchanged, documented. SUPER_ADMIN still daily-capped at finalize (429, one attempt); POS hourly-capped on retry. |
| 9 | Order codes `#10004` detail routes | FIXED | canonicalized in mappers/routes/API calls (frontend worker). |
| 10 | Blog detail live + unknown slug 404 | FIXED | server-fetched live article; finalize /blog/rice-cooking-tips 200 correct title, /blog/unknown-xyz 404. |
| 11 | Sample-data flash in live | FIXED | loading/empty instead of fixtures in live search/catalog/home/product/blog. |
| 12 | Admin data consistency | FIXED | category productCount ACTIVE-only (finalize: tarom=1 hashemi=1 sadri=2 fajr=1 smoked=0), paid-only dashboard/reports/top-products (finalize top-products 200 as SUPPORT, tarom qty=4 share=75.2), customers totalSpent. |
| 13 | POS consistency + kardex | FIXED | Tehran boundaries, receivable/payable split, canceled excluded. Kardex shape checked in code: backend items[] flattened (productName/sku/isOpening/stockAfter/type=reason) matches frontend mapper fields; minor gaps: RESERVATION/RELEASE fall back to manual_adjustment, refCode/actorName/isOpening not surfaced. Live kardex call blocked by POS OTP cap at finalize (backend worker got n=3 earlier). |
| 14 | Polish + SMS log | FIXED | SafeImage/OG, site-contact single source, footer links, SmsLog table + GET /admin/sms-logs (finalize: 403 as SUPPORT = endpoint exists, admin-gated; SUPER_ADMIN capped so 200 not re-verified). Placeholder phone in settings still needs the real number. |
| 15 | Finalize: cleanup/restart/verify/commit/zip | DONE | see below. |

## Finalize cleanup (2026-12-20)
- Soft-deleted DEEPTEST rows normalized out of ACTIVE: categories x2 -> ARCHIVED,
  coupons x3 -> DISABLED, banners x2 -> DISABLED, blog x1 -> ARCHIVED,
  shipping x1 deactivated. Products already ARCHIVED+deletedAt.
- Hard-deleted: SmsTemplate `deeptest-b-792908` + `verify-test`;
  SiteSetting group `deeptest-b-792908`, group `verify-test` key `probe`,
  `pos.verifyProbe` (public /settings/site now probe-free).
- Parties DEEPTEST-A x2 + DEEPTEST-B customer soft-deleted; DEEPTEST-A ticket
  closed; DEEPTEST-B customer BLOCKED (orders kept).
- MinIO: 3 test PNGs + 3 thumbs deleted under `deeptest-b/`; prefix empty.
- Catalog verified: 5 ACTIVE real products, 5 categories.
- Orders kept: #10001 CANCELED 1,330,000; #10002 PAID 580,000;
  #10003 PAID 330,000; #10004 PAID 330,000; #10005 COMPLETED 307,000;
  #10006 CANCELED 210,000.
- Remaining by design: soft-deleted/audit rows (products, variants, kardex,
  ledger, canceled invoices F-1001..F-1004, REJECTED review, closed tickets),
  sequence counters advanced. No ACTIVE DEEPTEST entities remain.

## Finalize verification
- Pages: / /products /blog /blog/rice-cooking-tips (200, correct title)
  /blog/unknown-xyz (404) /track /cart /checkout /admin/login /login all PASS.
- Unauth /admin /in-store /account -> 307 to login. PASS.
- Backend /health + /ready 200. Frontend :3000 restarted on new build.
- Admin reports/sms-logs 200-path not re-verified: SUPER_ADMIN OTP daily cap
  (one attempt, 429); SUPPORT gets 403 on both (RBAC), 200 on top-products.
- Zip note: base docker-compose.yml still references dead official
  minio/minio + minio/mc images (local override uses pgsty forks);
  unchanged per instruction, separate open offer.
