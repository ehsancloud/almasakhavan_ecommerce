# گزارش جامع QA فرانت‌اند پروژه‌ی «الماس اخوان»

> تاریخ بازبینی: ۱۴۰۴/۰۹/۲۷ (`2026-12-18`)  
> دامنه: فروشگاه اصلی، پنل مدیریت سایت (`/admin`) و پنل مدیریت حضوری (`/in-store`) — مجموعاً **۸۸ مسیر `page.tsx`** (نگاشت کامل در [ROUTES.md](file:///home/ehsandev/Projects/almasakhavan/docs/audit/ROUTES.md)).  
> مرجع نیازمندی‌ها: [DECISIONS.md](file:///home/ehsandev/Projects/almasakhavan/docs/DECISIONS.md) (همه‌ی ۲۵ مورد منطبق).

---

## ۱. مقایسه‌ی Build / Lint / Type-Check / Bundle (قبل و بعد)

| شاخص | قبل از اصلاحات QA | پس از اصلاحات QA |
|---|---|---|
| `npm run build` | `0` خطا (`117/117` صفحه) | `0` خطا (`119/119` صفحه) |
| `npx tsc --noEmit` | `0` خطا | `0` خطا |
| `npm run lint` | `0` خطا، `0` هشدار | `0` خطا، `0` هشدار |
| حجم `.next/static/chunks/` | `3.0M` (بزرگ‌ترین فایل `228K`) | `3.1M` (بزرگ‌ترین فایل `232K` — افزودن صفحات قانونی، Error Boundary و بنر آفلاین) |
| `console.log` / `any` صریح / لورم / مالیات / متن سایه‌ای فیگما | `0` مورد | `0` مورد |

---

## ۲. خلاصه‌ی ایرادها به تفکیک شدت

| شدت | تعداد کل | رفع‌شده | باقی‌مانده (با دلیل) |
|---|---|---|---|
| **P0** (بحرانی) | ۰ | ۰ | ۰ |
| **P1** (مهم) | ۶ | ۶ | ۰ |
| **P2** (متوسط) | ۵ | ۵ | ۰ |
| **P3** (جزئی) | ۳ | ۰ | ۳ |
| **جمع کل** | **۱۴** | **۱۱** | **۳** |

---

## ۳. جدول کامل ایرادها

| شناسه | شدت | مکان | شرح ایراد | علت | رفع انجام‌شده | وضعیت |
|---|---|---|---|---|---|---|
| **QA-01** | **P1** | `src/components/layout/footer.tsx:174,180,186` | سه لینک مرده در فوتر: `/privacy`، `/terms` و `/sitemap`. | صفحات قانونی هنوز ساخته نشده و لینک نقشه سایت بدون `.xml` بود. | صفحات `/privacy` و `/terms` با Canonical/OG ساخته شدند و لینک نقشه سایت به `/sitemap.xml` اصلاح شد. | ✅ رفع شد |
| **QA-02** | **P1** | `src/app/` | نبود `error.tsx` و `global-error.tsx` برای مدیریت خطای ۵۰۰ و Error Boundary سراسری. | فقط `not-found.tsx` پیاده شده بود. | فایل‌های `src/app/error.tsx` و `src/app/global-error.tsx` با رابط فارسی/RTL و دکمه‌ی «تلاش مجدد» اضافه شدند. | ✅ رفع شد |
| **QA-03** | **P1** | `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/payment/`, `src/app/wholesale/page.tsx` | مسیرهای `/payment/*` فاقد `noindex` و `Disallow` بودند؛ `/wholesale` در `sitemap.ts` و فاقد `canonical`/`OG` بود. | افزوده‌شدن صفحات پرداخت و خرید عمده در فازهای اخیر بدون به‌روزرسانی متادیتای سئو. | `src/app/payment/layout.tsx` (`noindex, nofollow`) اضافه شد، `/payment` و `/cart` به `robots.ts`، و `/wholesale`/`/privacy`/`/terms` به `sitemap.ts` افزوده شدند. | ✅ رفع شد |
| **QA-04** | **P1** | `src/app/products/[slug]/page.tsx` | نبود `alternates.canonical`، `openGraph` و داده‌ی ساختاریافته‌ی `Product` JSON-LD در صفحه‌ی محصول. | فقط `title` و `description` تعریف شده بود. | Canonical، OG image و اسکیما `Product` JSON-LD (با escape کردن `<`) به صفحه‌ی محصول اضافه شد. | ✅ رفع شد |
| **QA-05** | **P1** | ۱۰ فایل جدول در `src/components/` | ۶۹ تگ `<th>` بدون صفت `scope="col"`. | نبود صفت دسترس‌پذیری جدول در رندرهای دستی. | به همه‌ی ۶۹ تگ `<th>` در ۱۰ فایل صفت `scope="col"` اضافه شد (`0` مورد باقی‌مانده). | ✅ رفع شد |
| **QA-06** | **P1** | `src/components/in-store/customers/customer-form.tsx` | اعتبارسنجی کد ملی فقط طول ۱۰ رقم را چک می‌کرد، نه الگوریتم کنترل ایرانی (Mod-11). | نبود ماژول متمرکز اعتبارسنج‌های ایرانی. | ماژول `src/lib/validation.ts` (`isValidIranianNationalCode`, `isValidIranianPostalCode`, `isValidIranianSheba`) ساخته و در فرم مشتری حضوری اعمال شد. | ✅ رفع شد |
| **QA-07** | **P2** | `src/lib/orders.ts:42,44` | استفاده از رنگ‌های هاردکد `bg-[#fff4dc] text-[#8a5a00]` و `bg-[#e3efff] text-[#1d4d8f]` برای وضعیت سفارش. | پیاده‌سازی قدیمی پیش از توکن‌های معنایی `globals.css`. | با `bg-warning-soft text-warning-text` و `bg-info-soft text-info-text` جایگزین شدند. | ✅ رفع شد |
| **QA-08** | **P2** | `src/app/layout.tsx` | نبود نمایش وضعیت آفلاین / قطع اینترنت برای کاربر. | عدم وجود شنونده‌ی `online`/`offline`. | کامپوننت `src/components/layout/offline-banner.tsx` (`role="status"`, `aria-live="polite"`) ساخته و در ریشه mount شد. | ✅ رفع شد |
| **QA-09** | **P2** | ۶ فایل دارای `JSON.stringify` در `dangerouslySetInnerHTML` | احتمال شکست تگ `<script>` در صورت وجود `</script>` در متون CMS/آینده. | عدم escape کاراکتر `<`. | در `about/page.tsx`, `blog/page.tsx`, `blog/[slug]/page.tsx`, `contact/page.tsx`, `breadcrumb.tsx` و `products/[slug]/page.tsx` عبارت `.replace(/</g, "\\u003c")` اضافه شد. | ✅ رفع شد |
| **QA-10** | **P2** | `/wholesale`, `/payment`, `/account/support` | نبود فایل `loading.tsx` در سه شاخه‌ی جدید. | افزودن مسیرها پس از ساخت skeletonهای اولیه. | فایل‌های `loading.tsx` برای هر سه مسیر اضافه شدند. | ✅ رفع شد |
| **QA-11** | **P2** | `src/components/admin/ui/modal.tsx` | مودال دارای `Escape` و `aria-modal` بود اما Focus Trap و بازگشت فوکوس به المان قبلی نداشت. | پیاده‌سازی اولیه کیبورد. | Focus Trap روی کلید `Tab`/`Shift+Tab`، فوکوس خودکار به اولین کنترل و بازگرداندن فوکوس هنگام بستن مودال اضافه شد. | ✅ رفع شد |
| **QA-12** | **P3** | بخش‌هایی از فروشگاه (`about`, `footer`, `product-gallery`, `skeleton`) | باقی‌ماندن برخی رنگ‌های hex اختصاصی در بخش‌های تزئینی قدیمی فروشگاه (مثل `#EEF3E4`, `#1D4016`, `#E5EECA`). | گرادیان‌ها و پس‌زمینه‌های اختصاصی تصاویر بنر پیش از توکن‌سازی کامل. | **عمداً تغییر نکرد:** ریسک تغییر بصری در صفحات تصویری تأییدشده بدون مرورگر زنده زیاد است؛ در طراحی بعدی می‌توان آن‌ها را به توکن‌های `globals.css` تبدیل کرد. | ⏳ باقی‌مانده |
| **QA-13** | **P3** | چند کامپوننت بزرگ (>۶۰۰ خط) مثل `sale-form.tsx` (۹۰۴)، `order-detail-view.tsx` (۸۱۸)، `in-store-dashboard-view.tsx` (۷۸۱)، `in-store-settings-view.tsx` (۷۷۴) | طول زیاد فایل‌ها و پیچیدگی نگهداری. | رشد قابلیت‌ها در فازهای ۲ و ۳ (واریانت، ویرایش کامل، یادآوری چک). | **عمداً تغییر نکرد:** برای پرهیز از رگرسیون در فاز QA؛ پیشنهاد می‌شود در اسپرینت refactoring مجزا به زیرکامپوننت شکسته شوند. | ⏳ باقی‌مانده |
| **QA-14** | **P3** | `src/components/admin/settings/pages-editor-view.tsx:193` و `/design-system` | استفاده‌ی موردی از `text-right`/`text-left` (عمدی برای دکمه‌ی پیش‌نمایش راست‌چین/چپ‌چین ادیتور) و باقی‌ماندن مسیر `/design-system` (البته Disallow در `robots.ts`). | نیاز ادیتور متن و سند طراحی داخلی. | در مرحله‌ی استقرار نهایی، محدود کردن `/design-system` به `NODE_ENV !== "production"` پیشنهاد می‌شود. | ⏳ باقی‌مانده |

---

## ۴. بررسی امنیتی و کیفیت کد
- `dangerouslySetInnerHTML`: فقط برای `application/ld+json` استفاده شده و همگی با `.replace(/</g, "\\u003c")` مقاوم‌سازی شدند.
- لینک‌های خارجی (`target="_blank"`): در `footer.tsx` و `contact-map.tsx` همگی دارای `rel="noopener noreferrer"` هستند.
- `console.log` / `any` صریح / متن لورم / متن سایه‌ای فیگما / مالیات و مؤدیان: **۰ مورد**.
- رمز عبور و OTP: هیچ‌گاه در کنسول یا URL قرار نمی‌گیرند (در حالت Mock صرفاً در `sessionStorage` و لاگ آزمایشی `SmsProvider`).
- هشدار خروج با تغییرات ذخیره‌نشده (`beforeunload`) در فرم‌ها: به‌عنوان بهبود UX در فاز API پیشنهاد می‌شود.

---

## ۵. نتیجه‌ی سناریوهای E2E خودکار
ابزار Playwright/Cypress در پروژه نصب نیست؛ به‌جای آن، سه مجموعه‌ی تست Node (`verify_phase1_core`, `verify_phase2`, `verify_phase3`) مستقیم روی ماژول‌های TypeScript کامپایل‌شده اجرا و همگی با موفقیت گذرانده شدند:
1. **`verify_phase1_core`:** محصول متغیر با واریانت‌ها (`D12`)، دفتر انبار مشترک و افزایش خودکار خرید عمده دریافت‌شده (`D15`/`A05`/`A06`)، روش‌های ارسال پویا (`D04`/`A07`) — **`PASS`**.
2. **`verify_phase2`:** ورود 2FA ادمین با قفل ۱۵ دقیقه‌ای و Idle Timeout (`D01`/`A10`)، ادغام مشتری یکتا بر اساس موبایل نرمال‌شده (`D02`)، زرین‌پال idempotent (`D13`)، ویرایش کامل سفارش + دلتای اتمی انبار (`D11`)، نظرات فقط خریدار + صف تأیید (`D06`/`A02`) و ماتریس دسترسی (`AC #6`) — **`PASS`**.
3. **`verify_phase3`:** ۹ قالب پیامک با اعتبارسنجی و پیش‌نمایش زنده‌ی چک (`D09`/`D14`/`A04`)، فرم خرید عمده → درخواست حضوری → تبدیل به مشتری (`D05`)، یادآوری چک دریافتی/پرداختی (`D08`/`A03`)، گزارش‌های حضوری زنده و فیلتر بازه (`D10`)، تیکت مشترک + پیامک پاسخ و `resolveMediaUrl` (`A08`/`A09`) — **`PASS`**.
4. **ریاضیات کد ملی ایرانی:** `0079028748` ← `true`، `1234567890` ← `false`، `1111111111` ← `false` — **`VALIDATION MATH OK`**.

## ۶. موارد باقی‌مانده
- **تست بصری مرورگر (عرض‌های `360 / 768 / 1024 / 1440` و کنسول مرورگر):** به دلیل نبود Playwright/Cypress در پروژه و در دسترس نبودن `DevToolsActivePort` در محیط اجرا، بازبینی چشمی زنده انجام نشد؛ توصیه می‌شود پیش از انتشار، در مرورگر واقعی بررسی شود.
- **موارد P3 ثبت‌شده در جدول:** `QA-12` (رنگ‌های hex تزئینی قدیمی فروشگاه)، `QA-13` (شکستن کامپوننت‌های بزرگ‌تر از ۶۰۰ خط)، `QA-14` (محدودکردن `/design-system` در production).
