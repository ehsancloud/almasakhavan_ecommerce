-- Categories are hardcoded (برنج، زعفران، چای، هل). Insert the four rows;
-- legacy variety rows (tarom/hashemi/sadri/fajr/smoked) and their products
-- are preserved and mapped to «برنج» at read/filter time. No destructive change.
INSERT INTO "Category" ("id", "name", "slug", "status", "sortOrder", "createdAt", "updatedAt")
VALUES
  ('cat-rice', 'برنج', 'rice', 'ACTIVE', 0, NOW(), NOW()),
  ('cat-saffron', 'زعفران', 'saffron', 'ACTIVE', 1, NOW(), NOW()),
  ('cat-tea', 'چای', 'tea', 'ACTIVE', 2, NOW(), NOW()),
  ('cat-cardamom', 'هل', 'cardamom', 'ACTIVE', 3, NOW(), NOW())
ON CONFLICT ("slug") DO UPDATE SET "name" = EXCLUDED."name", "sortOrder" = EXCLUDED."sortOrder", "status" = 'ACTIVE', "deletedAt" = NULL, "updatedAt" = NOW();
