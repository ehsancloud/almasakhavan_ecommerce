# نگاشت همه‌ی صفحات به Endpointها (`07-screens-to-endpoints.md`)

> استخراج‌شده از [ROUTES.md](file:///home/ehsandev/Projects/almasakhavan/docs/audit/ROUTES.md) (**۸۸ مسیر `page.tsx`**).

## ۱. فروشگاه و حساب کاربری
| صفحه / مسیر | فایل اصلی | Endpointهای لازم | نقش مجاز |
|---|---|---|---|
| `/` | `src/app/page.tsx` | `GET /settings/site`, `GET /banners`, `GET /products?sort=-sales` | عمومی |
| `/products`, `/products/[slug]` | `src/app/products/**` | `GET /products`, `GET /products/{slug}`, `GET /products/{id}/reviews`, `POST /reviews` | عمومی / خریدار برای نظر |
| `/blog`, `/blog/[slug]` | `src/app/blog/**` | `GET /blog`, `GET /blog/{slug}` | عمومی |
| `/about`, `/contact`, `/privacy`, `/terms` | `src/app/{about,contact,privacy,terms}/page.tsx` | `GET /pages/{slug}`, `GET /settings/site` | عمومی |
| `/wholesale` | `src/components/wholesale/wholesale-form-content.tsx` | `POST /wholesale-requests` | عمومی |
| `/cart` | `src/app/cart/page.tsx` | `GET /cart`, `POST /checkout/preview` | مهمان / مشتری |
| `/checkout` | `src/components/checkout/checkout-page-content.tsx` | `GET /shipping-methods`, `POST /auth/customer/otp/{request,verify}`, `POST /checkout/{preview,orders}`, `POST /payments/zarinpal/create` | مهمان / مشتری |
| `/payment/callback`, `/checkout/{success,failed}` | `src/app/payment/**`, `src/app/checkout/**` | `POST /payments/zarinpal/verify` | عمومی |
| `/track` | `src/app/track/page.tsx` | `POST /orders/track` | عمومی (موبایل + کد سفارش) |
| `/login`, `/register` | `src/app/{login,register}/page.tsx` | `POST /auth/customer/otp/{request,verify}` | عمومی |
| `/account`, `/account/profile` | `src/app/account/**` | `GET /account/orders`, `PUT /customers/{id}` | مشتری |
| `/account/orders`, `/account/orders/[code]` | `src/app/account/orders/**` | `GET /account/orders`, `GET /account/orders/{code}` | مشتری |
| `/account/support`, `/new`, `/[code]` | `src/components/account/account-support-*.tsx` | `GET/POST /account/tickets`, `GET/POST /account/tickets/{code}`, `POST /uploads` | مشتری |

## ۲. پنل مدیریت سایت (`/admin`)
| صفحه / مسیر | Endpointهای اصلی | نقش مجاز |
|---|---|---|
| `/admin/login` | `POST /auth/admin/login`, `POST /auth/admin/otp/{verify,resend}` | عمومی |
| `/admin` | `GET /admin/me`, `GET /admin/reports/summary`, `GET /admin/orders`, `GET /admin/notifications` | همه (نمای نقش‌محور) |
| `/admin/products`, `/new`, `/[id]/edit` | `GET/POST/PUT /admin/products`, `POST /uploads` | `super_admin` |
| `/admin/reviews` | `GET/PATCH/DELETE /admin/reviews` | `super_admin`, `support` |
| `/admin/categories`, `/new`, `/[id]/edit` | `GET/POST/PUT/DELETE /admin/categories` | `super_admin` |
| `/admin/orders`, `/[code]` | `GET /admin/orders`, `GET/PUT /admin/orders/{code}` | `super_admin` (ویرایش) / `support` (مشاهده) |
| `/admin/customers`, `/new`, `/[id]`, `/[id]/edit` | `GET/POST/PUT /customers`, `GET /customers/lookup` | `super_admin` / `support` (مشاهده) |
| `/admin/blog`, `/new`, `/[id]/edit` | `GET/POST/PUT/DELETE /admin/blog`, `POST /uploads` | `super_admin`, `writer` |
| `/admin/discounts`, `/new`, `/[id]/edit` | `GET/POST/PUT/DELETE /admin/discounts` | `super_admin` |
| `/admin/reports` | `GET /admin/reports/{summary,sales}` | `super_admin` |
| `/admin/support`, `/new`, `/[code]` | `GET/POST/PATCH /admin/tickets` | `super_admin`, `support` |
| `/admin/settings/{general,social,admins,seo,location}` | `GET/PUT /admin/settings/{section}` | `super_admin` |
| `/admin/settings/payment-shipping` | `PUT /admin/settings/payment_shipping`, `GET/POST/PUT/DELETE /admin/shipping-methods` | `super_admin` |
| `/admin/settings/sms` | `GET/PUT /admin/sms/{config,templates}`, `POST /admin/sms/test`, `GET /admin/sms/logs` | `super_admin` |
| `/admin/settings/{home,pages,banners,banners/new,banners/[id]/edit}` | `GET/PUT /admin/settings/{section}`, `GET/POST/PUT /banners`, `POST /uploads` | `super_admin`, `writer` |

## ۳. پنل مدیریت حضوری (`/in-store` — فعلاً `super_admin`)
| صفحه / مسیر | Endpointهای اصلی |
|---|---|
| `/in-store` | `GET /in-store/reports`, `GET /in-store/checks`, `GET /in-store/wholesale-requests?status=new` |
| `/in-store/sales`, `/new`, `/[code]/edit` | `GET/POST/PUT /in-store/invoices`, `GET /customers`, `GET /products` |
| `/in-store/purchases`, `/new`, `/[code]/edit` | `GET/POST/PUT /in-store/purchases`, `GET/POST /suppliers` |
| `/in-store/inventory` | `GET /inventory/levels`, `GET /inventory/movements`, `POST /inventory/adjust` |
| `/in-store/checks`, `/new`, `/[id]/edit` | `GET/POST/PUT /in-store/checks`, `POST /in-store/checks/{id}/remind`, `POST /uploads` |
| `/in-store/payments`, `/new`, `/[code]/edit` | `GET/POST/PUT /in-store/payments`, `POST /uploads` |
| `/in-store/customers`, `/new`, `/[id]`, `/[id]/edit` | `GET/POST/PUT /customers`, `GET /customers/lookup` |
| `/in-store/wholesale`, `/[id]` | `GET/PATCH /in-store/wholesale-requests`, `POST /in-store/wholesale-requests/{id}/convert` |
| `/in-store/reports`, `/[slug]` | `GET /in-store/reports?date_from=&date_to=` |
| `/in-store/settings` | `GET/PUT /admin/settings/in_store`, `GET /admin/sms/templates` |
