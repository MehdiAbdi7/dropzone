-- La pause des commandes en ligne (09/12) : un interrupteur sur l'unique ligne des réglages du magasin.
-- Éteint par défaut : rien ne change tant que personne ne l'allume.
ALTER TABLE "store_settings" ADD COLUMN "online_orders_paused" BOOLEAN NOT NULL DEFAULT false;
