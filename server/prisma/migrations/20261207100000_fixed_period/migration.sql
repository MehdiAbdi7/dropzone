-- Les charges fixes de l'année (07/12, demande de Mehdi) : un loyer payé une fois par an se coche comme un loyer mensuel.
-- Le montant fixe d'une catégorie reçoit sa périodicité (chaque mois ou chaque année), et la période cochée d'une dépense
-- devient « 2026-12 » (un mois) ou « 2026 » (une année).
CREATE TYPE "FixedPeriod" AS ENUM ('month', 'year');

ALTER TABLE "expense_categories" RENAME COLUMN "monthly_amount" TO "fixed_amount";
ALTER TABLE "expense_categories" ADD COLUMN "fixed_period" "FixedPeriod";
-- Les charges fixes déjà créées étaient mensuelles.
UPDATE "expense_categories" SET "fixed_period" = 'month' WHERE "fixed_amount" IS NOT NULL;

ALTER TABLE "expense_categories" RENAME CONSTRAINT "expense_categories_monthly_amount_positive" TO "expense_categories_fixed_amount_positive";
ALTER TABLE "expense_categories" RENAME CONSTRAINT "expense_categories_goods_not_monthly" TO "expense_categories_goods_not_fixed";
-- Un montant fixe et sa périodicité vont ensemble : l'un sans l'autre n'a pas de sens.
ALTER TABLE "expense_categories" ADD CONSTRAINT "expense_categories_fixed_pair" CHECK (("fixed_amount" IS NULL) = ("fixed_period" IS NULL));

ALTER TABLE "expenses" RENAME COLUMN "charge_month" TO "charge_period";
ALTER INDEX "expenses_charge_month_key" RENAME TO "expenses_charge_period_key";
