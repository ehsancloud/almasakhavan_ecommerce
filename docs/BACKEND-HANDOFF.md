# راهنمای تحویل فرانت‌اند به تیم بک‌اند (`BACKEND-HANDOFF.md`)

این پروژه بدون وابستگی اضافه (مانند React Query یا Axios) با یک لایه‌ی داده‌ی دوحالته‌ی **Mock / Live** آماده شده است.

## ۱. سوئیچ بین حالت Mock و Live
فایل `.env.example` را به `.env.local` کپی کرده و متغیرها را مقداردهی کنید:
- `NEXT_PUBLIC_API_MODE=mock|live` (پیش‌فرض: `mock`)
- `NEXT_PUBLIC_API_BASE_URL` (آدرس پایه‌ی REST API بدون اسلش انتهایی)
- `NEXT_PUBLIC_MEDIA_BASE_URL` (آدرس پایه‌ی رسانه و فایل‌های آپلودی)
- `NEXT_PUBLIC_SITE_URL` (دامنه‌ی اصلی فروشگاه)
- `NEXT_PUBLIC_SMS_MODE=mock|live` (در حالت `mock` کد OTP ثابت `123456` است)
- `NEXT_PUBLIC_ADMIN_IDLE_MINUTES=30`

## ۲. ساختار لایه‌ی سرویس و تنظیمات
- `src/lib/env.ts`: خوانش متمرکز متغیرهای محیطی.
- `src/lib/config/constants.ts`: ثابت‌های کسب‌وکار (OTP، سقف تلاش، آپلود، پیشوند اسناد، واحد پول، صفحه‌بندی).
- `src/lib/config/storage-keys.ts`: رجیستری یکتای کلیدهای `localStorage` / `sessionStorage`.
- `src/lib/api/errors.ts`: قرارداد `ApiError` شامل خطاهای ناهماهنگی سرور (`PRICE_MISMATCH`, `INSUFFICIENT_STOCK`, `UNAUTHORIZED`, `PERMISSION_DENIED`, `RATE_LIMITED`, …) و نگاشت به پیام فارسی امن.
- `src/lib/api/client.ts`: کلاینت HTTP تایپ‌شده (`apiRequest`) با `credentials: "include"`, Timeout و `Idempotency-Key`.
- `src/lib/services/index.ts`: رجیستری دوحالته‌ی سرویس‌ها (`products`, `shipping`, `customers`, `orders`, `wholesale`, `reviews`, `uploads`, `payment`).
- `src/lib/media.ts`: تابع `resolveMediaUrl()` برای اتصال مسیر تصاویر نسبی به `NEXT_PUBLIC_MEDIA_BASE_URL`.

## ۳. اصل «بک‌اند منبع حقیقت است»
فرانت‌اند صرفاً پیش‌نمایش قیمت، موجودی، تخفیف، هزینه‌ی ارسال و مجوزها را نمایش می‌دهد. هنگام ثبت سفارش، فروش حضوری، خرید عمده و پرداخت، سرور باید همه‌ی مقادیر و مجوزها را از نو بررسی و در صورت مغایرت، پاسخ HTTP مناسب با فیلد `code` برگرداند (مثال: `PRICE_MISMATCH` یا `INSUFFICIENT_STOCK`).

## ۴. مدیریت Cache / Sync
در حالت Mock از `useSyncExternalStore` بومی React 19 استفاده شده است تا بدون هیچ پکیج اضافه‌ای همه‌ی تب‌ها و پنل‌ها به‌صورت زنده همگام باشند. در فاز اتصال API، می‌توانید `services.*` را بدون تغییر رابط کاربری داخل TanStack Query / SWR یا Server Components فراخوانی کنید.

## ۵. زمان‌بندی سمت سرور
- ارسال خودکار پیامک یادآوری سررسید چک (`D08` / `A03`) — صرفاً برای چک‌های `receivable` دارای موبایل معتبر.
- بررسی Honeypot و Rate-limit فرم `/wholesale` (`D05`).
- تأیید تراکنش زرین‌پال (`verifyPayment`) به‌صورت idempotent سمت سرور (`D13`).
- احراز هویت ادمین (2FA OTP اجباری روی هر ورود + قفل ۱۵ دقیقه‌ای + Idle Timeout سمت سرور — `D01`).
