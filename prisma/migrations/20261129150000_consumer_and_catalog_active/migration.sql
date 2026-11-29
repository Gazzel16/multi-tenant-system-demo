-- Brand / variant visibility for the consumer catalog
ALTER TABLE "brand" ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "variant" ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "brand_is_active_idx" ON "brand"("is_active");
CREATE INDEX "variant_is_active_idx" ON "variant"("is_active");

-- Global consumer role: product catalog only
INSERT INTO "roles" ("id", "name", "slug", "scope", "is_system", "is_default_role", "created_at", "updated_at")
SELECT gen_random_uuid(), 'Consumer', 'consumer', 'global', true, false, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "roles" WHERE "slug" = 'consumer');

INSERT INTO "role_pages" ("role_id", "page_key")
SELECT "id", 'products'
FROM "roles"
WHERE "slug" = 'consumer'
  AND NOT EXISTS (
    SELECT 1 FROM "role_pages" WHERE "role_id" = "roles"."id" AND "page_key" = 'products'
  );

INSERT INTO "role_permissions" ("role_id", "permission_key", "access_scope")
SELECT "id", 'products.view', 'all'
FROM "roles"
WHERE "slug" = 'consumer'
  AND NOT EXISTS (
    SELECT 1 FROM "role_permissions" WHERE "role_id" = "roles"."id" AND "permission_key" = 'products.view'
  );
