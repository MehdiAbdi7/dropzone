-- Redmi est une marque à part de Xiaomi (26/12, demande de Mehdi) : ses séries, ses produits et ses modèles de téléphones et de
-- tablettes quittent Xiaomi. Sans effet sur une base qui n'a rien de Redmi chez Xiaomi. Les adresses (slugs) ne changent pas.
INSERT INTO "brands" ("category_id", "name", "slug", "maker_name", "position")
SELECT b."category_id", 'Redmi', 'redmi', 'Redmi', b."position"
FROM "brands" b
JOIN "categories" c ON c."id" = b."category_id"
WHERE b."slug" = 'xiaomi' AND c."kind" IN ('phone', 'tablet')
  AND (EXISTS (SELECT 1 FROM "series" s WHERE s."brand_id" = b."id" AND s."name" ILIKE 'Redmi%')
    OR EXISTS (SELECT 1 FROM "products" p JOIN "device_models" m ON m."id" = p."device_model_id" WHERE p."brand_id" = b."id" AND m."name" ILIKE 'Redmi%'))
ON CONFLICT ("category_id", "slug") DO NOTHING;

UPDATE "products" p SET "brand_id" = redmi."id"
FROM "brands" xiaomi, "brands" redmi, "device_models" m
WHERE p."brand_id" = xiaomi."id" AND xiaomi."slug" = 'xiaomi' AND redmi."slug" = 'redmi' AND redmi."category_id" = xiaomi."category_id"
  AND m."id" = p."device_model_id" AND m."name" ILIKE 'Redmi%';

UPDATE "series" s SET "brand_id" = redmi."id"
FROM "brands" xiaomi, "brands" redmi
WHERE s."brand_id" = xiaomi."id" AND xiaomi."slug" = 'xiaomi' AND redmi."slug" = 'redmi' AND redmi."category_id" = xiaomi."category_id"
  AND s."name" ILIKE 'Redmi%';

UPDATE "device_models" SET "brand" = 'Redmi' WHERE "brand" = 'Xiaomi' AND "name" ILIKE 'Redmi%' AND "kind" IN ('phone', 'tablet');
