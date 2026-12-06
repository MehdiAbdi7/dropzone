-- Les numéros par date (06/12, demande de Mehdi) : une commande se lit « 061226-01 » (le jour, puis le numéro du jour),
-- une réparation « R-061226-01 ». Le numéro est gardé dans une colonne `reference`, écrite par la base elle-même
-- (déclencheur) : un seul endroit connaît le format, et aucune création ne peut l'oublier.

ALTER TABLE "orders" ADD COLUMN "reference" TEXT NOT NULL DEFAULT '';

-- Les réparations reçoivent un numéro du jour, avec leur propre compteur.
ALTER TABLE "repairs"
  ADD COLUMN "daily_number" INTEGER,
  ADD COLUMN "business_date" DATE,
  ADD COLUMN "reference" TEXT NOT NULL DEFAULT '',
  -- Le numéro lisible de la vente d'origine, recopié : il reste si la commande est supprimée.
  ADD COLUMN "origin_order_reference" TEXT;

CREATE TABLE "repair_daily_counters" (
  "date" DATE NOT NULL,
  "value" INTEGER NOT NULL,
  CONSTRAINT "repair_daily_counters_pkey" PRIMARY KEY ("date")
);

-- « 061226-01 ». Deux chiffres au moins ; la 100e commande du jour en prend trois (lpad couperait).
CREATE FUNCTION "date_reference"(day DATE, daily INTEGER) RETURNS TEXT AS $$
  SELECT to_char(day, 'DDMMYY') || '-' || CASE WHEN daily < 10 THEN '0' ELSE '' END || daily
$$ LANGUAGE sql;

CREATE FUNCTION "set_order_reference"() RETURNS trigger AS $$
BEGIN
  NEW."reference" := "date_reference"(NEW."business_date", NEW."daily_number");
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE FUNCTION "set_repair_reference"() RETURNS trigger AS $$
BEGIN
  NEW."reference" := 'R-' || "date_reference"(NEW."business_date", NEW."daily_number");
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

CREATE TRIGGER "orders_reference" BEFORE INSERT OR UPDATE OF "business_date", "daily_number" ON "orders"
  FOR EACH ROW EXECUTE FUNCTION "set_order_reference"();
CREATE TRIGGER "repairs_reference" BEFORE INSERT OR UPDATE OF "business_date", "daily_number" ON "repairs"
  FOR EACH ROW EXECUTE FUNCTION "set_repair_reference"();

-- Reprise des commandes existantes.
UPDATE "orders" SET "reference" = "date_reference"("business_date", "daily_number");

-- Reprise des fiches existantes : numérotées dans leur journée d'Alger (UTC+1 toute l'année), dans l'ordre d'arrivée.
UPDATE "repairs" AS r
SET "daily_number" = n.n, "business_date" = n.d
FROM (
  SELECT "id",
         ("created_at" + interval '1 hour')::date AS d,
         row_number() OVER (PARTITION BY ("created_at" + interval '1 hour')::date ORDER BY "created_at", "id") AS n
  FROM "repairs"
) AS n
WHERE r."id" = n."id";

INSERT INTO "repair_daily_counters" ("date", "value")
SELECT "business_date", max("daily_number") FROM "repairs" GROUP BY "business_date";

ALTER TABLE "repairs"
  ALTER COLUMN "daily_number" SET NOT NULL,
  ALTER COLUMN "business_date" SET NOT NULL;

UPDATE "repairs" AS r SET "origin_order_reference" = o."reference"
FROM "orders" AS o
WHERE r."origin_order_number" = o."number";

CREATE INDEX "orders_reference_idx" ON "orders"("reference");
CREATE UNIQUE INDEX "repairs_business_date_daily_number_key" ON "repairs"("business_date", "daily_number");
CREATE INDEX "repairs_reference_idx" ON "repairs"("reference");

-- La trace d'une modification garde le numéro tel qu'on le lit : il survit à la suppression de la commande. Les traces
-- dont la commande ou la fiche a déjà disparu restent vides (l'écran montre alors l'ancien numéro).
ALTER TABLE "order_events" ADD COLUMN "reference" TEXT;

UPDATE "order_events" AS e SET "reference" = o."reference" FROM "orders" AS o WHERE e."order_id" = o."id";
UPDATE "order_events" AS e SET "reference" = r."reference" FROM "repairs" AS r WHERE e."repair_number" = r."number";
