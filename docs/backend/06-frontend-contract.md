# قرارداد مشترک فرانت‌اند و بک‌اند (`06-frontend-contract.md`)

| محور | قرارداد قطعی | مرجع در کد |
|---|---|---|
| **نسخه و آدرس پایه** | `${NEXT_PUBLIC_API_BASE_URL}/api/v1/...` | `src/config/env.ts`, `src/api/endpoints.ts` |
| **پول** | عدد صحیح **تومان** (`BIGINT`، بدون اعشار و بدون رشته)؛ فرمت‌دهی فقط در UI. محاسبه نهایی: `subtotal - discount + shipping_cost` (`D07`). | `src/domain/types/index.ts`, `src/api/mappers/index.ts` |
| **تاریخ** | **ISO-8601 UTC** در داده (`2025-12-18T11:30:00Z`)؛ تبدیل به شمسی فقط در UI. | `src/api/mappers/index.ts` |
| **موبایل** | رشته‌ی ۱۱ رقمی نرمال‌شده **`09xxxxxxxxx`** (`normalizeIranianMobile`). | `src/domain/validators/index.ts` |
| **صفحه‌بندی و فیلتر** | Query: `page`, `per_page`, `sort` (مثل `-created_at`), `q`, `status`, `date_from`, `date_to`. پاسخ: `{ data: [], meta: { page, per_page, total, total_pages } }`. | `src/domain/types/index.ts` |
| **خطای استاندارد** | `{ status, code, message, field_errors: { [field]: string[] }, request_id }` — نگاشت مستقیم `field_errors` به فرم توسط `mapApiFieldErrors`. | `src/api/errors.ts` |
| **Idempotency** | هدر **`Idempotency-Key`** برای `POST /checkout/orders` و `POST /payments/zarinpal/create`. | `src/api/client.ts` |
| **احراز هویت** | `credentials: "include"` برای کوکی `HttpOnly`؛ `401` → ورود، `403` → صفحه‌ی ۴۰۳. | `src/api/client.ts` |

## کدهای خطای کسب‌وکار (`BusinessErrorCode`)
`NETWORK_ERROR`, `TIMEOUT`, `UNAUTHORIZED`, `FORBIDDEN`, `PERMISSION_DENIED`, `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, `RATE_LIMITED`, `OUT_OF_STOCK`, `INSUFFICIENT_STOCK`, `PRICE_CHANGED`, `PRICE_MISMATCH`, `OTP_INVALID`, `OTP_EXPIRED`, `OTP_LOCKED`, `PAYMENT_FAILED`, `SERVER_ERROR`, `UNKNOWN`.

## Enumها، برچسب فارسی و رنگ معنایی Badge (`src/lib/admin/status.ts` + `src/domain/labels`)
- **سبز (`success`):** `active`, `published`, `delivered`, `completed`, `paid`, `approved`, `in_stock`, `settled`, `cashed`, `recorded`, `ready`, `received`, `converted`.
- **زرد (`warning`):** `processing`, `preparing`, `draft`, `pending`, `pending_review`, `awaiting_payment`, `awaiting_reply`, `low_stock`, `following_up`.
- **آبی (`info`):** `answered`, `shipped`, `open`, `new`, `contacted`.
- **خنثی (`neutral`):** `out_of_stock`, `inactive`, `closed`, `archived`, `expired`.
- **قرمز (`danger`):** `cancelled`, `failed`, `unpaid`, `blocked`, `rejected`.

## اعتبارسنجی‌های ایرانی (الزامی برای تکرار سمت بک‌اند)
- **موبایل:** تبدیل ارقام فارسی/عربی، پشتیبانی از `+98`/`0098`/`98`/`9...`، تطابق `/^09\d{9}$/`.
- **کد ملی (`isValidIranianNationalCode`):** دقیقاً ۱۰ رقم غیرتکراری + رقم کنترل Mod-11.
- **کد پستی (`isValidIranianPostalCode`):** ۱۰ رقم غیرتکراری.
- **شبا (`isValidIranianSheba`):** `IR` + ۲۴ رقم، الگوریتم ISO-7064 Mod-97.
