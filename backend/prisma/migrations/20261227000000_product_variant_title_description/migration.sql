-- Round 5: variant title/grams + customizable product description.
-- Variant title is the authoritative display label («۵ کیلوگرم»); before
-- this, only weightKg was stored, so a variant titled ۵ کیلوگرم with the
-- grams field left at 1000 displayed as «۱ کیلوگرم» everywhere.
ALTER TABLE "Product" ADD COLUMN "longDescription" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN "descriptionImage" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN "title" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN "weightGrams" INTEGER;

-- Backfill grams from the legacy whole-kg weight.
UPDATE "ProductVariant" SET "weightGrams" = "weightKg" * 1000 WHERE "weightGrams" IS NULL;

-- Where the SKU itself encodes the pack weight (…-5KG / …-500G, the
-- shop's own convention), recover title + grams from it. This repairs
-- products created before titles were stored (e.g. TRM-5KG saved with
-- weightKg=1) without touching anything else.
UPDATE "ProductVariant"
SET "weightGrams" = (substring(upper("sku") FROM '-([0-9]+)KG$'))::int * 1000,
    "weightKg" = (substring(upper("sku") FROM '-([0-9]+)KG$'))::int,
    "title" = translate(substring(upper("sku") FROM '-([0-9]+)KG$'), '0123456789', '۰۱۲۳۴۵۶۷۸۹') || ' کیلوگرم'
WHERE "title" IS NULL AND upper("sku") ~ '-[0-9]+KG$';

UPDATE "ProductVariant"
SET "weightGrams" = (substring(upper("sku") FROM '-([0-9]+)G$'))::int,
    "title" = translate(substring(upper("sku") FROM '-([0-9]+)G$'), '0123456789', '۰۱۲۳۴۵۶۷۸۹') || ' گرم'
WHERE "title" IS NULL AND upper("sku") ~ '-[0-9]+G$' AND upper("sku") !~ 'KG$';
