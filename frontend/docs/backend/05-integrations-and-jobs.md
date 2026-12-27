# یکپارچه‌سازی‌های خارجی، Jobها و زیرساخت (`05-integrations-and-jobs.md`)

## ۱. درگاه پرداخت زرین‌پال (`D13`)
```mermaid
sequenceDiagram
    participant UI as فروشگاه
    participant API as Backend API
    participant ZP as ZarinPal
    UI->>API: POST /api/v1/payments/zarinpal/create (Idempotency-Key)
    API->>ZP: request (merchant_id, amount در ریال = toman * 10, callback_url)
    ZP-->>API: authority
    API-->>UI: { authority, redirectUrl }
    UI->>ZP: هدایت کاربر
    ZP-->>UI: /payment/callback?Authority=...&Status=OK|NOK
    UI->>API: POST /api/v1/payments/zarinpal/verify ({ authority, status })
    API->>API: اگر verified_at IS NOT NULL → بازگرداندن نتیجه کش‌شده (Idempotent)
    API->>ZP: verify (merchant_id, authority, amount)
    ZP-->>API: code=100, ref_id
    API-->>UI: { ok: true, refId, alreadyVerified: false }
```
- **نکته‌ی حیاتی واحد پول:** دیتابیس و فرانت‌اند **تومان (صحیح)** هستند؛ زرین‌پال **ریال (`toman * 10`)** دریافت می‌کند. تبدیل فقط درون Adapter بک‌اند انجام شود.
- **حالت‌های خطا:** انصراف (`NOK` → `cancelled`)، Callback تکراری یا رفرش مرورگر (برگشت نتیجه‌ی کش‌شده بدون کسر دوم انبار)، Timeout درگاه (بررسی مجدد توسط Job یا تلاش مجدد از `/account/orders`).
- **آدرس بازگشت:** `${SITE_URL}/payment/callback`.

## ۲. سرویس پیامک و جدول رویداد ↔ قالب (`D09`, `D14`, `A04`)
| کلید قالب | عنوان | رویداد | متغیرهای مجاز (`{var}`) | اجباری |
|---|---|---|---|---|
| `customer_otp` | کد ورود مشتری | ورود / تسویه مهمان | `code` | `{code}` |
| `admin_otp` | کد ورود ادمین | ورود 2FA ادمین | `code` | `{code}` |
| `account_created` | ساخت حساب جدید | عضویت جدید | `name` | — |
| `order_created` | ثبت سفارش | ایجاد سفارش آنلاین | `name`, `order_number`, `amount` | — |
| `payment_success` | پرداخت موفق | Verify زرین‌پال | `name`, `order_number`, `amount`, `tracking_code` | — |
| `order_status_changed` | تغییر وضعیت سفارش | آماده‌سازی/ارسال/تحویل/لغو | `name`, `order_number`, `status`, `tracking_code` | — |
| `wholesale_request_received` | دریافت درخواست عمده | ثبت فرم `/wholesale` | `name`, `city`, `product` | — |
| `check_reminder` | یادآوری سررسید چک | چک دریافتی نزدیک سررسید | `name`, `check_number`, `amount`, `due_date` | — |
| `ticket_reply` | پاسخ جدید به تیکت | پاسخ پشتیبانی | `name`, `ticket_number`, `subject` | — |

- **اعتبارسنجی هنگام ویرایش قالب:** رد متغیر ناشناخته یا آکولاد باز/نامرتب؛ اجبار `{code}` در `customer_otp` و `admin_otp`.
- **`sms_logs`:** وضعیت `queued | sent | failed` همراه با `provider_message_id` و پیام خطا.
- **سیاست خطا/Retry:** برای OTP بدون Retry طولانی (Fail-fast)؛ برای یادآوری/اعلان‌ها حداکثر ۳ بار با Backoff نمایی.
- **هزینه:** هر ورود ادمین الزاماً یک پیامک OTP ارسال می‌کند (`D01`).

## ۳. Jobهای زمان‌بندی‌شده (Cron / Queue)
1. **یادآوری سررسید چک (`D08`/`A03`):** روزانه ساعت `09:00 Asia/Tehran`. ارسال فقط برای `type = receivable`, `status = pending`, `reminder_enabled = true`, `reminder_sent_at IS NULL`, دارای موبایل معتبر و `due_date - reminder_days == today`.
2. **پاک‌سازی OTPهای منقضی و رزروهای پرداخت رهاشده:** هر ۵ تا ۱۵ دقیقه.
3. **هشدار موجودی کم (اختیاری):** روزانه برای واریانت‌هایی که `stock <= low_stock_threshold`.

## ۴. ذخیره‌سازی فایل (`uploads`)
- **انواع مجاز:** تصاویر `image/png`, `image/jpeg`؛ پیوست تیکت شامل `application/pdf` نیز هست. سقف حجم: **`5MB`**.
- **تفکیک دسترسی:** تصاویر محصول/بنر/وبلاگ `public` (خواندن از `MEDIA_BASE_URL`)؛ تصاویر **چک، رسید پرداخت و پیوست تیکت** باید `private` باشند و با Signed URL یا Endpoint احرازشده سرو شوند.

## ۵. هاستینگ و زیرساخت (`A09` — ⚠️ نیاز به تأیید)
- دامنه‌ها: فروشگاه (`almasakhavan.ir`) و API (`api.almasakhavan.ir`) روی یک eTLD+1 برای عملکرد بی‌نقص کوکی `HttpOnly; SameSite=Lax; Domain=.almasakhavan.ir`.
- **CORS:** فعال‌سازی `Access-Control-Allow-Credentials: true` صرفاً برای دامنه‌های مجاز فروشگاه/پنل.
- **کلیدهای محیطی فرانت‌اند:** `NEXT_PUBLIC_API_MODE`, `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_MEDIA_BASE_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SMS_MODE`, `NEXT_PUBLIC_ADMIN_IDLE_MINUTES`, `NEXT_PUBLIC_SENTRY_DSN`.
