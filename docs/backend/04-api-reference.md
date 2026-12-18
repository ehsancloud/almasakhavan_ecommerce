# مرجع کامل API و ماتریس ردیابی (`04-api-reference.md`)

> پیشوند همه‌ی مسیرها: **`/api/v1`** (روی `NEXT_PUBLIC_API_BASE_URL`).  
> الگوی خطا در همه‌ی Endpointها: `ApiError { status, code, message, field_errors, request_id }`.  
> قالب لیست صفحه‌بندی‌شده: `{ data: [], meta: { page, per_page, total, total_pages } }`.  
> مشخصات ماشینی هم‌ارز: [openapi.yaml](file:///home/ehsandev/Projects/almasakhavan/docs/backend/openapi.yaml).

---

## ۱. گروه `Auth`
- **`POST /api/v1/auth/customer/otp/request`** (عمومی) — درخواست OTP مشتری.  
  ورودی: `{ "mobile": "09121234567" }` | خروجی: `{ "expires_in": 120 }` | خطا: `RATE_LIMITED`, `VALIDATION_ERROR`.  
  مصرف‌کننده: `src/lib/auth.ts`, `src/components/checkout/checkout-page-content.tsx`.
- **`POST /api/v1/auth/customer/otp/verify`** (عمومی) — تأیید OTP و ورود/ساخت/ادغام حساب (`D03`/`A01`).  
  ورودی: `{ "mobile": "09121234567", "code": "123456", "full_name": "علی محمدی" }` | خطا: `OTP_INVALID`, `OTP_EXPIRED`, `OTP_LOCKED`.
- **`POST /api/v1/auth/customer/logout`** (مشتری) — پایان نشست مشتری. (`services.auth.logoutCustomer`)
- **`POST /api/v1/auth/admin/login`** (عمومی) — مرحله‌ی ۱ ورود ادمین (`D01`).  
  ورودی: `{ "username": "admin", "password": "***", "remember_me": true }` | خروجی: `{ "challenge_id": "chg_1", "masked_mobile": "0912****1122", "expires_in": 120 }`.
- **`POST /api/v1/auth/admin/otp/verify`** (عمومی) — مرحله‌ی ۲ و صدور کوکی `HttpOnly`. خطا: `OTP_INVALID`, `OTP_EXPIRED`, `OTP_LOCKED`.
- **`POST /api/v1/auth/admin/otp/resend`** / **`POST /api/v1/auth/admin/refresh`** / **`POST /api/v1/auth/admin/logout`**.
- **`GET /api/v1/admin/me`** (ادمین) — اطلاعات کاربر فعلی و آرایه‌ی مجوزها. (`services.auth.getAdminMe`)

## ۲. گروه `Storefront`
- **`GET /api/v1/products`** (عمومی) — Query: `page, per_page, sort, q, category, price_min, price_max`. (`services.products.list`)
  ```json
  {
    "data": [{
      "id": "tarom-hashemi",
      "slug": "tarom-hashemi",
      "name": "برنج طارم هاشمی",
      "variants": [
        { "id": "tarom-hashemi-5kg", "sku": "TRM-5KG", "weight_label": "۵ کیلوگرم", "price": 391500, "stock": 18, "active": true }
      ]
    }],
    "meta": { "page": 1, "per_page": 12, "total": 18, "total_pages": 2 }
  }
  ```
- **`GET /api/v1/products/{slug}`** (عمومی) — جزئیات محصول و واریانت‌ها. (`services.products.getBySlug`)
- **`GET /api/v1/categories`** (عمومی) — لیست دسته‌بندی‌ها. (`services.categories.list`)
- **`GET /api/v1/shipping-methods`** (عمومی) — روش‌های ارسال فعال (`D04`). (`services.shippingMethods.listActive`)
  ```json
  [{ "id": "freight", "title": "باربری / تیپاکس", "price": 80000, "free_shipping_threshold": 2500000, "eta": "۲ تا ۴ روز کاری", "active": true }]
  ```
- **`GET /api/v1/cart`** / **`POST /api/v1/cart/merge`** (مشتری) — سبد سروری و ادغام سبد مهمان (`services.cart.getCart`, `mergeGuestCart`).
- **`POST /api/v1/checkout/preview`** (مشتری/مهمان) — تأیید قیمت و موجودی از سرور. خطا: `PRICE_CHANGED`, `OUT_OF_STOCK`. (`services.cart.previewCheckout`)
- **`POST /api/v1/checkout/orders`** (مشتری، هدر `Idempotency-Key` اجباری) — ثبت سفارش. (`services.cart.placeOrder`)
- **`GET /api/v1/account/orders`**, **`GET /api/v1/account/orders/{code}`**, **`POST /api/v1/orders/track`** (مشتری/پیگیری با موبایل).
- **`GET /api/v1/products/{productId}/reviews`**, **`POST /api/v1/reviews`** (مشتری با خرید تأییدشده، `D06`/`A02`). (`services.reviews.submit`)
- **`GET /api/v1/account/tickets`**, **`POST /api/v1/account/tickets`**, **`GET /api/v1/account/tickets/{code}`** (مشتری، `A08`). (`services.tickets.listMine`)
- **`GET /api/v1/blog`**, **`GET /api/v1/blog/{slug}`** (`services.blog.list`).
- **`GET /api/v1/settings/site`**, **`GET /api/v1/banners`**, **`GET /api/v1/pages/{slug}`** (`services.settings.getSitePublic`).
- **`POST /api/v1/wholesale-requests`** (عمومی، با Honeypot و Rate limit — `D05`). (`services.wholesaleRequests.submit`)
  ورودی: `{ "full_name": "مسعود رضایی", "company_name": "رستوران سنتی نگین", "mobile": "09128889900", "city": "تهران", "product_interest": "برنج طارم هاشمی (۱۰ کیلوگرم)", "approx_quantity": "۴۰ کیسه", "description": "ارسال ماهانه" }`.

## ۳. گروه `Payments` (`D13`)
- **`POST /api/v1/payments/zarinpal/create`** (هدر `Idempotency-Key` اجباری) — خروجی: `{ "authority": "A000...", "redirectUrl": "https://payment.zarinpal.com/..." }`. (`services.payments.createPayment`)
- **`POST /api/v1/payments/zarinpal/verify`** (Idempotent) — ورودی: `{ "authority": "A000...", "status": "OK" }` | خروجی: `{ "ok": true, "refId": "987654321", "alreadyVerified": false }` | خطا: `PAYMENT_FAILED`. (`services.payments.verifyPayment`)

## ۴. گروه `Admin-Site`
- **محصولات/دسته‌ها/تخفیف‌ها/وبلاگ:** `GET/POST/PUT/DELETE /api/v1/admin/{products|categories|discounts|blog}` (`products.manage`, `categories.*`, `discounts.*`, `blog.*`).
- **سفارشات (`D11`):** `GET /api/v1/admin/orders` (`orders.view`, `services.orders.listAdmin`), `GET /api/v1/admin/orders/{code}` (`services.orders.getByCode`), `PUT /api/v1/admin/orders/{code}` (`orders.edit` — فقط `super_admin`).
- **مشتریان یکتا (`D02`):** `GET /api/v1/customers` (`services.customers.list`), `GET /api/v1/customers/lookup?mobile=` (`services.customers.lookupByMobile`), `POST/PUT /api/v1/customers`.
- **نظرات (`A02`):** `GET /api/v1/admin/reviews` (`services.reviews.listAdmin`), `PATCH /api/v1/admin/reviews/{id}` (تأیید/رد/پاسخ), `DELETE`.
- **پشتیبانی (`A08`):** `GET /api/v1/admin/tickets` (`services.tickets.listAdmin`), `GET/POST/PATCH /api/v1/admin/tickets/{code}`.
- **تنظیمات و ارسال پویا (`D04`):** `PUT /api/v1/admin/settings/{section}`, `GET/POST/PUT/DELETE /api/v1/admin/shipping-methods`.
- **پیامک (`D09`/`D14`/`A04`):** `GET/PUT /api/v1/admin/sms/config`, `GET /api/v1/admin/sms/templates` (`services.sms.listTemplates`), `PUT /api/v1/admin/sms/templates/{key}`, `POST /api/v1/admin/sms/test` (`services.sms.sendTest`), `GET /api/v1/admin/sms/logs`.
- **گزارش‌ها و اعلان‌ها:** `GET /api/v1/admin/reports/summary` (`services.reports.getAdminSummary`), `GET /api/v1/admin/reports/sales`, `GET /api/v1/admin/notifications` (`services.notifications.list`), `POST /api/v1/admin/notifications/{id}/read`.

## ۵. گروه `Admin-InStore` (فعلاً `super_admin`)
- **فروش حضوری و چک‌ها:** `GET/POST/PUT /api/v1/in-store/invoices` (`services.inStore.listInvoices`), `GET/POST/PUT /api/v1/in-store/checks` (`services.inStore.listChecks`), `POST /api/v1/in-store/checks/{id}/remind` (ارسال دستی فقط برای `receivable`).
- **خرید عمده، پرداخت‌ها و گزارش زنده (`D10`):** `GET/POST/PUT /api/v1/in-store/purchases`, `GET/POST/PUT /api/v1/in-store/payments`, `GET /api/v1/in-store/reports?date_from=&date_to=`.
- **انبار مشترک (`D15`/`A05`):** `GET /api/v1/inventory/levels` (`services.inventory.getLevels`), `GET /api/v1/inventory/movements` (`services.inventory.getMovements`), `POST /api/v1/inventory/adjust` (`services.inventory.adjustStock`).
- **درخواست‌های عمده (`D05`):** `GET /api/v1/in-store/wholesale-requests` (`services.wholesaleRequests.list`), `GET/PATCH /api/v1/in-store/wholesale-requests/{id}`, `POST /api/v1/in-store/wholesale-requests/{id}/convert`.

## ۶. گروه `Uploads`
- **`POST /api/v1/uploads`** (`multipart/form-data` با فیلد `file`, سقف ۵MB, PNG/JPG/PDF) — خروجی: `{ "id": "upl_1", "url": "https://cdn.../file.png", "file_name": "check.png", "mime_type": "image/png", "size_bytes": 124500 }`. (`services.uploads.upload`)

---

## ۷. ماتریس ردیابی (`src/api/services/index.ts` ↔ `src/api/endpoints.ts`)

| ماژول | متد در `ServiceRegistry` | Endpoint در `API_ENDPOINTS` | وضعیت |
|---|---|---|---|
| `auth` | `getAdminMe`, `logoutAdmin`, `logoutCustomer` | `auth.adminMe`, `auth.adminLogout`, `auth.customerLogout` | ✅ منطبق |
| `customers` | `list`, `lookupByMobile` | `customers.list`, `customers.byMobile` | ✅ منطبق |
| `products` | `list`, `getBySlug` | `products.list`, `products.bySlug` | ✅ منطبق |
| `categories` | `list` | `categories.list` | ✅ منطبق |
| `inventory` | `getLevels`, `getMovements`, `adjustStock` | `inventory.levels`, `movements`, `adjust` | ✅ منطبق |
| `orders` | `listAdmin`, `getByCode` | `orders.adminList`, `orders.adminByCode` | ✅ منطبق |
| `cart` | `getCart`, `mergeGuestCart`, `previewCheckout`, `placeOrder` | `cart.get`, `merge`, `previewCheckout`, `placeOrder` | ✅ منطبق |
| `payments` | `createPayment`, `verifyPayment` | `payments.createZarinpal`, `verifyZarinpal` | ✅ منطبق |
| `shippingMethods` | `listActive` | `shippingMethods.listActive` | ✅ منطبق |
| `discounts` | `listAdmin` | `discounts.adminList` | ✅ منطبق |
| `blog` | `list` | `blog.list` | ✅ منطبق |
| `reviews` | `listAdmin`, `submit` | `reviews.adminList`, `reviews.submit` | ✅ منطبق |
| `tickets` | `listAdmin`, `listMine` | `tickets.adminList`, `tickets.myList` | ✅ منطبق |
| `settings` | `getSitePublic` | `settings.sitePublic` | ✅ منطبق |
| `sms` | `listTemplates`, `sendTest` | `sms.templates`, `sms.sendTest` | ✅ منطبق |
| `wholesaleRequests` | `list`, `submit` | `wholesaleRequests.list`, `wholesaleRequests.submit` | ✅ منطبق |
| `inStore` | `listInvoices`, `listChecks` | `inStore.invoices`, `inStore.checks` | ✅ منطبق |
| `reports` | `getAdminSummary` | `reports.adminSummary` | ✅ منطبق |
| `uploads` | `upload` | `uploads.create` | ✅ منطبق |
| `notifications` | `list` | `notifications.list` | ✅ منطبق |

> **مغایرت‌های کشف‌شده و شفاف‌سازی‌شده:** در `API_ENDPOINTS` مسیرهای تکمیلی (مانند `adminLogin`, `adminVerifyOtp`, `adminById`, `inStore.purchases`, `inStore.payments`, `inStore.reports`, `inStore.checkRemind`, `wholesaleRequests.convert`, `notifications.markRead`) از پیش تعریف شده‌اند که هنوز در `ServiceRegistry` wrapper ندارند. این مسیرها باید هنگام اتصال نهایی صفحات به `useApiQuery`/`useApiMutation` به رابط سرویس اضافه شوند تا پوشش ۱۰۰٪ متدهای CRUD برقرار گردد.
