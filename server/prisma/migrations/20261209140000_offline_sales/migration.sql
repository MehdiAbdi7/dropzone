-- Les ventes faites sans réseau (09/12) : chaque téléphone du personnel reçoit un numéro (H1, H2…), numérote ses ventes
-- tout seul tant que la connexion manque, et les envoie au retour du réseau. Le numéro reste celui que le client a reçu.

CREATE TABLE "pos_devices" (
  "id" SERIAL NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "user_id" INTEGER,
  CONSTRAINT "pos_devices_pkey" PRIMARY KEY ("id")
);

-- `client_id` : l'identifiant donné par le téléphone à l'opération. Unique : un renvoi (réseau coupé pendant l'envoi)
-- ne crée jamais deux commandes. `offline_synced_at` : l'heure où le serveur l'a reçue ; null = faite en ligne.
ALTER TABLE "orders" ADD COLUMN "client_id" UUID, ADD COLUMN "offline_synced_at" TIMESTAMP(3);
ALTER TABLE "repairs" ADD COLUMN "client_id" UUID, ADD COLUMN "offline_synced_at" TIMESTAMP(3);
CREATE UNIQUE INDEX "orders_client_id_key" ON "orders"("client_id");
CREATE UNIQUE INDEX "repairs_client_id_key" ON "repairs"("client_id");

-- Le numéro d'une vente hors ligne tient dans `daily_number` : téléphone × 10 000 + numéro de la vente sur ce téléphone
-- ce jour-là (20003 = 3e vente du téléphone H2). Les compteurs du serveur restent sous 10 000 par jour, les deux séries
-- ne se croisent donc jamais. Le format n'est écrit qu'ici : « 061226-H2-03 ».
CREATE OR REPLACE FUNCTION "date_reference"(day DATE, daily INTEGER) RETURNS TEXT AS $$
  SELECT to_char(day, 'DDMMYY') || '-' ||
    CASE WHEN daily >= 10000 THEN 'H' || (daily / 10000) || '-' || CASE WHEN daily % 10000 < 10 THEN '0' ELSE '' END || (daily % 10000)
         WHEN daily < 10 THEN '0' || daily
         ELSE daily::text END
$$ LANGUAGE sql;
