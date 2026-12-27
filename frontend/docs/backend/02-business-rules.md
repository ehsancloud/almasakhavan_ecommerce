# قوانین کسب‌وکار و ماشین‌های حالت (`02-business-rules.md`)

## ۱. ماشین‌های حالت (State Machines)

### الف) سفارش آنلاین (`orders.status`)
```mermaid
stateDiagram-v2
    [*] --> awaiting_payment
    awaiting_payment --> paid : پرداخت موفق (Verify)
    awaiting_payment --> cancelled : لغو / انقضا
    pending_review --> paid : تأیید پرداخت
    paid --> processing : شروع آماده‌سازی
    processing --> shipped : تحویل به حمل‌ونقل
    shipped --> delivered : تحویل به مشتری
    delivered --> completed : نهایی‌سازی
    paid --> cancelled : لغو (برگشت موجودی)
    processing --> cancelled : لغو (برگشت موجودی)
```
| گذار | نقش مجاز | اثر جانبی |
|---|---|---|
| `awaiting_payment → paid` | سیستم (Verify زرین‌پال) | کسر قطعی انبار (اگر رزرو نشده)، ثبت `paid_at`، ارسال پیامک `payment_success` |
| `paid → processing/shipped/delivered/completed` | `super_admin` | ثبت تاریخچه و پیامک `order_status_changed` |
| `paid/processing → cancelled` | `super_admin` | ثبت حرکت `return_cancel` در انبار + ⚠️ نیاز به تأیید سیاست استرداد وجه |

### ب) پرداخت آنلاین (`payments.status`)
`pending → success | failed | cancelled`. **قانون:** پس از پرشدن `verified_at`، هیچ فراخوانی مجددی وضعیت را تغییر نمی‌دهد (Idempotent).

### ج) چک (`checks.status`)
`pending → cashed | unpaid` و `unpaid → cashed`.  
**اثر جانبی:** انتقال به `cashed` (در صورتی که قبلاً سندی با همان `check_number` ثبت نشده) به‌صورت خودکار یک سند `receipts` با وضعیت `recorded` و روش `check` ایجاد می‌کند.

### د) خرید عمده (`delivery_status` و `status`)
- `delivery_status`: `pending | ready | received`.
- **قاعده‌ی `A06`:** موجودی انبار **فقط** هنگام ثبت یا گذار `delivery_status` به `received` (و وقتی `stock_updated = false`) با حرکت `wholesale_purchase` افزایش می‌یابد. ⚠️ نیاز به تأیید: رفتار معکوس‌سازی اگر سندی از `received` به `pending` برگردانده شود.

### ه) درخواست عمده (`wholesale_requests.status`)
`new → following_up | contacted | converted | archived`.  
تبدیل به `converted` فقط پس از ساخت مشتری جدید یا تأیید صریح اتصال به مشتری موجود مجاز است.

### و) نظر محصول (`reviews.status`)
`pending → approved | rejected`. فقط نظرات `approved` روی صفحه‌ی محصول نمایش داده می‌شوند و `rating_avg` / `rating_count` محصول را بازمحاسبه می‌کنند.

### ز) تیکت پشتیبانی (`tickets.status`)
`pending_review → answered` (با پاسخ پشتیبانی + پیامک `ticket_reply`)، `answered → pending_review` (با پاسخ مشتری)، و `pending_review/answered → completed` (بستن تیکت).

---

## ۲. انبار مشترک (`D15`, `A05`, `A06`)
- **تنها منبع موجودی:** ستون `product_variants.stock` که فقط درون یک تراکنش دیتابیس همراه با درج یک ردیف در `inventory_movements` تغییر می‌کند.
- **انواع حرکت:** `online_sale` (`-`), `in_store_sale` (`-`), `wholesale_purchase` (`+`), `manual_adjustment` (`±` با `reason` اجباری), `return_cancel` (`+`).
- **جلوگیری از موجودی منفی:** استفاده از `SELECT ... FOR UPDATE` روی `product_variants`؛ اگر `stock + delta < 0` ← خطای `422 INSUFFICIENT_STOCK` / `OUT_OF_STOCK`.
- **لحظه‌ی کسر سفارش آنلاین:** ⚠️ **نیاز به تأیید** — پیشنهاد: رزرو موقت ۱۵ دقیقه‌ای هنگام شروع پرداخت در درگاه زرین‌پال و تبدیل به کسر قطعی پس از Verify موفق (در Mock فعلی پس از Callback موفق یک بار کسر می‌شود).

## ۳. مشتری یکتا و ادغام (`D02`, `A01`)
کلید یکتا: **`mobile` نرمال‌شده (`09xxxxxxxxx`)**.
1. **مهمان جدید:** با تأیید OTP حساب `Customer` با `channels: ['online']` ساخته می‌شود.
2. **مهمان با موبایل موجود (مثلاً مشتری حضوری):** پیام «این شماره قبلاً ثبت شده» نمایش داده شده و پس از OTP به همان پرونده متصل و `'online'` به `channels` افزوده می‌شود؛ سبد مهمان با سبد حساب ادغام می‌گردد.
3. **ثبت دستی مشتری در پنل‌ها:** با موبایل تکراری، خطای تکراری با پیشنهاد «مشاهده‌ی پرونده» داده می‌شود.
4. **تبدیل درخواست عمده به مشتری:** اگر موبایل موجود باشد، **ادغام خودکار انجام نمی‌شود** و کاربر باید صراحتاً اتصال را تأیید کند.

## ۴. تسویه‌حساب مهمان (`D03`, `A01`)
```mermaid
sequenceDiagram
    actor G as مهمان
    participant UI as فروشگاه
    participant API as Backend API
    participant SMS as SmsProvider
    participant ZP as ZarinPal
    G->>UI: تکمیل سبد و انتخاب روش ارسال فعال
    UI->>API: POST /api/v1/checkout/preview
    G->>UI: ورود مشخصات، آدرس و موبایل
    UI->>API: POST /api/v1/auth/customer/otp/request
    API->>SMS: ارسال OTP
    G->>UI: ورود کد ۶ رقمی
    UI->>API: POST /api/v1/auth/customer/otp/verify
    API-->>UI: نشست کاربر (ادغام/ساخت مشتری) + پیامک account_created
    UI->>API: POST /api/v1/checkout/orders (Idempotency-Key)
    UI->>API: POST /api/v1/payments/zarinpal/create (Idempotency-Key)
    API-->>UI: redirectUrl درگاه زرین‌پال
    G->>ZP: پرداخت
    ZP-->>UI: /payment/callback?Authority=...&Status=OK
    UI->>API: POST /api/v1/payments/zarinpal/verify
    API-->>UI: ok, ref_id (سفارش paid، انبار کسر)
```

## ۵. قیمت‌گذاری و عدم وجود هزینه‌ی جانبی (`D07`)
$$\text{total} = \max(0,\; \text{subtotal} - \text{discount} + \text{shipping\_cost})$$
- همه‌ی مقادیر **عدد صحیح تومان**. سرور مرجع محاسبه است؛ اگر قیمت ارسالی فرانت‌اند با سرور مغایرت داشت ← `409 PRICE_CHANGED`.
- قواعد کد تخفیف (`discounts`): بازه (`start_at ≤ now ≤ end_at`)، `status = active`، حداقل سبد (`subtotal ≥ min_order_amount`)، سقف کل (`used_count < usage_limit`)، یک‌بار به‌ازای هر مشتری (`once_per_customer`).

## ۶. ارسال پویا (`D04`, `A07`)
- فقط روش‌های `active = true` و منطبق با محدودیت اختیاری `allowed_province`/`allowed_city` نمایش داده می‌شوند.
- اگر `free_shipping_threshold > 0` و `subtotal ≥ free_shipping_threshold` باشد، هزینه ارسال مؤثر `0` است.
- روشی که در سفارش‌ها استفاده شده، قابل حذف فیزیکی نیست (فقط غیرفعال می‌شود). نام و هزینه‌ی روش در سفارش Snapshot می‌شوند.

## ۷. نظرات خریداران (`D06`, `A02`)
- شرط مجاز بودن: کاربر واردشده دارای حداقل یک سفارش آنلاین پرداخت‌شده (`paid|processing|shipped|delivered|completed`) یا فاکتور حضوری تسویه‌شده (`settled`) شامل آن محصول باشد. ⚠️ نیاز به تأیید: اجازه ثبت یک نظر به‌ازای هر محصول یا چند نظر؟
- میانگین امتیاز (`rating_avg`) در سطح **محصول** (نه واریانت) فقط از رکوردهای `approved` محاسبه می‌شود.

## ۸. یادآوری سررسید چک (`D08`, `A03`)
- **مشمول پیامک:** فقط چک‌های `type = receivable`, `status = pending`, `reminder_enabled = true`, `reminder_sent_at IS NULL` و دارای موبایل معتبر `09xxxxxxxxx`.
- چک‌های `payable`: پیامک ندارند (فقط نشانگر داخل پنل).
- **زمان‌بندی پیشنهادی:** Scheduler روزانه ساعت `09:00 Asia/Tehran`؛ بررسی `due_date - reminder_days == today`.
- **جلوگیری از ارسال تکراری:** قفل ردیف + ثبت `reminder_sent_at`. ⚠️ نیاز به تأیید: اگر `due_date` پس از ارسال تغییر کرد، آیا `reminder_sent_at` ریست شود؟

## ۹. گزارش‌های حضوری زنده (`D10`)
- هیچ `baseline` ثابت یا وضعیت ساختگی «آماده» در API نباید باشد؛ همه‌ی آمار مستقیماً با کوئری روی بازه‌ی `date_from..date_to` محاسبه می‌شوند:
  - `totalSales = SUM(in_store_invoices.total)`
  - `invoiceCount = COUNT(in_store_invoices)`
  - `averageSale = invoiceCount > 0 ? ROUND(totalSales / invoiceCount) : 0`
  - `receivableBalance = SUM(customers.balance WHERE balance_type = 'debtor')`
  - `sharePercent` در گزارش فروش محصولات = `(product_revenue / total_revenue) * 100`.

## ۱۰. ویرایش کامل سفارش توسط ادمین (`D11`)
- فقط دارای مجوز `orders.edit` (`super_admin`).
- فیلدهای قابل ویرایش: `status`, `items` (با واریانت), `customer_name`, `customer_mobile`, `shipping_address`, `shipping_method`, `shipping_cost`, `discount`, `payment_method`, `internal_note`.
- بازمحاسبه سمت سرور، اعمال **دلتای خالص انبار** در یک تراکنش (`newQty - oldQty`) و ثبت یک ردیف تغییرناپذیر در `order_status_history` با نام کاربر و خلاصه‌ی Diff.
- ⚠️ نیاز به تأیید: اگر جمع کل پس از ویرایش بیشتر یا کمتر از مبلغ پرداخت‌شده در درگاه باشد، تسویه/استرداد مابه‌التفاوت به‌صورت دستی است یا سند حسابداری می‌سازد؟
