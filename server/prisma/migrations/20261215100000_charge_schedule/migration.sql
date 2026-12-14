-- Charges fixes libres (14/12, demande de Mehdi) : un rythme au choix (tous les 1, 6, 24, 48 mois ou ans), une première
-- échéance à la date voulue, et chaque paiement réparti sur les mois qu'il couvre.
ALTER TABLE "expense_categories" ADD COLUMN "fixed_every" INTEGER;
ALTER TABLE "expense_categories" ADD COLUMN "fixed_start" DATE;
ALTER TABLE "expenses" ADD COLUMN "covered_months" INTEGER;

-- Les périodes déjà payées deviennent des échéances : « 2026-12 » → le 1er décembre (1 mois), « 2026 » → le 1er janvier (12 mois).
UPDATE "expenses" SET "covered_months" = 12, "charge_period" = "charge_period" || '-01-01' WHERE length("charge_period") = 4;
UPDATE "expenses" SET "covered_months" = 1, "charge_period" = "charge_period" || '-01' WHERE length("charge_period") = 7;

-- Les charges existantes reviennent tous les 1 mois ou 1 an, à partir de leur plus ancien paiement, sinon de leur création.
UPDATE "expense_categories" c SET
  "fixed_every" = 1,
  "fixed_start" = COALESCE(
    (SELECT MIN(e."charge_period")::date FROM "expenses" e WHERE e."category_id" = c."id" AND e."charge_period" IS NOT NULL AND e."voided_at" IS NULL),
    date_trunc(c."fixed_period"::text, c."created_at")::date
  )
WHERE c."fixed_period" IS NOT NULL;

ALTER TABLE "expense_categories" DROP CONSTRAINT "expense_categories_fixed_pair";
ALTER TABLE "expense_categories" ADD CONSTRAINT "expense_categories_fixed_pair" CHECK (
  num_nulls("fixed_amount", "fixed_period", "fixed_every", "fixed_start") IN (0, 4)
);
ALTER TABLE "expense_categories" ADD CONSTRAINT "expense_categories_fixed_every_positive" CHECK ("fixed_every" > 0);
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_charge_pair" CHECK (("charge_period" IS NULL) = ("covered_months" IS NULL));
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_covered_months_positive" CHECK ("covered_months" > 0);
