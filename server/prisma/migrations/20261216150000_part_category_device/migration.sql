-- Les pièces de PC portables (16/12) : chaque catégorie est celle d'un type d'appareil. Celles qui existent sont celles
-- des smartphones. Une colonne ajoutée et un index remplacé : aucune donnée n'est modifiée ni supprimée.
ALTER TABLE "part_categories" ADD COLUMN "device" TEXT NOT NULL DEFAULT 'phone';

ALTER TABLE "part_categories" ADD CONSTRAINT "part_categories_device_check" CHECK ("device" IN ('phone', 'laptop'));

-- « Batterie » existe pour les deux types : le nom n'est unique que dans son type.
DROP INDEX "part_categories_name_key";
CREATE UNIQUE INDEX "part_categories_name_key" ON "part_categories" ("device", lower(btrim("name")));

-- Les catégories de portable proposées au départ ; le Gérant les change à sa guise.
INSERT INTO "part_categories" ("name", "device")
SELECT "name", 'laptop'
FROM (VALUES ('Écran'), ('Batterie'), ('Clavier'), ('Chargeur'), ('Mémoire RAM'), ('Disque SSD'), ('Ventilateur'), ('Charnières')) AS "proposed" ("name");
