# مدل دامنه و نمودار روابط موجودیت‌ها (`01-domain-and-erd.md`)

> قرارداد پایه‌ی تمام جداول:
> - **پول:** `BIGINT` عدد صحیح **تومان** (بدون اعشار).
> - **تاریخ:** `TIMESTAMPTZ` با مقدار **UTC (ISO-8601)**.
> - **موبایل:** `VARCHAR(11)` نرمال‌شده به قالب `09xxxxxxxxx`.
> - **Soft Delete:** فیلد `deleted_at TIMESTAMPTZ NULL` روی موجودیت‌های مرجع (`products`, `product_variants`, `categories`, `customers`, `shipping_methods`, `suppliers`, `blog_posts`, `banners`, `admin_users`). اسناد مالی و `inventory_movements` هیچ‌گاه حذف فیزیکی نمی‌شوند.

## ۱. نمودار ER (Mermaid)

```mermaid
erDiagram
    CUSTOMER ||--o{ ADDRESS : has
    CUSTOMER ||--o{ ORDER : places
    CUSTOMER ||--o{ IN_STORE_INVOICE : buys
    CUSTOMER ||--o{ CHECK : issues
    CUSTOMER ||--o{ RECEIPT : settles
    CUSTOMER ||--o{ REVIEW : writes
    CUSTOMER ||--o{ TICKET : opens
    CUSTOMER ||--o| CART : owns

    CATEGORY ||--o{ CATEGORY : parent
    CATEGORY ||--o{ PRODUCT : classifies
    PRODUCT ||--|{ PRODUCT_VARIANT : has
    PRODUCT ||--o{ REVIEW : receives
    PRODUCT_VARIANT ||--o{ INVENTORY_MOVEMENT : tracks
    PRODUCT_VARIANT ||--o{ CART_ITEM : referenced_by
    PRODUCT_VARIANT ||--o{ ORDER_ITEM : snapshotted_in
    PRODUCT_VARIANT ||--o{ IN_STORE_INVOICE_ITEM : snapshotted_in
    PRODUCT_VARIANT ||--o{ WHOLESALE_PURCHASE_ITEM : restocks

    CART ||--o{ CART_ITEM : contains
    ORDER ||--|{ ORDER_ITEM : contains
    ORDER ||--o{ ORDER_STATUS_HISTORY : logs
    ORDER ||--o{ PAYMENT : paid_via
    ORDER }o--|| SHIPPING_METHOD : uses
    ORDER }o--o| DISCOUNT : applies

    SUPPLIER ||--o{ WHOLESALE_PURCHASE : supplies
    WHOLESALE_PURCHASE ||--|{ WHOLESALE_PURCHASE_ITEM : contains
    IN_STORE_INVOICE ||--|{ IN_STORE_INVOICE_ITEM : contains
    IN_STORE_INVOICE ||--o{ CHECK : linked_to
    IN_STORE_INVOICE ||--o{ RECEIPT : linked_to

    WHOLESALE_REQUEST ||--o{ WHOLESALE_NOTE : tracks
    WHOLESALE_REQUEST }o--o| CUSTOMER : converts_to

    TICKET ||--|{ TICKET_MESSAGE : contains
    ADMIN_USER }o--|| ROLE : assigned
    ROLE ||--o{ ROLE_PERMISSION : grants
    ADMIN_USER ||--o{ AUDIT_LOG : creates
    SMS_TEMPLATE ||--o{ SMS_LOG : renders
```

## ۲. جدول موجودیت‌ها و فیلدها

### `customers` (مشتری یکتا — `D02`)
| فیلد | نوع | اجباری | یکتا | پیش‌فرض | توضیح |
|---|---|---|---|---|---|
| `id` | `UUID/VARCHAR` | بله | PK | generated | شناسه یکتا |
| `full_name` | `VARCHAR(160)` | بله | خیر | — | نام و نام خانوادگی |
| `mobile` | `VARCHAR(11)` | بله | **UNIQUE** | — | کلید طبیعی ادغام (`09xxxxxxxxx`) |
| `email` | `VARCHAR(180)` | خیر | خیر | `NULL` | ایمیل |
| `landline` | `VARCHAR(20)` | خیر | خیر | `NULL` | تلفن ثابت |
| `national_code` | `VARCHAR(10)` | خیر | خیر | `NULL` | کد ملی (الگوریتم Mod-11) |
| `channels` | `JSONB / TEXT[]` | بله | خیر | `['online']` | `online`, `in_store` |
| `group_name` | `VARCHAR(60)` | بله | خیر | `'مشتری آنلاین'` | گروه مشتری |
| `balance` | `BIGINT` | بله | خیر | `0` | قدرمطلق مانده حساب (تومان) |
| `balance_type` | `ENUM` | بله | خیر | `'settled'` | `debtor`, `creditor`, `settled` |
| `status` | `ENUM` | بله | خیر | `'active'` | `active`, `inactive`, `blocked` |
| `note` | `TEXT` | خیر | خیر | `''` | یادداشت داخلی |
| `created_at` / `updated_at` / `deleted_at` | `TIMESTAMPTZ` | بله/خیر | خیر | `NOW()` | زمان‌ها (UTC) |

### `addresses`
| فیلد | نوع | اجباری | پیش‌فرض | توضیح |
|---|---|---|---|---|
| `id` | `UUID` | بله (PK) | generated | شناسه |
| `customer_id` | `UUID` | بله (FK) | — | ارجاع به `customers` |
| `label` | `VARCHAR(80)` | بله | `'آدرس پیش‌فرض'` | عنوان آدرس |
| `province` / `city` | `VARCHAR(80)` | بله | — | استان و شهر |
| `street` | `TEXT` | بله | — | نشانی کامل |
| `postal_code` | `VARCHAR(10)` | بله | — | کد پستی ۱۰ رقمی |
| `is_default` | `BOOLEAN` | بله | `false` | آدرس پیش‌فرض |

### `admin_users`, `roles`, `permissions`, `role_permissions`
- `admin_users`: `id`, `username` (UNIQUE), `password_hash`, `display_name`, `email`, `mobile` (**UNIQUE**, اجباری برای 2FA `D01`), `role_id` (FK), `status` (`active|inactive`), `last_login_at`, `created_at`, `deleted_at`.
- `roles`: `id`, `key` (`super_admin|writer|support`, UNIQUE), `label_fa`, `description`.
- `permissions`: `id`, `key` (UNIQUE، مثل `orders.edit`, `inventory.adjust`, `sms.templates.edit`), `description`.
- `role_permissions`: `role_id` + `permission_id` (Composite PK).

### `categories`
`id`, `name`, `slug` (UNIQUE), `parent_id` (nullable FK → `categories`), `status` (`active|inactive`), `created_at`, `deleted_at`.

### `products` و `product_variants` (`D12`)
- `products`: `id`, `name`, `slug` (UNIQUE), `category_id` (FK), `description`, `images` (`JSONB` آرایه‌ی شناسه‌ی `uploads` / URL), `unit` (`کیسه|بسته|قوطی|کیلوگرم|مثقال`), `quality_grade` (`درجه یک|ممتاز|درجه دو|اقتصادی`), `origin`, `manage_stock` (`BOOLEAN`), `status` (`active|draft`), `rating_avg` (`NUMERIC(2,1)`, کش‌شده از نظرات تأییدشده), `rating_count` (`INT`), `created_at`, `deleted_at`.
- `product_variants`: `id`, `product_id` (FK), `sku` (**UNIQUE**), `weight_label` (مثل `۵ کیلوگرم`), `weight_grams` (`INT`), `price` (`BIGINT` تومان), `original_price` (`BIGINT NULL`), `stock` (**فقط از طریق `inventory_movements` به‌روزرسانی می‌شود**), `low_stock_threshold` (`INT`, پیش‌فرض `10`), `sort_order` (`INT`), `active` (`BOOLEAN`), `deleted_at`.

### `carts` و `cart_items`
- `carts`: `id`, `customer_id` (UNIQUE nullable FK), `guest_token` (nullable UNIQUE), `updated_at`.
- `cart_items`: `id`, `cart_id` (FK), `product_id` (FK), `variant_id` (FK), `quantity` (`INT > 0`), UNIQUE(`cart_id`, `variant_id`).

### `orders`, `order_items`, `order_status_history` (`D03`, `D04`, `D11`)
- `orders`: `id`, `code` (**UNIQUE**، مثل `10025`), `customer_id` (FK), `customer_name` (Snapshot), `customer_mobile` (Snapshot), `shipping_method_id` (nullable FK), **`shipping_method_title_snapshot`**, **`shipping_cost_snapshot`** (`BIGINT`), `shipping_address_snapshot` (`JSONB`), `subtotal` (`BIGINT`), `discount_id` (nullable FK), `discount_amount` (`BIGINT`, پیش‌فرض `0`), `total` (`BIGINT` = `subtotal - discount_amount + shipping_cost_snapshot`), `payment_method` (`VARCHAR(60)`), `status` (`awaiting_payment|pending_review|paid|processing|shipped|delivered|completed|cancelled`), `tracking_code` (`VARCHAR NULL`), `internal_note` (`TEXT`), `idempotency_key` (`VARCHAR UNIQUE NULL`), `created_at`, `updated_at`.
- `order_items`: `id`, `order_id` (FK), `product_id` (FK), `variant_id` (FK), **`sku_snapshot`**, **`title_snapshot`**, **`weight_snapshot`**, `quantity` (`INT`), **`unit_price_snapshot`** (`BIGINT`), `line_total` (`BIGINT`).
- `order_status_history`: `id`, `order_id` (FK), `actor_user_id` (nullable FK), `actor_name`, `from_status`, `to_status`, `summary` (توضیح Diff در ویرایش `D11`), `created_at`.

### `payments` (آنلاین — `D13`)
`id`, `order_id` (FK), `provider` (`'zarinpal'`), `authority` (**UNIQUE**), `ref_id` (`VARCHAR NULL`), `amount` (`BIGINT`), `status` (`pending|success|failed|cancelled`), `failure_reason` (`VARCHAR NULL`), `idempotency_key` (`VARCHAR UNIQUE`), `verified_at` (`TIMESTAMPTZ NULL`), `created_at`.

### `shipping_methods` (`D04`, `A07`)
`id`, `title`, `price` (`BIGINT`), `free_shipping_threshold` (`BIGINT NULL`), `description`, `eta`, `allowed_province` (`VARCHAR NULL`), `allowed_city` (`VARCHAR NULL`), `sort_order` (`INT`), `active` (`BOOLEAN`), `deleted_at`.

### `discounts`
`id`, `title`, `code` (**UNIQUE**, uppercase), `type` (`percentage|fixed|free_shipping`), `value` (`INT`), `min_order_amount` (`BIGINT`), `usage_limit` (`INT NULL`), `used_count` (`INT`), `once_per_customer` (`BOOLEAN`), `start_at` (`TIMESTAMPTZ`), `end_at` (`TIMESTAMPTZ`), `status` (`active|expired|inactive`).

### `reviews` (`D06`, `A02`)
`id`, `product_id` (FK), `customer_id` (FK), `order_id` / `in_store_invoice_id` (اثبات خرید), `author_name`, `rating` (`SMALLINT 1..5`), `comment` (`TEXT`), `status` (`pending|approved|rejected`), `admin_reply` (`TEXT NULL`), `replied_at`, `created_at`.

### `tickets` و `ticket_messages` (`A08`)
- `tickets`: `id`, `code` (**UNIQUE**، مثل `238`), `subject`, `customer_id` (nullable FK), `customer_name`, `customer_mobile`, `department` (`orders|products|shipping|payments`), `priority` (`urgent|high|normal|low`), `status` (`pending_review|answered|completed`), `created_at`, `updated_at`.
- `ticket_messages`: `id`, `ticket_id` (FK), `sender_role` (`customer|support`), `sender_name`, `body` (`TEXT`), `attachment_upload_id` (nullable FK → `uploads`), `created_at`.

### `blog_posts`, `banners`, `page_sections`, `settings`
- `blog_posts`: `id`, `title`, `slug` (UNIQUE), `category` (`buying_guide|tutorial|knowledge`), `author`, `content`, `cover_upload_id`, `views` (`INT`), `status` (`published|draft`), `published_at`, `deleted_at`.
- `banners`: `id`, `title`, `short_text`, `cta_label`, `cta_href`, `placement`, `sort_order`, `image_upload_id`, `image_alt`, `status` (`active|draft`), `publish_at`.
- `page_sections`: `id`, `page_slug`, `section_key`, `title`, `subtitle`, `body_html` (باید sanitize شود), `cta_label`, `cta_href`, `sort_order`, `visible`.
- `settings`: `key` (PK: `general|home|payment_shipping|social|seo|location|in_store`), `value` (`JSONB`), `updated_at`.

### `sms_templates` و `sms_logs` (`D09`, `D14`)
- `sms_templates`: `key` (PK: `customer_otp|admin_otp|account_created|order_created|payment_success|order_status_changed|wholesale_request_received|check_reminder|ticket_reply`), `title`, `event_label`, `body`, `default_body`, `allowed_vars` (`TEXT[]`), `required_vars` (`TEXT[]`), `active` (`BOOLEAN`), `updated_at`.
- `sms_logs`: `id`, `to_mobile`, `template_key` (nullable FK), `rendered_body`, `provider_name`, `provider_message_id`, `status` (`queued|sent|failed`), `error_message` (`TEXT NULL`), `sent_at`.

### `inventory_movements` (`D15` — Append-Only)
`id`, `product_id` (FK), `variant_id` (FK), `type` (`online_sale|in_store_sale|wholesale_purchase|manual_adjustment|return_cancel`), `delta` (`INT`, مثبت ورود / منفی خروج), `stock_after` (`INT >= 0`), `ref_type`, `ref_code`, `reason`, `note`, `actor_user_id` (nullable FK), `actor_name`, `created_at`.

### `in_store_invoices` و `in_store_invoice_items`
- `in_store_invoices`: `id`, `code` (**UNIQUE**، مثل `F-1042`), `customer_id` (FK), `customer_name`, `invoice_date` (`TIMESTAMPTZ`), `discount` (`BIGINT`), `total` (`BIGINT`), `payment_method` (`pos|check|cash|mixed`), `status` (`settled|pending`), `note`, `created_at`.
- `in_store_invoice_items`: `id`, `invoice_id` (FK), `product_id`, `variant_id`, `sku_snapshot`, `title_snapshot`, `weight_snapshot`, `quantity`, `unit_price_snapshot`, `line_total`.

### `suppliers`, `wholesale_purchases`, `wholesale_purchase_items`
- `suppliers`: `id`, `name`, `mobile`, `landline`, `address`, `note`, `deleted_at`.
- `wholesale_purchases`: `id`, `code` (**UNIQUE**، مثل `P-205`), `supplier_id` (FK), `supplier_name`, `purchase_date`, `supplier_invoice_number`, `delivery_status` (`received|pending|ready`), `shipping_cost` (`BIGINT`), `bag_count` (`INT`), `total` (`BIGINT`), `settlement_method` (`transfer|check|cash|mixed`), `status` (`settled|pending`), `stock_updated` (`BOOLEAN`), `note`, `created_at`.
- `wholesale_purchase_items`: `id`, `purchase_id` (FK), `product_id`, `variant_id`, `sku_snapshot`, `title_snapshot`, `weight_snapshot`, `quantity`, `unit_cost_snapshot`, `line_total`.

### `checks` و `receipts` (اسناد پرداخت/دریافت)
- `checks`: `id`, `check_number` (INDEXED), `owner_type` (`customer|supplier`), `owner_id`, `owner_name`, `mobile`, `bank` (`ملی|ملت|صادرات`), `account_number`, `amount` (`BIGINT`), `due_date` (`TIMESTAMPTZ`), `type` (`receivable|payable`), `description`, `status` (`pending|cashed|unpaid`), `reminder_enabled` (`BOOLEAN`), `reminder_days` (`0|1|3|7`), `reminder_sent_at` (`TIMESTAMPTZ NULL`), `related_invoice_code` (`VARCHAR NULL`), `image_upload_id` (nullable FK), `created_at`.
- `receipts`: `id`, `code` (**UNIQUE**، مثل `R-308`), `party_type` (`customer|supplier`), `party_id`, `party_name`, `payment_date`, `method` (`pos|transfer|cash|check`), `amount` (`BIGINT`), `direction` (`receive_from_customer|pay_to_supplier`), `status` (`recorded|pending`), `tracking_number`, `related_invoice_code`, `check_number`, `applied_to_balance` (`BOOLEAN`), `receipt_upload_id` (nullable FK), `description`, `created_at`.

### `wholesale_requests` و `wholesale_notes` (`D05`)
- `wholesale_requests`: `id`, `full_name`, `company_name`, `mobile`, `city`, `product_interest`, `approx_quantity`, `description`, `status` (`new|following_up|contacted|converted|archived`), `converted_customer_id` (nullable FK → `customers`), `created_at`.
- `wholesale_notes`: `id`, `request_id` (FK), `actor_name`, `text`, `created_at`.

### `uploads`, `otp_challenges`, `audit_logs`
- `uploads`: `id`, `storage_key`, `public_url`, `file_name`, `mime_type`, `size_bytes`, `visibility` (`public|private` — تصاویر چک/رسید باید `private` باشند), `uploaded_by`, `created_at`.
- `otp_challenges`: `id`, `subject_type` (`customer|admin`), `subject_id_or_mobile`, `code_hash` (هرگز plaintext ذخیره نشود!), `attempts_left` (`INT`, شروع `5`), `expires_at`, `locked_until` (`TIMESTAMPTZ NULL`), `consumed_at` (`TIMESTAMPTZ NULL`), `created_at`.
- `audit_logs`: `id`, `actor_user_id` (nullable FK), `actor_name`, `action` (مثل `order.updated`, `stock.adjusted`, `auth.admin_login`), `entity_type`, `entity_id`, `diff_summary` (`JSONB`), `ip_address`, `user_agent`, `created_at`.

## ۳. ایندکس‌های پیشنهادی
- `UNIQUE(customers.mobile)`
- `UNIQUE(product_variants.sku)`
- `UNIQUE(orders.code)`, `UNIQUE(in_store_invoices.code)`, `UNIQUE(wholesale_purchases.code)`, `UNIQUE(receipts.code)`, `UNIQUE(tickets.code)`
- `UNIQUE(payments.authority)`, `UNIQUE(payments.idempotency_key)`
- `INDEX(inventory_movements(variant_id, created_at DESC))`
- `INDEX(checks(type, status, due_date))` (برای Job یادآوری روزانه)
- `INDEX(orders(customer_id, created_at DESC))` و `INDEX(orders(status, created_at DESC))`
- `INDEX(wholesale_requests(status, created_at DESC))`
