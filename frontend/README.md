# فروشگاه برنج و پنل‌های مدیریت «الماس اخوان»

پروژه‌ی فرانت‌اند Next.js (`16.5.1`، React `19.3.1`، Tailwind CSS `4.3.3`، TypeScript strict) شامل سه بخش:
- **فروشگاه اصلی** (`/`, `/products`, `/cart`, `/checkout`, `/wholesale`, `/blog`, `/account`)
- **پنل مدیریت سایت** (`/admin` — مستندات نقش‌ها در [src/app/admin/README.md](src/app/admin/README.md))
- **پنل مدیریت حضوری** (`/in-store` — مستندات در [src/app/in-store/README.md](src/app/in-store/README.md))

---

## ۱. اجرا در حالت Mock و Live

۱. فایل `.env.example` را به `.env.local` کپی کنید:
```bash
cp .env.example .env.local
```
۲. اجرای محلی در حالت **Mock** (پیش‌فرض، بدون نیاز به بک‌اند):
```bash
NEXT_PUBLIC_API_MODE=mock npm run dev
```
۳. اتصال به بک‌اند **Live**:
```bash
NEXT_PUBLIC_API_MODE=live \
NEXT_PUBLIC_API_BASE_URL=https://api.almasakhavan.ir \
NEXT_PUBLIC_MEDIA_BASE_URL=https://cdn.almasakhavan.ir \
NEXT_PUBLIC_SMS_MODE=live \
npm run build && npm run start
```

> در حالت `live`، آداپتورهای Mock به دلیل `dynamic import` در `src/api/index.ts` وارد باندل اصلی نمی‌شوند.

---

## ۲. ساختار پوشه‌های معماری

```text
src/
  config/         env.ts (اعتبارسنجی محیطی)، app.ts (ثابت‌های قابل override)، routes.ts
  domain/         types/ (DTOها و PaginatedResponse)، enums/، labels/ (برچسب فارسی + رنگ Badge)، validators/
  api/            client.ts (/api/v1 + Idempotency-Key + AbortController + 401/403)،
                  errors.ts (ApiError + field_errors + دیکشنری فارسی)، endpoints.ts، monitoring.ts،
                  mappers/ (DTO ↔ Model: تومان صحیح، ISO UTC، موبایل 09xxxxxxxxx)،
                  services/ (رابط ۲۰ ماژول)، adapters/live/، adapters/mock/، index.ts
  mocks/          مرز داده‌ی Mock (فقط توسط adapters/mock import می‌شود)
  hooks/queries/  useApiQuery، useApiMutation (ابطال کش)، useDebouncedValue
  lib/            آداپتورهای واکنشی فعلی (useSyncExternalStore) و facadeهای سازگار عقب‌رو
```

---

## ۳. راهنمای قدم‌به‌قدم افزودن ماژول / Endpoint جدید

1. **مدل و Enum:** تایپ‌های DTO (`snake_case`) و مدل دامنه را به `src/domain/types/index.ts` و `src/domain/enums/index.ts` (و برچسب فارسی را به `src/domain/labels/index.ts`) اضافه کنید.
2. **Endpoint:** مسیر `/api/v1/...` را در `src/api/endpoints.ts` ثبت کنید.
3. **Mapper:** توابع تبدیل DTO ↔ Model را در `src/api/mappers/index.ts` (تومان صحیح، تاریخ ISO UTC، موبایل نرمال‌شده) بنویسید.
4. **قرارداد سرویس:** رابط ماژول را به `ServiceRegistry` در `src/api/services/index.ts` اضافه کنید.
5. **پیاده‌سازی Mock و Live:** هم‌زمان متد را در `src/api/adapters/live/index.ts` (با `apiRequest`) و `src/api/adapters/mock/index.ts` (از `src/mocks`) پیاده کنید تا TypeScript تطابق قرارداد را تضمین کند.
6. **استفاده در UI:** از `getServices()` همراه با `useApiQuery` / `useApiMutation` و `mapApiFieldErrors` در فرم‌ها استفاده کنید.

---

## ۴. دستورات بررسی کیفیت

```bash
npm run lint          # بررسی ESLint
npm run build         # بیلد تولید و تولید تایپ‌های Next.js
npx tsc --noEmit      # بررسی تایپ‌چک کامل
```
