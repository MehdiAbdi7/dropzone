-- L'état d'une pièce (14/12, demande de Mehdi) : neuve ou récupérée sur un appareil, d'origine ou compatible, et la santé
-- pour une batterie. Les pièces existantes restent « neuves, d'origine ».
ALTER TABLE "parts" ADD COLUMN "salvaged" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "parts" ADD COLUMN "compatible" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "parts" ADD COLUMN "battery_health" INTEGER;
ALTER TABLE "parts" ADD CONSTRAINT "parts_battery_health_check" CHECK ("battery_health" BETWEEN 0 AND 100);

-- Une ligne de stock par état : une batterie récupérée à 90 % ne se mélange pas avec une neuve.
DROP INDEX "parts_name_key";
CREATE UNIQUE INDEX "parts_name_key" ON "parts" (lower(btrim("name")), "salvaged", "compatible", COALESCE("battery_health", -1));

-- Démontage : la reprise reste dans la base (l'échange la montre toujours), datée, avec la perte : ce que l'appareil avait
-- coûté moins la valeur d'achat des pièces récupérées. La perte se retranche du bénéfice de ce jour-là.
ALTER TABLE "trade_ins" ADD COLUMN "dismantled_at" TIMESTAMP(3);
ALTER TABLE "trade_ins" ADD COLUMN "dismantled_on" DATE;
ALTER TABLE "trade_ins" ADD COLUMN "dismantle_loss" INTEGER;
ALTER TABLE "trade_ins" ADD CONSTRAINT "trade_ins_dismantle_loss_check" CHECK ("dismantle_loss" >= 0);
CREATE INDEX "trade_ins_dismantled_on_idx" ON "trade_ins"("dismantled_on");
