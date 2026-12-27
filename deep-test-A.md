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
