
-- CreateEnum
CREATE TYPE "ExpenseChangeKind" AS ENUM ('edited', 'voided');

-- CreateTable
CREATE TABLE "expense_categories" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "is_goods" BOOLEAN NOT NULL DEFAULT false,
    "monthly_amount" INTEGER,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expense_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expenses" (
    "id" SERIAL NOT NULL,
    "category_id" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "spent_on" DATE NOT NULL,
    "note" TEXT,
    "charge_month" TEXT,
    "created_by_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voided_at" TIMESTAMP(3),
    "voided_by_id" INTEGER,
    "void_reason" TEXT,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "expense_changes" (
    "id" SERIAL NOT NULL,
    "expense_id" INTEGER NOT NULL,
    "user_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" "ExpenseChangeKind" NOT NULL,
    "summary" TEXT NOT NULL,

    CONSTRAINT "expense_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "expense_categories_name_key" ON "expense_categories"("name");

-- CreateIndex
CREATE INDEX "expenses_spent_on_idx" ON "expenses"("spent_on");

-- CreateIndex
CREATE INDEX "expense_changes_expense_id_idx" ON "expense_changes"("expense_id");

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "expense_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expense_changes" ADD CONSTRAINT "expense_changes_expense_id_fkey" FOREIGN KEY ("expense_id") REFERENCES "expenses"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Des montants en dinars, strictement positifs : une dépense à 0 ou négative n'a pas de sens (pour annuler, on annule).
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "expense_categories" ADD CONSTRAINT "expense_categories_monthly_amount_positive" CHECK ("monthly_amount" IS NULL OR "monthly_amount" > 0);
-- Un achat de marchandise n'est pas une charge fixe : il ne revient pas chaque mois.
ALTER TABLE "expense_categories" ADD CONSTRAINT "expense_categories_goods_not_monthly" CHECK (NOT ("is_goods" AND "monthly_amount" IS NOT NULL));
-- Une seule dépense non annulée par charge fixe et par mois : cocher deux fois (deux onglets) ne la compte pas deux fois.
CREATE UNIQUE INDEX "expenses_charge_month_key" ON "expenses" ("category_id", "charge_month") WHERE "charge_month" IS NOT NULL AND "voided_at" IS NULL;
