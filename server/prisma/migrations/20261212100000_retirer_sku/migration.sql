-- Le SKU disparaît (12/12) : la référence, déjà sur chaque étiquette, devient le seul code d'une variante.
-- Une variante qui n'aurait pas encore de référence reçoit « V » et son numéro, avant de la rendre obligatoire.
UPDATE "product_variants" SET "reference" = 'V' || "id" WHERE "reference" IS NULL;
ALTER TABLE "product_variants" ALTER COLUMN "reference" SET NOT NULL;

DROP INDEX "product_variants_sku_key";
ALTER TABLE "product_variants" DROP COLUMN "sku";

-- Les lignes de commande et la mémoire de l'import gardent leur valeur, sous le nouveau nom.
ALTER TABLE "order_items" RENAME COLUMN "sku" TO "reference";
ALTER TABLE "import_records" RENAME COLUMN "sku" TO "reference";
