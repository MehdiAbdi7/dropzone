-- Un échange peut reprendre plusieurs téléphones (30/11) : une commande a donc plusieurs lignes dans `trade_ins`.
-- Migration sans perte : l'unicité de `order_id` saute, un index ordinaire la remplace (les recherches par commande restent rapides).
DROP INDEX "trade_ins_order_id_key";
CREATE INDEX "trade_ins_order_id_idx" ON "trade_ins"("order_id");
