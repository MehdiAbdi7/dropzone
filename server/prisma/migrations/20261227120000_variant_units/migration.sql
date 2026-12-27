-- Une référence par appareil (27/12) : une variante qui contient plusieurs appareils les liste ici. Une variante sans ligne
-- (accessoire, appareil déjà en base) se comporte comme avant. « Bonne affaire » et le haut de la fourchette de batterie
-- arrivent avec. Migration additive : l'ancienne API les ignore.
CREATE TABLE "variant_units" (
  "id" SERIAL PRIMARY KEY,
  "variant_id" INTEGER NOT NULL REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "reference" TEXT NOT NULL,
  "available" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "variant_units_reference_key" ON "variant_units"("reference");
CREATE INDEX "variant_units_variant_id_available_idx" ON "variant_units"("variant_id", "available");

ALTER TABLE "product_variants" ADD COLUMN "battery_health_max" INTEGER;
ALTER TABLE "product_variants" ADD COLUMN "featured" BOOLEAN NOT NULL DEFAULT false;
