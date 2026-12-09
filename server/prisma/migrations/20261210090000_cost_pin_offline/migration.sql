-- L'empreinte du code des prix d'achat que le téléphone garde pour le vérifier hors ligne.
ALTER TABLE "store_settings" ADD COLUMN "cost_pin_offline_hash" TEXT;
