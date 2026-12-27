# بسته‌ی مستندات تحویل فرانت‌اند به تیم بک‌اند — «الماس اخوان»

> این بسته مستقیماً از **کد واقعی فرانت‌اند** (`src/config/`, `src/domain/`, `src/api/`, `src/lib/`) و سند تصمیم‌ها ([DECISIONS.md](file:///home/ehsandev/Projects/almasakhavan/docs/DECISIONS.md)) استخراج شده است.  
> هر تصمیم باز یا نیازمند تأیید با برچسب **«⚠️ نیاز به تأیید»** مشخص شده است.

## ۱. معرفی سه بخش پروژه
1. **فروشگاه آنلاین (Storefront):** مرور و جستجوی محصولات متغیر، سبد خرید مهمان/کاربر، تسویه‌حساب ۵ مرحله‌ای با تأیید OTP، پرداخت زرین‌پال، پیگیری سفارش، ثبت نظر فقط برای خریدار، وبلاگ، فرم درخواست خرید عمده (`/wholesale`) و حساب کاربری (`/account` شامل تیکت پشتیبانی).
2. **پنل مدیریت سایت (`/admin`):** ورود دومرحله‌ای اجباری (رمز ← OTP پیامکی)، داشبورد نقش‌محور، مدیریت محصولات/واریانت‌ها، نظرات، دسته‌بندی‌ها، سفارشات (با ویرایش کامل برای `super_admin`)، مشتریان یکتا، وبلاگ، تخفیف‌ها، گزارش‌ها، پشتیبانی و تنظیمات ۱۰گانه (از جمله روش‌های ارسال پویا و قالب‌های پیامک).
3. **پنل مدیریت حضوری (`/in-store`):** بدون هدر بالا؛ مخصوص `super_admin` (فعلاً ⚠️ نیاز به تأیید برای نقش‌های آتی) شامل داشبورد، فروش حضوری، خرید عمده، **انبار مشترک و کاردکس**، مدیریت چک‌ها (با یادآوری پیامکی فقط برای دریافتی)، پرداخت‌ها، مشتریان یکتا، درخواست‌های عمده‌ی ورودی از سایت، گزارش‌های زنده و تنظیمات فاکتور/چاپ.

## ۲. فهرست فایل‌های این بسته
- [01-domain-and-erd.md](file:///home/ehsandev/Projects/almasakhavan/docs/backend/01-domain-and-erd.md) — موجودیت‌ها، فیلدها، نمودار ER (Mermaid)، کلیدها، ایندکس‌ها، Soft Delete و قواعد Snapshot.
- [02-business-rules.md](file:///home/ehsandev/Projects/almasakhavan/docs/backend/02-business-rules.md) — ماشین‌های حالت، انبار مشترک، مشتری یکتا، تسویه مهمان، قیمت‌گذاری، ارسال پویا، نظرات، یادآوری چک، گزارش‌های زنده و ویرایش سفارش.
- [03-auth-and-permissions.md](file:///home/ehsandev/Projects/almasakhavan/docs/backend/03-auth-and-permissions.md) — جریان ورود مشتری و ادمین (2FA)، نشست، ماتریس دسترسی، `GET /api/v1/admin/me` و `AuditLog`.
- [04-api-reference.md](file:///home/ehsandev/Projects/almasakhavan/docs/backend/04-api-reference.md) — مرجع کامل Endpointها با مثال JSON واقعی از داده‌ی Mock + ماتریس ردیابی سرویس‌ها.
- [openapi.yaml](file:///home/ehsandev/Projects/almasakhavan/docs/backend/openapi.yaml) — مشخصات استاندارد OpenAPI 3.1 همخوان با `src/domain/types`.
- [05-integrations-and-jobs.md](file:///home/ehsandev/Projects/almasakhavan/docs/backend/05-integrations-and-jobs.md) — زرین‌پال، سرویس پیامک و قالب‌ها، Jobهای زمان‌بندی‌شده، آپلود فایل و نیازهای زیرساخت/CORS.
- [06-frontend-contract.md](file:///home/ehsandev/Projects/almasakhavan/docs/backend/06-frontend-contract.md) — قراردادهای مشترک (تومان صحیح، ISO UTC، موبایل `09xxxxxxxxx`، صفحه‌بندی، `ApiError`، Idempotency، Enumها و اعتبارسنجی‌های ایرانی).
- [07-screens-to-endpoints.md](file:///home/ehsandev/Projects/almasakhavan/docs/backend/07-screens-to-endpoints.md) — نگاشت کامل همه‌ی صفحات (`ROUTES.md`) به Endpointها و نقش‌های مجاز.
- [08-open-questions.md](file:///home/ehsandev/Projects/almasakhavan/docs/backend/08-open-questions.md) — سؤال‌های باز برای صاحب محصول و تیم بک‌اند.
- [09-seed-and-test-data.md](file:///home/ehsandev/Projects/almasakhavan/docs/backend/09-seed-and-test-data.md) — حساب‌های دمو، داده‌ی اولیه (Seed) و بازتولید سناریوهای تست.

## ۳. واژه‌نامه
- **واریانت (`ProductVariant`):** بسته‌بندی/وزن مشخص از یک محصول (مثل `۵ کیلوگرم` یا `۱۰ کیلوگرم`) با `sku`، `price`، `original_price` و موجودی مستقل (`D12`).
- **حرکت انبار (`InventoryMovement`):** رکورد تغییرناپذیر (append-only) کاردکس انبار مشترک برای هر افزایش/کاهش موجودی (`D15`).
- **مشتری یکتا (`Customer`):** موجودیت واحد بین فروشگاه، پنل سایت و پنل حضوری با کلید یکتای `mobile` نرمال‌شده (`09xxxxxxxxx`) (`D02`).
- **درخواست عمده (`WholesaleRequest`):** سرنخ ثبت‌شده از فرم `/wholesale` فروشگاه که برای پیگیری دستی وارد `/in-store/wholesale` می‌شود (`D05`).
- **Snapshot:** ذخیره کپی تغییرناپذیر نام، وزن و قیمت واریانت یا روش و هزینه‌ی ارسال در زمان ثبت سفارش/فاکتور.
- **سند دریافت/پرداخت (`Receipt` / `InStorePayment`):** ثبت دریافت وجه از مشتری یا پرداخت به تأمین‌کننده با اثر اختیاری روی مانده‌ی حساب.

## ۴. نحوه‌ی اجرای فرانت‌اند (Mock / Live)
```bash
# 1. کپی فایل متغیرها
cp .env.example .env.local

# 2. حالت آزمایشی (Mock — پیش‌فرض، کد OTP = 123456)
NEXT_PUBLIC_API_MODE=mock npm run dev

# 3. حالت واقعی (Live — اشاره به سرور بک‌اند)
NEXT_PUBLIC_API_MODE=live \
NEXT_PUBLIC_API_BASE_URL=https://api.almasakhavan.ir \
NEXT_PUBLIC_MEDIA_BASE_URL=https://cdn.almasakhavan.ir \
NEXT_PUBLIC_SMS_MODE=live \
npm run build && npm run start
```
همه‌ی درخواست‌های HTTP فقط از طریق `src/api/client.ts` به `${NEXT_PUBLIC_API_BASE_URL}/api/v1/...` ارسال می‌شوند.

## ۵. جدول پوشش تصمیم‌ها (`D01–D15` و `A01–A10`)

| شناسه | موضوع | مستند مرجع |
|---|---|---|
| `D01` | ورود ادمین دومرحله‌ای اجباری (رمز ← OTP) | `03-auth-and-permissions.md`, `02-business-rules.md` |
| `D02` | مشتری یکتا با کلید موبایل | `01-domain-and-erd.md`, `02-business-rules.md` |
| `D03` | تسویه‌حساب مهمان با ایجاد حساب در گام آخر | `02-business-rules.md`, `04-api-reference.md` |
| `D04` | روش‌های ارسال پویا از پنل سایت | `01-domain-and-erd.md`, `02-business-rules.md`, `04-api-reference.md` |
| `D05` | فرم خرید عمده → درخواست در پنل حضوری | `01-domain-and-erd.md`, `02-business-rules.md`, `04-api-reference.md` |
| `D06` | نظرات فقط برای خریداران واقعی | `02-business-rules.md`, `04-api-reference.md` |
| `D07` | عدم وجود هرگونه محاسبه یا فیلد اضافی خارج از «جمع − تخفیف + ارسال» | `02-business-rules.md`, `06-frontend-contract.md` |
| `D08` | یادآوری پیامکی سررسید چک | `02-business-rules.md`, `05-integrations-and-jobs.md` |
| `D09` | قالب‌های پیامک قابل ویرایش از پنل | `01-domain-and-erd.md`, `05-integrations-and-jobs.md` |
| `D10` | گزارش‌های حضوری زنده | `02-business-rules.md`, `04-api-reference.md` |
| `D11` | ویرایش کامل سفارش توسط مدیر کل | `02-business-rules.md`, `04-api-reference.md` |
| `D12` | محصول متغیر (`ProductVariant[]`) | `01-domain-and-erd.md`, `04-api-reference.md` |
| `D13` | پرداخت آنلاین زرین‌پال پشت انتزاع Provider | `05-integrations-and-jobs.md`, `04-api-reference.md` |
| `D14` | پیامک پشت انتزاع Provider | `05-integrations-and-jobs.md` |
| `D15` | انبار مشترک و دفتر حرکت (`InventoryMovement`) | `01-domain-and-erd.md`, `02-business-rules.md` |
| `A01` | OTP مهمان و ادغام با مشتری موجود/حضوری | `02-business-rules.md`, `03-auth-and-permissions.md` |
| `A02` | تأیید ادمین برای نظرات + شرط سفارش پرداخت‌شده | `02-business-rules.md`, `04-api-reference.md` |
| `A03` | یادآوری پیامکی فقط برای چک دریافتی | `02-business-rules.md`, `05-integrations-and-jobs.md` |
| `A04` | مدیریت یکپارچه‌ی قالب پیامک در `/admin/settings/sms` | `05-integrations-and-jobs.md`, `07-screens-to-endpoints.md` |
| `A05` | صفحه‌ی `/in-store/inventory` و فقط‌خواندنی بودن موجودی در فرم محصول | `02-business-rules.md`, `07-screens-to-endpoints.md` |
| `A06` | افزایش خودکار موجودی خرید عمده فقط در وضعیت `received` | `02-business-rules.md` |
| `A07` | هزینه‌ی ثابت + آستانه‌ی ارسال رایگان به‌ازای هر روش | `01-domain-and-erd.md`, `02-business-rules.md` |
| `A08` | تیکت پشتیبانی در `/account/support` فروشگاه | `04-api-reference.md`, `07-screens-to-endpoints.md` |
| `A09` | URLهای API و رسانه فقط از متغیرهای محیطی | `05-integrations-and-jobs.md`, `06-frontend-contract.md` |
| `A10` | OTP ثابت `123456` صرفاً در حالت Mock | `03-auth-and-permissions.md`, `09-seed-and-test-data.md` |
