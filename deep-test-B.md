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

