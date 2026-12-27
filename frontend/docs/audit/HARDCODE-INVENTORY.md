# ممیزی کامل هاردکدها و ثابت‌ها (`HARDCODE-INVENTORY.md`)

> تاریخ ممیزی: ۱۴۰۴/۰۹/۲۷ (`2026-12-18`)  
> هدف: شناسایی همه‌ی داده‌های Mock، ثابت‌های کسب‌وکار، کلیدهای ذخیره، URLها و `enum`ها برای انتقال به لایه‌ی متمرکز تنظیمات و سرویس‌های Mock/Live (بدون تغییر UI).  
> **وضعیت کلی:** لایه‌ی معماری (`src/config`, `src/domain`, `src/api`, `src/mocks`, `src/hooks/queries`) پیاده شد و کلیدها/ثابت‌های کلیدی به آن منتقل شدند؛ آداپتورهای واکنشی باقی‌مانده در `src/lib/*` و ۳۱ فایل خواننده‌ی `src/data/*` برای حفظ دقیق رفتار UI تا روشن شدن سرور API حفظ شده‌اند.

## ۱. کلیدهای `localStorage` / `sessionStorage` پراکنده

| کلید | مکان فعلی | نوع | مقصد جدید |
|---|---|---|---|
| `almasakhavan_cart_v1` | `src/context/cart-context.tsx:33` | Storage key | `STORAGE_KEYS.cart` (`src/lib/config/storage-keys.ts`) |
| `almasakhavan_account_orders_v1` | `src/lib/account-orders.ts:20`, `src/lib/reviews/store.ts:119` | Storage key (تکراری) | `STORAGE_KEYS.accountOrders` |
| `almasakhavan_last_order_v1` | `src/app/payment/callback/page.tsx:43` | Storage key (رشته‌ی مستقیم) | `STORAGE_KEYS.lastOrder` |
| `almasakhavan_admin_blog_v1` | `src/lib/admin/blog-store.ts:15` | Storage key | `STORAGE_KEYS.adminBlog` |
| `almasakhavan_admin_categories_v1` | `src/lib/admin/categories-store.ts:13` | Storage key | `STORAGE_KEYS.adminCategories` |
| `almasakhavan_admin_customers_v1` | `src/lib/admin/customers-store.ts:15` | Storage key | `STORAGE_KEYS.adminCustomers` |
| `almasakhavan_admin_discounts_v1` | `src/lib/admin/discounts-store.ts:16` | Storage key | `STORAGE_KEYS.adminDiscounts` |
| `almasakhavan_admin_orders_v1` | `orders-store.ts:19`, `inventory/store.ts:356`, `reviews/store.ts:143`, `shipping/store.ts:125` | Storage key (۴ بار تکرار) | `STORAGE_KEYS.adminOrders` (`orders-store.ts` منتقل شد ✅) |
| `almasakhavan_admin_products_v1` | `src/lib/admin/products-store.ts:17` | Storage key | `STORAGE_KEYS.adminProducts` |
| `almasakhavan_admin_tickets_v1` | `src/lib/admin/tickets-store.ts:19` | Storage key | `STORAGE_KEYS.adminTickets` |
| `almasakhavan_unified_customers_v1` | `unified-store.ts:14`, `reviews/store.ts:160` | Storage key (تکراری) | `STORAGE_KEYS.unifiedCustomers` |
| `almasakhavan_inventory_movements_v1` | `src/lib/inventory/store.ts:25` | Storage key | `STORAGE_KEYS.inventoryMovements` |
| `almasakhavan_instore_invoices_v1` | `in-store/stores.ts`, `inventory/store.ts:332`, `reviews/store.ts:159` | Storage key (۳ بار تکرار) | `STORAGE_KEYS.inStoreInvoices` |
| `almasakhavan_instore_purchases_v1` | `in-store/stores.ts`, `inventory/store.ts:344` | Storage key | `STORAGE_KEYS.inStorePurchases` |
| `almasakhavan_shipping_methods_v1` | `src/lib/shipping/store.ts:12` | Storage key | `STORAGE_KEYS.shippingMethods` |
| `almasakhavan_payment_tx_v1` | `src/lib/payment/provider.ts:6` | Storage key | `STORAGE_KEYS.paymentTx` (منتقل شد ✅) |
| `almasakhavan_product_reviews_v1` | `src/lib/reviews/store.ts:13` | Storage key | `STORAGE_KEYS.productReviews` (منتقل شد ✅) |
| `almasakhavan_sms_log_v1` / `_config_v1` / `_templates_v1` | `src/lib/sms/provider.ts:12-14` | Storage keys | `STORAGE_KEYS.smsLog`, `smsConfig`, `smsTemplates` (منتقل شد ✅) |
| `almasakhavan_wholesale_requests_v1` | `src/lib/wholesale/store.ts:12` | Storage key | `STORAGE_KEYS.wholesaleRequests` |
| `almasakhavan_wholesale_cooldown_v1` | `src/components/wholesale/wholesale-form-content.tsx:26` | Session key | `STORAGE_KEYS.wholesaleCooldown` |
| `almasakhavan_admin_session_v1` / `_pending_otp_v1` / `_remember_user_v1` | `src/lib/admin/auth.ts:17-19` | Session/Storage keys | `STORAGE_KEYS.adminSession`, `adminPendingOtp`, `adminRememberUser` (منتقل شد ✅) |

## ۲. مقادیر آماری ثابت (Baseline KPIها و «رشد X٪»)

| ثابت | مکان | نوع | مقصد پس از اتصال API |
|---|---|---|---|
| `CUSTOMERS_BASELINE` | `src/lib/admin/customers-store.ts:22` | Mock baseline KPI | `GET /api/admin/customers/stats` |
| `ORDERS_BASELINE` | `src/lib/admin/orders-store.ts:26` | Mock baseline KPI | `GET /api/admin/orders/stats` |
| `CATEGORIES_BASELINE` | `src/lib/admin/categories-store.ts:20` | Mock baseline KPI | `GET /api/admin/categories/stats` |
| `BLOG_BASELINE` | `src/lib/admin/blog-store.ts:22` | Mock baseline KPI | `GET /api/admin/blog/stats` |
| `DISCOUNTS_BASELINE` | `src/lib/admin/discounts-store.ts:23` | Mock baseline KPI | `GET /api/admin/discounts/stats` |
| `TICKETS_BASELINE` | `src/lib/admin/tickets-store.ts:26` | Mock baseline KPI | `GET /api/admin/tickets/stats` |
| `REPORTS_BASELINE` | `src/lib/admin/reports-data.ts:10` | Mock baseline KPI | `GET /api/admin/reports/summary` |
| `IN_STORE_SALES_BASELINE` / `CUSTOMERS` / `PURCHASES` / `CHECKS` / `PAYMENTS` | `src/lib/in-store/stores.ts:93-135` | Mock baseline KPI | `GET /api/in-store/dashboard/stats` |
| برچسب‌های «رشد ۱۵٪ / ۱۲٪ / ۸٪» | `src/components/in-store/dashboard/in-store-dashboard-view.tsx:442,459,467` | UI Mock metric | فیلد `growthLabel` از API داشبورد |

*(توجه: `IN_STORE_REPORTS_BASELINE` در فاز ۳ از محاسبه‌ی گزارش‌های حضوری حذف شد و اکنون گزارش‌ها کاملاً زنده محاسبه می‌شوند.)*

## ۳. ثابت‌های کسب‌وکار و امنیتی

| ثابت | مکان‌های فعلی | مقصد جدید |
|---|---|---|
| طول OTP (`6`)، اعتبار (`120s`)، سقف تلاش (`5`)، قفل (`900s`) | `src/lib/auth.ts:29-35`, `src/lib/admin/auth.ts:22-25` | `APP_CONFIG.otp` (`src/config/app.ts` — `admin/auth.ts` منتقل شد ✅) |
| سقف تلاش پیگیری سفارش (`6`) | `src/lib/account-orders.ts:207` | `APP_CONSTANTS.track.maxAttempts` |
| محدودیت نرخ فرم عمده (`30s`) | `src/components/wholesale/wholesale-form-content.tsx:27` | `APP_CONSTANTS.wholesale.cooldownMs` |
| سقف حجم آپلود (`5MB`) و MIME مجاز | `src/lib/uploads/service.ts:19-26` | `APP_CONSTANTS.uploads` |
| واحد پول (`تومان`) | پراکنده در فرم‌ها و فرمت‌کننده‌ها | `APP_CONSTANTS.currencyLabel` |
| پیشوندهای فاکتور/سند (`F-`, `P-`, `R-`) | `src/lib/in-store/format.ts` و `DEFAULT_IN_STORE_SETTINGS` | `APP_CONSTANTS.documentPrefixes` / تنظیمات سایت از API |
| اندازه‌ی صفحه‌ی لیست‌ها (`5`, `8`, `10`) | کامپوننت‌های `*list-view.tsx` | `APP_CONSTANTS.pagination` |
| کلیدهای Mock و حساب‌های دمو | `src/lib/admin/auth.ts:42-70`, `src/lib/sms/provider.ts:30` | حذف در `API_MODE=live`؛ صرفاً درون Mock Adapter |

## ۴. کامپوننت‌های متصل به `src/data/*` (مجموعاً ۳۱ فایل)

- **صفحه اصلی و چیدمان (۹ فایل):** `header.tsx`, `footer.tsx`, `breadcrumb.tsx`, `not-found-content.tsx`, `home-page-content.tsx`, `promo-banners-section.tsx`, `categories-section.tsx`, `best-sellers-section.tsx`, `category-products-section.tsx` ← مقصد: `GET /api/settings/site` و `GET /api/storefront/home`.
- **محصولات و جستجو (۷ فایل):** `product-card.tsx`, `product-detail-tabs.tsx`, `product-detail-content.tsx`, `price-range-slider.tsx`, `products-catalog.tsx`, `quick-buy-sidebar.tsx`, `search-box.tsx` ← مقصد: `GET /api/products`, `GET /api/products/:slug`.
- **وبلاگ و درباره ما/تماس (۶ فایل):** `blog-card.tsx`, `blog-listing-content.tsx`, `blog-sidebar.tsx`, `blog-post-content.tsx`, `about-page-content.tsx`, `contact-page-content.tsx`, `contact-map.tsx` ← مقصد: `GET /api/blog`, `GET /api/pages/:slug`.
- **سفارش، حساب، پیگیری و عمده (۹ فایل):** `track-page-content.tsx`, `wholesale-form-content.tsx`, `checkout-page-content.tsx`, `payment-result-content.tsx`, `account-nav.tsx`, `account-order-detail-content.tsx` ← مقصد: `settingsService`, `ordersService`, `paymentService`.

## ۵. URLها، تصاویر و `enum`ها

- **URLهای پایه:** در `src/lib/env.ts` متمرکز شدند (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_MEDIA_BASE_URL`, `NEXT_PUBLIC_API_MODE`, `NEXT_PUBLIC_SMS_MODE`, `NEXT_PUBLIC_ADMIN_IDLE_MINUTES`).
- **مسیر تصاویر نسبی (`/logotype.png`, `/21.jpeg` و …):** تابع `resolveMediaUrl()` در `src/lib/media.ts`.
- **نقشه‌ی وضعیت‌ها و برچسب‌های فارسی:** متمرکز در `src/lib/admin/status.ts` (`STATUS_MAP`) و نقش‌ها/مجوزها در `src/lib/admin/permissions.ts` و `src/lib/in-store/permissions.ts`.
- **درخواست‌های HTTP مستقیم (`fetch`/`axios`):** **۰ مورد** در کامپوننت‌ها؛ همه‌ی فراخوانی‌های آینده از `src/lib/api/client.ts` عبور می‌کنند.
- **لینک‌های پیش‌فرض شبکه اجتماعی و نقشه:** `src/components/layout/footer.tsx:24-27` و `src/components/contact/contact-map.tsx:26-27` ← مقصد: خواندن از `GET /api/settings/social` و `GET /api/settings/location`.
