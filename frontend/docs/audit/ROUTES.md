# فهرست کامل مسیرها و وضعیت دسترسی (`ROUTES.md`)

> تاریخ استخراج: ۱۴۰۴/۰۹/۲۷ (`2026-12-18`)  
> تعداد کل `page.tsx`: **۸۸ مسیر** (شامل `/privacy` و `/terms` که در ممیزی QA اضافه شدند)  
> **توجه درباره QA بصری:** ابزار Playwright/Cypress در `package.json` وجود ندارد و `DevToolsActivePort` در این محیط در دسترس نبود؛ بنابراین راستی‌آزمایی منطقی و ساختاری (وجود صفحه، Metadata، `robots`/`noindex`، `sitemap`، Guard دسترسی و نبود لینک مرده) انجام شده و بازبینی چشمی مرورگر در عرض‌های `360 / 768 / 1440` در گزارش QA به‌عنوان مورد باقی‌مانده ثبت شده است.

## ۱) فروشگاه اصلی و صفحات عمومی (`۲۴` مسیر)

| مسیر | نوع | `robots` / SEO | وضعیت |
|---|---|---|---|
| `/` | Static | Index + Canonical | ✅ سالم |
| `/about` | Static | Index + JSON-LD (escaped) | ✅ سالم |
| `/blog` | Static | Index + JSON-LD (escaped) | ✅ سالم |
| `/blog/[slug]` | Dynamic SSG/PPR | Index + Article/FAQ JSON-LD (escaped) | ✅ سالم |
| `/cart` | Static | Disallow در `robots.ts` | ✅ سالم |
| `/checkout` | Static | Disallow در `robots.ts` | ✅ سالم |
| `/checkout/failed` | Static | Disallow | ✅ سالم |
| `/checkout/success` | Static | Disallow | ✅ سالم |
| `/contact` | Static | Index + JSON-LD (escaped) | ✅ سالم |
| `/design-system` | Static | Disallow (صفحه مرجع طراحی) | ⚠️ بهتر است در تولید حذف/محدود شود |
| `/login` | Static | Disallow در `robots.ts` | ✅ سالم |
| `/payment/callback` | Static | `noindex, nofollow` (`payment/layout.tsx`) + Disallow | ✅ رفع شد |
| `/payment/mock-gateway` | Static | `noindex, nofollow` (`payment/layout.tsx`) + Disallow | ✅ رفع شد |
| `/privacy` | Static | Index + Canonical + OG + در `sitemap.ts` | ✅ اضافه شد (رفع لینک مرده) |
| `/products` | Static | Index | ✅ سالم |
| `/products/[slug]` | Dynamic SSG/PPR | Index + Canonical + OG + Product JSON-LD | ✅ ارتقا یافت |
| `/register` | Static | Disallow در `robots.ts` | ✅ سالم |
| `/terms` | Static | Index + Canonical + OG + در `sitemap.ts` | ✅ اضافه شد (رفع لینک مرده) |
| `/track` | Static | Index | ✅ سالم |
| `/wholesale` | Static | Index + Canonical + OG + در `sitemap.ts` | ✅ ارتقا یافت |
| `/account` | Static | `noindex` + Disallow | ✅ سالم |
| `/account/orders` | Static | `noindex` + Disallow | ✅ سالم |
| `/account/orders/[code]` | Dynamic PPR | `noindex` + Disallow | ✅ سالم |
| `/account/profile` | Static | `noindex` + Disallow | ✅ سالم |
| `/account/support` | Static | `noindex` + Disallow | ✅ سالم |
| `/account/support/new` | Static | `noindex` + Disallow | ✅ سالم |
| `/account/support/[code]` | Dynamic PPR | `noindex` + Disallow | ✅ سالم |

*(جمع بخش فروشگاه و حساب کاربری: ۲۷ مسیر)*

## ۲) پنل مدیریت سایت — `/admin` (`۳۹` مسیر، همگی `noindex, nofollow` و Disallow)

| مسیر | مدیر کل (`super_admin`) | نویسنده (`writer`) | پشتیبان (`support`) |
|---|---|---|---|
| `/admin/login` | عمومی (2FA اجباری) | عمومی (2FA اجباری) | عمومی (2FA اجباری) |
| `/admin` | کامل | داشبورد محتوا | داشبورد پشتیبانی |
| `/admin/products`, `/new`, `/[id]/edit` | کامل | ۴۰۳ | ۴۰۳ |
| `/admin/reviews` | کامل | ۴۰۳ | کامل (تأیید/رد/پاسخ/حذف) |
| `/admin/categories`, `/new`, `/[id]/edit` | کامل | ۴۰۳ | ۴۰۳ |
| `/admin/orders`, `/[code]` | کامل (`orders.edit`) | ۴۰۳ | فقط مشاهده |
| `/admin/customers`, `/new`, `/[id]`, `/[id]/edit` | کامل | ۴۰۳ | فقط مشاهده |
| `/admin/blog`, `/new`, `/[id]/edit` | کامل | کامل | ۴۰۳ |
| `/admin/discounts`, `/new`, `/[id]/edit` | کامل | ۴۰۳ | ۴۰۳ |
| `/admin/reports` | مشاهده | ۴۰۳ | ۴۰۳ |
| `/admin/support`, `/new`, `/[code]` | کامل | ۴۰۳ | کامل |
| `/admin/settings` | کامل | ۴۰۳ (هدایت به مجازها) | ۴۰۳ |
| `/admin/settings/general` | کامل | ۴۰۳ | ۴۰۳ |
| `/admin/settings/home` | کامل | کامل | ۴۰۳ |
| `/admin/settings/payment-shipping` | کامل | ۴۰۳ | ۴۰۳ |
| `/admin/settings/sms` | کامل | ۴۰۳ | ۴۰۳ |
| `/admin/settings/social` | کامل | ۴۰۳ | ۴۰۳ |
| `/admin/settings/admins` | کامل | ۴۰۳ | ۴۰۳ |
| `/admin/settings/seo` | کامل | ۴۰۳ | ۴۰۳ |
| `/admin/settings/banners`, `/new`, `/[id]/edit` | کامل | کامل | ۴۰۳ |
| `/admin/settings/location` | کامل | ۴۰۳ | ۴۰۳ |
| `/admin/settings/pages` | کامل | کامل | ۴۰۳ |

## ۳) پنل مدیریت حضوری — `/in-store` (`۲۲` مسیر، همگی `noindex, nofollow` و Disallow)

دسترسی کل بخش فعلاً محدود به **`super_admin`** است (`writer` و `support` → ۴۰۳).

- `/in-store` (داشبورد حضوری)
- `/in-store/sales`, `/in-store/sales/new`, `/in-store/sales/[code]/edit`
- `/in-store/purchases`, `/in-store/purchases/new`, `/in-store/purchases/[code]/edit`
- `/in-store/inventory`
- `/in-store/checks`, `/in-store/checks/new`, `/in-store/checks/[id]/edit`
- `/in-store/payments`, `/in-store/payments/new`, `/in-store/payments/[code]/edit`
- `/in-store/customers`, `/in-store/customers/new`, `/in-store/customers/[id]`, `/in-store/customers/[id]/edit`
- `/in-store/wholesale`, `/in-store/wholesale/[id]`
- `/in-store/reports`, `/in-store/reports/[slug]`
- `/in-store/settings`

## ۴) بررسی لینک‌های مرده و فایل‌های ویژه
- **لینک‌های مرده‌ی کشف و رفع‌شده:** `/privacy` (صفحه ساخته شد)، `/terms` (صفحه ساخته شد)، `/sitemap` (در فوتر به `/sitemap.xml` اصلاح شد).
- **فایل‌های ویژه:** `src/app/not-found.tsx` (۴۰۴)، `src/app/error.tsx` (Error Boundary)، `src/app/global-error.tsx` (۵۰۰)، `src/app/robots.ts`، `src/app/sitemap.ts`، و `loading.tsx` در مسیرهای اصلی و جدید (`/wholesale`, `/payment`, `/account/support`).
- **فایل‌های سیستمی:** `/robots.txt` و `/sitemap.xml` هر دو تولید می‌شوند.
