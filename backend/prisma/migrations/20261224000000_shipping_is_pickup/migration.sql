-- Explicit pickup flag: pickup wording must not depend on the shipping
-- method's display name containing «حضوری» (renaming it broke the wording).
-- Orders snapshot the flag at checkout, like shippingNameSnapshot.
ALTER TABLE "ShippingMethod" ADD COLUMN "isPickup" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN "shippingIsPickupSnapshot" BOOLEAN NOT NULL DEFAULT false;

-- Backfill from the current name-based rule so existing data keeps its meaning.
UPDATE "ShippingMethod" SET "isPickup" = true WHERE "name" LIKE '%حضوری%';
UPDATE "Order" o SET "shippingIsPickupSnapshot" = true
  FROM "ShippingMethod" m
  WHERE o."shippingMethodId" = m."id" AND m."isPickup" = true;
UPDATE "Order" SET "shippingIsPickupSnapshot" = true
  WHERE "shippingNameSnapshot" LIKE '%حضوری%';
