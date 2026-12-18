# احراز هویت، نشست‌ها و ماتریس دسترسی (`03-auth-and-permissions.md`)

## ۱. ورود مشتری (فروشگاه و تسویه‌حساب مهمان — `D03`, `A01`, `A10`)
- **جریان:** `POST /api/v1/auth/customer/otp/request` (ارسال `mobile` نرمال‌شده) ← `POST /api/v1/auth/customer/otp/verify` (دریافت کد ۶ رقمی + `full_name` در صورت کاربر جدید).
- **پارامترها (`src/config/app.ts`):** طول `6` رقم، انقضا `120` ثانیه، سقف تلاش `5`، قفل موقت `900` ثانیه (۱۵ دقیقه)، Rate limit پیشنهادی: حداکثر ۳ درخواست OTP در ۵ دقیقه به‌ازای هر موبایل/IP.
- **حالت Mock (`A10`):** کد `123456` **فقط** وقتی `API_MODE=mock` / `SMS_MODE=mock`. در محیط `live` کد تصادفی رمزنگاری‌شده تولید و **هش آن** در `otp_challenges.code_hash` ذخیره می‌شود.

## ۲. ورود ادمین دومرحله‌ای اجباری (`D01`)
هر دو پنل (`/admin` و `/in-store`) یک صفحه‌ی ورود مشترک (`/admin/login`) دارند. **هیچ نشست معتبری پیش از عبور از مرحله‌ی دوم (OTP) صادر نمی‌شود**؛ حتی با «مرا به خاطر بسپار» (که فقط `username` را پر می‌کند).

```mermaid
sequenceDiagram
    actor A as مدیر
    participant UI as /admin/login
    participant API as Backend API
    participant SMS as SmsProvider
    A->>UI: نام‌کاربری + رمز عبور
    UI->>API: POST /api/v1/auth/admin/login
    API->>API: بررسی رمز و ایجاد OtpChallenge (هش‌شده)
    API->>SMS: ارسال کد ۶ رقمی به admin_users.mobile
    API-->>UI: { challenge_id, masked_mobile, expires_in: 120 }
    Note over UI,API: هیچ کوکی/توکن نشستی در این مرحله صادر نمی‌شود!
    A->>UI: ورود کد ۶ رقمی
    UI->>API: POST /api/v1/auth/admin/otp/verify
    API-->>UI: Set-Cookie (HttpOnly, Secure, SameSite=Lax) + AdminMeResponse
```

- **نشست و امنیت:** پیشنهاد قطعی کوکی `HttpOnly; Secure; SameSite=Lax` + توکن CSRF (یا `Double-Submit Cookie`). فرانت‌اند از `credentials: "include"` در `src/api/client.ts` استفاده می‌کند.
- **Idle Timeout:** پیش‌فرض `30` دقیقه (`NEXT_PUBLIC_ADMIN_IDLE_MINUTES`) — باید سمت سرور نیز با تمدید sliding/refresh کنترل شود.
- **پاسخ به خطاها:** `401` ← پاک‌سازی نشست و هدایت به ورود؛ `403` ← نمایش صفحه‌ی ۴۰۳.

## ۳. پاسخ `GET /api/v1/admin/me`
```json
{
  "id": "adm_super",
  "username": "admin",
  "display_name": "مدیر ارشد",
  "email": "admin@almasakhavan.ir",
  "mobile": "09120001122",
  "role": "super_admin",
  "permissions": [
    "dashboard.view",
    "products.*",
    "reviews.*",
    "categories.*",
    "orders.*",
    "customers.*",
    "blog.*",
    "discounts.*",
    "settings.*",
    "reports.view",
    "support.*",
    "in_store.*"
  ],
  "last_login_at": "2025-12-18T11:30:00Z"
}
```
*(اعمال مجوز باید **همیشه سمت سرور در Middleware هر Endpoint** انجام شود، نه صرفاً در UI.)*

## ۴. ماتریس نقش‌ها و کلیدهای Permission (منطبق با `src/lib/admin/permissions.ts` و `src/lib/in-store/permissions.ts`)

| کلید Permission | `super_admin` (مدیر کل) | `writer` (نویسنده) | `support` (پشتیبان) |
|---|---|---|---|
| `dashboard.view` | ✅ کامل | ✅ محتوا | ✅ سفارش و تیکت |
| `products.*` | ✅ | ❌ | ❌ |
| `reviews.*` (`view/edit/delete/publish/reply`) | ✅ | ❌ | ✅ |
| `categories.*` | ✅ | ❌ | ❌ |
| `orders.view` | ✅ | ❌ | ✅ |
| `orders.edit` / `orders.changeStatus` / `orders.delete` | ✅ | ❌ | ❌ (فقط مشاهده) |
| `customers.view` | ✅ | ❌ | ✅ |
| `customers.create` / `edit` / `delete` | ✅ | ❌ | ❌ |
| `blog.*` | ✅ | ✅ | ❌ |
| `discounts.*` | ✅ | ❌ | ❌ |
| `reports.view` | ✅ | ❌ | ❌ |
| `support.*` | ✅ | ❌ | ✅ |
| `settings.general` / `paymentShipping` / `sms` / `social` / `admins` / `seo` / `location` | ✅ | ❌ | ❌ |
| `settings.banners` / `home` / `pages` | ✅ | ✅ | ❌ |
| `in_store.*` (`sales`, `purchases`, `inventory`, `checks`, `payments`, `customers`, `wholesale`, `reports`, `settings`) | ✅ | ❌ | ❌ *(⚠️ نیاز به تأیید نقش‌های آینده مثل صندوق‌دار/انباردار)* |

## ۵. لاگ ممیزی (`audit_logs`)
رویدادهای الزامی برای ثبت در `audit_logs`:
- ورود موفق/ناموفق/قفل ادمین (`auth.admin_login`, `auth.admin_otp_failed`, `auth.admin_locked`)
- ویرایش کامل سفارش (`order.updated` همراه با Diff و `request_id`)
- هر تعدیل دستی انبار (`inventory.adjusted`)
- تغییر وضعیت چک به وصول‌شده (`check.cashed`)
- تغییر تنظیمات درگاه، روش ارسال، قالب پیامک و سطوح دسترسی (`settings.updated`, `sms.template_updated`, `admin.role_changed`)
- تبدیل درخواست عمده به مشتری (`wholesale.converted`).
