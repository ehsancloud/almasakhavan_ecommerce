# Endpoint table

This table is generated from `docs/openapi.json`: **365 operations** across **246 paths**. Canonical business routes are under `/api/v1`; `/health` and `/ready` are intentionally outside the prefix. Frontend compatibility aliases (for example `/in-store/*` for `/pos/*`, `/admin/discounts` for coupons, and `/payments/zarinpal/*`) are included and marked by their paths.

List endpoints accept `page`, `limit`/`per_page` (maximum 100), `q`, `status`, `from`/`date_from`, `to`/`date_to`, and `sort` where applicable. Success responses use `{ success, data, message, meta }`; list `meta` contains both camelCase and snake_case pagination keys. Errors use `{ success:false, error:{ code, message, details }, code, message, field_errors, request_id }`.

| Method | Path | Auth | Purpose / handler |
|---|---|---|---|
| `GET` | `/api/v1/account/orders` | Customer | Account Orders |
| `GET` | `/api/v1/account/orders/{code}` | Customer | Account Order |
| `GET` | `/api/v1/account/tickets` | Customer | Account Tickets |
| `GET` | `/api/v1/account/tickets/{code}` | Customer | Account Ticket |
| `GET` | `/api/v1/admin/admins` | Admin + permission | Admins |
| `POST` | `/api/v1/admin/admins` | Admin + permission | Create Admin |
| `DELETE` | `/api/v1/admin/admins/{id}` | Admin + permission | Delete Admin |
| `PATCH` | `/api/v1/admin/admins/{id}` | Admin + permission | Update Admin |
| `GET` | `/api/v1/admin/banners` | Admin + permission | Banners |
| `POST` | `/api/v1/admin/banners` | Admin + permission | Banners |
| `GET` | `/api/v1/admin/banners/export` | Admin + permission | Banners |
| `DELETE` | `/api/v1/admin/banners/{id}` | Admin + permission | Banners |
| `GET` | `/api/v1/admin/banners/{id}` | Admin + permission | Banners |
| `PATCH` | `/api/v1/admin/banners/{id}` | Admin + permission | Banners |
| `PUT` | `/api/v1/admin/banners/{id}` | Admin + permission | Banners |
| `GET` | `/api/v1/admin/blog` | Admin + permission | Blog Posts |
| `POST` | `/api/v1/admin/blog` | Admin + permission | Blog Posts |
| `GET` | `/api/v1/admin/blog-categories` | Admin + permission | Blog Categories Admin |
| `POST` | `/api/v1/admin/blog-categories` | Admin + permission | Create Blog Category |
| `DELETE` | `/api/v1/admin/blog-categories/{id}` | Admin + permission | Delete Blog Category |
| `PATCH` | `/api/v1/admin/blog-categories/{id}` | Admin + permission | Update Blog Category |
| `GET` | `/api/v1/admin/blog/export` | Admin + permission | Blog Posts |
| `DELETE` | `/api/v1/admin/blog/{id}` | Admin + permission | Blog Posts |
| `GET` | `/api/v1/admin/blog/{id}` | Admin + permission | Blog Posts |
| `PATCH` | `/api/v1/admin/blog/{id}` | Admin + permission | Blog Posts |
| `PUT` | `/api/v1/admin/blog/{id}` | Admin + permission | Blog Posts |
| `GET` | `/api/v1/admin/categories` | Admin + permission | Categories |
| `POST` | `/api/v1/admin/categories` | Admin + permission | Categories |
| `GET` | `/api/v1/admin/categories/export` | Admin + permission | Categories |
| `DELETE` | `/api/v1/admin/categories/{id}` | Admin + permission | Categories |
| `GET` | `/api/v1/admin/categories/{id}` | Admin + permission | Categories |
| `PATCH` | `/api/v1/admin/categories/{id}` | Admin + permission | Categories |
| `PUT` | `/api/v1/admin/categories/{id}` | Admin + permission | Categories |
| `GET` | `/api/v1/admin/contact-messages` | Admin + permission | Contact Messages |
| `POST` | `/api/v1/admin/contact-messages` | Admin + permission | Contact Messages |
| `GET` | `/api/v1/admin/contact-messages/export` | Admin + permission | Contact Messages |
| `DELETE` | `/api/v1/admin/contact-messages/{id}` | Admin + permission | Contact Messages |
| `GET` | `/api/v1/admin/contact-messages/{id}` | Admin + permission | Contact Messages |
| `PATCH` | `/api/v1/admin/contact-messages/{id}` | Admin + permission | Contact Messages |
| `PUT` | `/api/v1/admin/contact-messages/{id}` | Admin + permission | Contact Messages |
| `POST` | `/api/v1/admin/contact-messages/{id}/convert` | Admin + permission | Contact To Ticket |
| `GET` | `/api/v1/admin/coupons` | Admin + permission | Coupons |
| `POST` | `/api/v1/admin/coupons` | Admin + permission | Coupons |
| `GET` | `/api/v1/admin/coupons/export` | Admin + permission | Coupons |
| `DELETE` | `/api/v1/admin/coupons/{id}` | Admin + permission | Coupons |
| `GET` | `/api/v1/admin/coupons/{id}` | Admin + permission | Coupons |
| `PATCH` | `/api/v1/admin/coupons/{id}` | Admin + permission | Coupons |
| `PUT` | `/api/v1/admin/coupons/{id}` | Admin + permission | Coupons |
| `GET` | `/api/v1/admin/customers` | Admin + permission | Customers |
| `GET` | `/api/v1/admin/customers/{id}` | Admin + permission | Customer Detail |
| `PATCH` | `/api/v1/admin/customers/{id}` | Admin + permission | Update Customer |
| `GET` | `/api/v1/admin/dashboard/recent-activities` | Admin + permission | Recent Activities |
| `GET` | `/api/v1/admin/dashboard/recent-orders` | Admin + permission | Recent Orders |
| `GET` | `/api/v1/admin/dashboard/sales-chart` | Admin + permission | Sales Chart |
| `GET` | `/api/v1/admin/dashboard/summary` | Admin + permission | Dashboard Summary |
| `GET` | `/api/v1/admin/dashboard/top-products` | Admin + permission | Top Products |
| `GET` | `/api/v1/admin/discounts` | Admin + permission | Discounts |
| `POST` | `/api/v1/admin/discounts` | Admin + permission | Discounts |
| `DELETE` | `/api/v1/admin/discounts/{id}` | Admin + permission | Discounts |
| `PATCH` | `/api/v1/admin/discounts/{id}` | Admin + permission | Discounts |
| `GET` | `/api/v1/admin/faqs` | Admin + permission | Faqs |
| `POST` | `/api/v1/admin/faqs` | Admin + permission | Faqs |
| `GET` | `/api/v1/admin/faqs/export` | Admin + permission | Faqs |
| `DELETE` | `/api/v1/admin/faqs/{id}` | Admin + permission | Faqs |
| `GET` | `/api/v1/admin/faqs/{id}` | Admin + permission | Faqs |
| `PATCH` | `/api/v1/admin/faqs/{id}` | Admin + permission | Faqs |
| `PUT` | `/api/v1/admin/faqs/{id}` | Admin + permission | Faqs |
| `GET` | `/api/v1/admin/home-sections` | Admin + permission | Home Sections |
| `POST` | `/api/v1/admin/home-sections` | Admin + permission | Home Sections |
| `GET` | `/api/v1/admin/home-sections/export` | Admin + permission | Home Sections |
| `POST` | `/api/v1/admin/home-sections/reorder` | Admin + permission | Reorder Home Sections |
| `DELETE` | `/api/v1/admin/home-sections/{id}` | Admin + permission | Home Sections |
| `GET` | `/api/v1/admin/home-sections/{id}` | Admin + permission | Home Sections |
| `PATCH` | `/api/v1/admin/home-sections/{id}` | Admin + permission | Home Sections |
| `PUT` | `/api/v1/admin/home-sections/{id}` | Admin + permission | Home Sections |
| `GET` | `/api/v1/admin/inventory` | Admin + permission | Inventory |
| `POST` | `/api/v1/admin/inventory/adjust` | Admin + permission | Inventory Adjust Alias |
| `POST` | `/api/v1/admin/inventory/adjustments` | Admin + permission | Inventory Adjustment |
| `GET` | `/api/v1/admin/inventory/export` | Admin + permission | Inventory Export |
| `GET` | `/api/v1/admin/inventory/levels` | Admin + permission | Inventory Levels |
| `GET` | `/api/v1/admin/inventory/movements` | Admin + permission | All Movements |
| `GET` | `/api/v1/admin/inventory/variants/{id}/movements` | Admin + permission | Variant Movements |
| `GET` | `/api/v1/admin/me` | Admin + permission | مشخصات و دسترسی‌های مدیر واردشده |
| `GET` | `/api/v1/admin/newsletter-subscribers` | Admin + permission | Newsletter |
| `POST` | `/api/v1/admin/newsletter-subscribers` | Admin + permission | Newsletter |
| `GET` | `/api/v1/admin/newsletter-subscribers/export` | Admin + permission | Newsletter |
| `DELETE` | `/api/v1/admin/newsletter-subscribers/{id}` | Admin + permission | Newsletter |
| `GET` | `/api/v1/admin/newsletter-subscribers/{id}` | Admin + permission | Newsletter |
| `PATCH` | `/api/v1/admin/newsletter-subscribers/{id}` | Admin + permission | Newsletter |
| `PUT` | `/api/v1/admin/newsletter-subscribers/{id}` | Admin + permission | Newsletter |
| `GET` | `/api/v1/admin/notifications` | Admin + permission | Notifications |
| `POST` | `/api/v1/admin/notifications/read-all` | Admin + permission | Notifications Read All |
| `POST` | `/api/v1/admin/notifications/{id}/read` | Admin + permission | Notification Read |
| `GET` | `/api/v1/admin/orders` | Admin + permission | List Orders |
| `GET` | `/api/v1/admin/orders/export` | Admin + permission | Orders Export |
| `GET` | `/api/v1/admin/orders/{id}` | Admin + permission | Order Detail |
| `PATCH` | `/api/v1/admin/orders/{id}` | Admin + permission | Edit Order |
| `PUT` | `/api/v1/admin/orders/{id}` | Admin + permission | Edit Order Put |
| `GET` | `/api/v1/admin/orders/{id}/print` | Admin + permission | Order Print |
| `PATCH` | `/api/v1/admin/orders/{id}/status` | Admin + permission | Order Status |
| `GET` | `/api/v1/admin/page-blocks` | Admin + permission | Page Blocks |
| `POST` | `/api/v1/admin/page-blocks` | Admin + permission | Page Blocks |
| `GET` | `/api/v1/admin/page-blocks/export` | Admin + permission | Page Blocks |
| `DELETE` | `/api/v1/admin/page-blocks/{id}` | Admin + permission | Page Blocks |
| `GET` | `/api/v1/admin/page-blocks/{id}` | Admin + permission | Page Blocks |
| `PATCH` | `/api/v1/admin/page-blocks/{id}` | Admin + permission | Page Blocks |
| `PUT` | `/api/v1/admin/page-blocks/{id}` | Admin + permission | Page Blocks |
| `GET` | `/api/v1/admin/products` | Admin + permission | List Products |
| `POST` | `/api/v1/admin/products` | Admin + permission | Create Product |
| `POST` | `/api/v1/admin/products/bulk-status` | Admin + permission | Bulk Status |
| `DELETE` | `/api/v1/admin/products/{id}` | Admin + permission | Delete Product |
| `GET` | `/api/v1/admin/products/{id}` | Admin + permission | Get Product |
| `PATCH` | `/api/v1/admin/products/{id}` | Admin + permission | Update Product |
| `PUT` | `/api/v1/admin/products/{id}` | Admin + permission | Update Product Put |
| `POST` | `/api/v1/admin/products/{id}/images` | Admin + permission | Add Product Image |
| `DELETE` | `/api/v1/admin/products/{id}/images/{imageId}` | Admin + permission | Delete Product Image |
| `PATCH` | `/api/v1/admin/products/{id}/images/order` | Admin + permission | Reorder Product Images (`{imageIds}` = all image ids in order, first = primary) |
| `POST` | `/api/v1/admin/products/{id}/variants` | Admin + permission | Add Variant |
| `GET` | `/api/v1/admin/reports` | Admin + permission | Reports |
| `GET` | `/api/v1/admin/reports/export` | Admin + permission | Reports Export |
| `GET` | `/api/v1/admin/reports/sales` | Admin + permission | Reports Sales |
| `GET` | `/api/v1/admin/reports/summary` | Admin + permission | Reports Summary |
| `GET` | `/api/v1/admin/reviews` | Admin + permission | Reviews |
| `PATCH` | `/api/v1/admin/reviews/{id}` | Admin + permission | Review Moderate |
| `GET` | `/api/v1/admin/roles` | Admin + permission | Roles |
| `GET` | `/api/v1/admin/settings` | Admin + permission | Settings |
| `GET` | `/api/v1/admin/settings/{group}` | Admin + permission | Settings Group |
| `PATCH` | `/api/v1/admin/settings/{group}` | Admin + permission | Settings Patch |
| `PUT` | `/api/v1/admin/settings/{group}` | Admin + permission | Settings Put |
| `GET` | `/api/v1/admin/shipping-methods` | Admin + permission | Shipping Methods |
| `POST` | `/api/v1/admin/shipping-methods` | Admin + permission | Shipping Methods |
| `GET` | `/api/v1/admin/shipping-methods/export` | Admin + permission | Shipping Methods |
| `DELETE` | `/api/v1/admin/shipping-methods/{id}` | Admin + permission | Shipping Methods |
| `GET` | `/api/v1/admin/shipping-methods/{id}` | Admin + permission | Shipping Methods |
| `PATCH` | `/api/v1/admin/shipping-methods/{id}` | Admin + permission | Shipping Methods |
| `PUT` | `/api/v1/admin/shipping-methods/{id}` | Admin + permission | Shipping Methods |
| `GET` | `/api/v1/admin/sms-templates` | Admin + permission | Sms Templates |
| `PATCH` | `/api/v1/admin/sms-templates/{key}` | Admin + permission | Sms Template Update |
| `POST` | `/api/v1/admin/sms-templates/{key}/test` | Admin + permission | Sms Template Test |
| `GET` | `/api/v1/admin/sms/templates` | Admin + permission | Sms Templates Alias |
| `POST` | `/api/v1/admin/sms/test` | Admin + permission | Sms Test |
| `GET` | `/api/v1/admin/social-links` | Admin + permission | Social Links |
| `POST` | `/api/v1/admin/social-links` | Admin + permission | Social Links |
| `GET` | `/api/v1/admin/social-links/export` | Admin + permission | Social Links |
| `DELETE` | `/api/v1/admin/social-links/{id}` | Admin + permission | Social Links |
| `GET` | `/api/v1/admin/social-links/{id}` | Admin + permission | Social Links |
| `PATCH` | `/api/v1/admin/social-links/{id}` | Admin + permission | Social Links |
| `PUT` | `/api/v1/admin/social-links/{id}` | Admin + permission | Social Links |
| `GET` | `/api/v1/admin/tickets` | Admin + permission | Tickets |
| `GET` | `/api/v1/admin/tickets/{id}` | Admin + permission | Ticket Detail |
| `PATCH` | `/api/v1/admin/tickets/{id}` | Admin + permission | Ticket Update |
| `POST` | `/api/v1/admin/tickets/{id}/messages` | Admin + permission | Ticket Reply |
| `POST` | `/api/v1/auth/admin/login` | Public / refresh cookie where applicable | ورود مدیر — گام ۱: رمز عبور، سپس کد پیامکی |
| `POST` | `/api/v1/auth/admin/logout` | Customer | Logout Admin |
| `POST` | `/api/v1/auth/admin/otp/resend` | Public / refresh cookie where applicable | Admin Resend |
| `POST` | `/api/v1/auth/admin/otp/verify` | Public / refresh cookie where applicable | ورود مدیر — گام ۲: کد پیامکی |
| `POST` | `/api/v1/auth/admin/refresh` | Public / refresh cookie where applicable | Refresh Admin |
| `POST` | `/api/v1/auth/customer/logout` | Public / refresh cookie where applicable | Logout Customer |
| `POST` | `/api/v1/auth/customer/otp/request` | Public / refresh cookie where applicable | Request Otp Alias |
| `POST` | `/api/v1/auth/customer/otp/verify` | Public / refresh cookie where applicable | Verify Alias |
| `POST` | `/api/v1/auth/logout` | Public / refresh cookie where applicable | Logout |
| `POST` | `/api/v1/auth/otp/request` | Public / refresh cookie where applicable | درخواست کد ورود پیامکی مشتری |
| `POST` | `/api/v1/auth/otp/verify` | Public / refresh cookie where applicable | تأیید کد ورود و صدور توکن |
| `POST` | `/api/v1/auth/refresh` | Public / refresh cookie where applicable | تمدید نشست با چرخش توکن تازه‌سازی |
| `POST` | `/api/v1/auth/register` | Public / refresh cookie where applicable | ثبت‌نام مشتری (نام + موبایل) و ارسال کد |
| `GET` | `/api/v1/banners` | Public | Banners |
| `GET` | `/api/v1/blog` | Public | Blog |
| `GET` | `/api/v1/blog/categories` | Public | Blog Categories |
| `GET` | `/api/v1/blog/{slug}` | Public | Blog Post |
| `DELETE` | `/api/v1/cart` | Guest token or customer | Clear Cart |
| `GET` | `/api/v1/cart` | Guest token or customer | Get Cart |
| `POST` | `/api/v1/cart` | Guest token or customer | Add Item Alias |
| `GET` | `/api/v1/account/wallet` | Customer | موجودی و گردش کیف پول (دفتر تراکنش) |
| `POST` | `/api/v1/account/wallet/deposit` | Customer | شروع شارژ کیف پول از درگاه؛ اعتبار فقط پس از تأیید callback (Idempotency-Key) |
| `GET` | `/api/v1/account/wallet/deposit/callback` | Public | بازگشت از درگاه شارژ — ریدایرکت به حساب کاربری |
| `POST` | `/api/v1/account/wallet/deposit/verify` | Public | تأیید شارژ کیف پول برای API (idempotent) |
| `GET` | `/api/v1/admin/customers/{id}/wallet` | Admin + permission | موجودی و گردش کیف پول مشتری |
| `POST` | `/api/v1/admin/customers/{id}/wallet/adjust` | Admin + permission | اصلاح دستی موجودی کیف پول (ADJUSTMENT در دفتر) |
| `DELETE` | `/api/v1/cart/coupon` | Guest token or customer | حذف کد تخفیف از سبد |
| `POST` | `/api/v1/cart/coupon` | Guest token or customer | Apply Coupon |
| `POST` | `/api/v1/cart/items` | Guest token or customer | Add Item |
| `DELETE` | `/api/v1/cart/items/{id}` | Guest token or customer | Remove Item |
| `PATCH` | `/api/v1/cart/items/{id}` | Guest token or customer | Update Item |
| `POST` | `/api/v1/cart/merge` | Guest token or customer | Merge Cart |
| `GET` | `/api/v1/categories` | Public | Categories |
| `POST` | `/api/v1/checkout` | Guest token or customer | ثبت سفارش و شروع پرداخت (Idempotency-Key پشتیبانی می‌شود) |
| `POST` | `/api/v1/checkout/guest-complete` | Guest token or customer | تکمیل خرید مهمان: تأیید OTP، ساخت حساب، ثبت سفارش |
| `POST` | `/api/v1/checkout/orders` | Guest token or customer | Checkout Orders Alias |
| `POST` | `/api/v1/checkout/preview` | Guest token or customer | Preview |
| `POST` | `/api/v1/contact` | Public | Contact |
| `GET` | `/api/v1/contact-info` | Public | Contact Info |
| `GET` | `/api/v1/customers` | Admin + permission | Customers |
| `GET` | `/api/v1/customers/lookup` | Admin + permission | Customer Lookup |
| `POST` | `/api/v1/discounts/validate` | Guest token or customer | Validate Discount |
