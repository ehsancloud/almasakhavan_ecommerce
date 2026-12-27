# Entity relationship diagram

The authoritative schema is `prisma/schema.prisma`. This Mermaid diagram shows the major aggregates and relationships; scalar fields, indexes, enums, soft-delete columns, and audit timestamps are in Prisma.

```mermaid
erDiagram
  ROLE ||--o{ ROLE_PERMISSION : grants
  PERMISSION ||--o{ ROLE_PERMISSION : included_in
  ROLE ||--o{ USER : assigned_to
  USER ||--o{ OTP_CODE : receives
  USER ||--o{ REFRESH_TOKEN : owns
  USER ||--o{ ADDRESS : owns
  USER ||--o| PARTY : linked_party
  USER ||--o{ CART : owns
  USER ||--o{ ORDER : places
  USER ||--o{ REVIEW : writes
  USER ||--o{ WISHLIST_ITEM : saves
  USER ||--o{ TICKET : opens
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ AUDIT_LOG : acts

  CATEGORY ||--o{ PRODUCT : contains
  PRODUCT ||--o{ PRODUCT_VARIANT : has
  PRODUCT ||--o{ PRODUCT_IMAGE : has
  PRODUCT ||--o{ PRODUCT_SPEC : has
  PRODUCT ||--o{ PRODUCT_FAQ : has
  PRODUCT ||--o{ REVIEW : reviewed_by
  PRODUCT ||--o{ WISHLIST_ITEM : saved_as
  PRODUCT ||--o{ ORDER_ITEM : snapshot_source
  PRODUCT_VARIANT ||--o{ CART_ITEM : selected
  PRODUCT_VARIANT ||--o{ ORDER_ITEM : ordered
  PRODUCT_VARIANT ||--o{ STOCK_RESERVATION : reserved
  PRODUCT_VARIANT ||--o{ STOCK_MOVEMENT : kardex
  PRODUCT_VARIANT ||--o{ SALES_INVOICE_ITEM : sold
  PRODUCT_VARIANT ||--o{ PURCHASE_ITEM : purchased

  CART ||--o{ CART_ITEM : contains
  COUPON ||--o{ CART : applied_to
  COUPON ||--o{ ORDER : applied_to
  COUPON ||--o{ COUPON_REDEMPTION : redeemed_by
  ORDER ||--o{ ORDER_ITEM : contains
  ORDER ||--o{ ORDER_STATUS_HISTORY : history
  ORDER ||--o{ PAYMENT : paid_by
  ORDER ||--o{ STOCK_RESERVATION : reserves
  ORDER ||--o{ STOCK_MOVEMENT : moves_stock
  ORDER ||--o| COUPON_REDEMPTION : redemption
  ORDER ||--o{ TICKET : related_to
  SHIPPING_METHOD ||--o{ ORDER : selected_snapshot

  TICKET ||--o{ TICKET_MESSAGE : contains
  BLOG_CATEGORY ||--o{ BLOG_POST : contains
  CONTACT_MESSAGE ||--o| TICKET : converted_to

  PARTY ||--o{ SALES_INVOICE : buys
  PARTY ||--o{ PURCHASE : supplies
  PARTY ||--o{ CHEQUE : owns
  PARTY ||--o{ PAYMENT_DOC : settles
  PARTY ||--o{ LEDGER_ENTRY : balance
  SALES_INVOICE ||--o{ SALES_INVOICE_ITEM : contains
  SALES_INVOICE ||--o{ CHEQUE : settled_by
  SALES_INVOICE ||--o{ PAYMENT_DOC : settled_by
  PURCHASE ||--o{ PURCHASE_ITEM : contains
  PURCHASE ||--o{ PAYMENT_DOC : settled_by
  CHEQUE ||--o{ PAYMENT_DOC : linked_to
  WHOLESALE_LEAD ||--o| PARTY : converted_to
```

## Standalone / configuration aggregates

- `ShippingMethod`: admin-managed delivery methods; orders snapshot name and price.
- `SmsTemplate`: editable templates with whitelisted variables; OTP templates must contain `{code}`.
- `SiteSetting`, `SocialLink`, `PaymentSetting`, `Banner`, `PageContentBlock`, `HomeSection`, `Faq`: CMS/settings content.
- `NewsletterSubscriber`, `ContactMessage`, `WholesaleLead`: public intake.
- `Notification`, `AuditLog`, `IdempotencyKey`, `SequenceCounter`: cross-cutting operational records.
- `StockMovement`: append-only kardex; variant stock changes should be made through stock movements inside transactions.
- `LedgerEntry`: append-only POS accounting entries; balances are derived from opening balance plus debit/credit entries, and cancellations/bounces post reversing entries.
