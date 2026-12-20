-- Réservation avec avance obligatoire (20/12) : l'avance peut aussi être versée par CCP. Migration additive : le numéro
-- CCP du magasin (Réglages) et sa copie sur la commande au moment où le magasin envoie les numéros au client.
ALTER TABLE "orders" ADD COLUMN "ccp_number" TEXT;
ALTER TABLE "store_settings" ADD COLUMN "ccp_number" TEXT NOT NULL DEFAULT '';
