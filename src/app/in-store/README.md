# پنل مدیریت حضوری فروشگاه برنج الماس اخوان (`/in-store`)

این بخش به‌صورت مستقل از سایت فروشگاه و پنل مدیریت سایت (`/admin`) و با طراحی **بدون هدر بالا** پیاده‌سازی شده است. تمام کامپوننت‌های پایه، فونت (`Modam`)، توکن‌های رنگی (`globals.css`)، سیستم احراز هویت و آپلودر تصویر/خروجی CSV از هسته‌ی موجود پروژه بازاستفاده شده‌اند.

---

## ورود و سطح دسترسی

- احراز هویت از همان صفحه‌ی ورود پنل مدیریت (`/admin/login`) و نشست مشترک `useAdminAuth()` انجام می‌شود.
- کاربر لاگین‌نکرده به‌طور خودکار به `/admin/login?next=/in-store...` هدایت می‌شود.
- در حال حاضر مطابق ماتریس مرکزی [`src/lib/in-store/permissions.ts`](../../lib/in-store/permissions.ts)، فقط نقش **مدیر کل (`super_admin`)** (`admin` / `admin123`) به مسیرهای `/in-store/*` دسترسی دارد و نقش‌های `writer` و `support` صفحه‌ی **۴۰۳** می‌بینند.
- برای افزودن نقش‌های اختصاصی حضوری (مانند صندوقدار یا حسابدار) در آینده، کافی است `IN_STORE_ROLE_PERMISSIONS` در همان فایل ویرایش شود.

---

## نقشه‌ی مسیرها (`/in-store`)

| بخش | مسیرها | توضیح |
|---|---|---|
| داشبورد | `/in-store` | ۴ KPI زنده، عملیات سریع، نمودار دوخطه فروش/پرداخت، چک‌های پیش رو، دونات وضعیت حساب‌ها، آخرین فروش‌ها و نوار وضعیت پایین |
| فروش حضوری | `/in-store/sales` · `/new` · `/[code]/edit` | لیست و فرم فاکتور فروش، افزودن سریع مشتری، محاسبه‌ی زنده، ثبت خودکار چک و نمای چاپ متصل به تنظیمات |
| خرید عمده | `/in-store/purchases` · `/new` · `/[code]/edit` | لیست و فرم خرید از تأمین‌کنندگان، افزودن سریع تأمین‌کننده، هزینه حمل و همگام‌سازی اختیاری موجودی انبار |
| مدیریت چک‌ها | `/in-store/checks` · `/new` · `/[id]/edit` | لیست با نشانگر سررسید نزدیک (کمتر از ۷ روز)، فرم ثبت/ویرایش و تولید خودکار سند پرداخت هنگام وصول |
| پرداخت‌ها | `/in-store/payments` · `/new` · `/[code]/edit` | اسناد دریافت از مشتری / پرداخت به تأمین‌کننده با اثر برگشت‌پذیر روی مانده‌ی مشتری |
| مشتریان | `/in-store/customers` · `/new` · `/[id]` · `/[id]/edit` | لیست مشتریان، فرم ثبت/ویرایش و پروفایل حساب با تب‌های فاکتورها، چک‌ها و پرداخت‌ها |
| گزارش‌ها | `/in-store/reports` · `/[slug]` | ۵ گزارش تجمیع‌شده از داده‌ی مشترک، خروجی CSV (UTF-8 BOM) و صفحه‌ی جزئیات با نمودار SVG |
| تنظیمات | `/in-store/settings` | ۵ زیربخش داخلی (اطلاعات فروشگاه، فاکتور و چاپ، حساب‌ها و پرداخت، اعلان‌ها، مدیران و دسترسی) |

---

## ساختار داده‌ی Mock و اتصال به API واقعی

تمام تایپ‌ها، داده‌های اولیه‌ی سازگار با هم و آداپتورهای واکنشی در پوشه‌ی [`src/lib/in-store/`](../../lib/in-store) متمرکز شده‌اند:

- `types.ts`: قراردادهای TypeScript برای مشتری، تأمین‌کننده، فاکتور فروش، خرید عمده، چک، پرداخت و تنظیمات.
- `mock-data.ts`: داده‌های نمونه‌ی یکپارچه با شناسه‌ها و مبالغ سازگار (برای نمونه `علی محمدی` ← فاکتور `#F-1042` ← چک `#۱۰۰۴۵` و اسناد `#R-308` و `#R-307`).
- `stores.ts`: هوک‌های پایدار بر پایه‌ی `usePersistedSetting` (`localStorage`) و توابع تجمیع زنده‌ی آمار، مانده حساب و گزارش‌ها.
- `format.ts` و `date-filter.ts`: فرمت فارسی/تومان/شمسی، تبدیل تاریخ شمسی به ISO (`parseJalaliToIso`)، شماره‌گذاری خودکار اسناد و تشخیص سررسید نزدیک.

### کلیدهای ذخیره‌سازی Mock (برای جایگزینی با API)

| کلید | آداپتور فعلی | Endpoint پیشنهادی |
|---|---|---|
| `almasakhavan_instore_customers_v1` | `useInStoreCustomers` | `/api/in-store/customers` |
| `almasakhavan_instore_suppliers_v1` | `useInStoreSuppliers` | `/api/in-store/suppliers` |
| `almasakhavan_instore_invoices_v1` | `useInStoreInvoices` | `/api/in-store/sales` |
| `almasakhavan_instore_purchases_v1` | `useInStorePurchases` | `/api/in-store/purchases` |
| `almasakhavan_instore_checks_v1` | `useInStoreChecks` | `/api/in-store/checks` |
| `almasakhavan_instore_payments_v1` | `useInStorePayments` | `/api/in-store/payments` |
| `almasakhavan_instore_settings_v1` | `useInStoreSettings` | `/api/in-store/settings` |

موجودی کاتالوگ محصولات از همان آداپتور پنل سایت (`useAdminProducts` / `incrementAdminProductStock`) خوانده و به‌روزرسانی می‌شود.
