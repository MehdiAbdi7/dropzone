-- Les horaires propres à un jour de la semaine (11/12). Une colonne en plus, vide : rien ne change tant que l'admin n'a
-- pas enregistré ses horaires.
ALTER TABLE "store_settings" ADD COLUMN "week_hours" JSONB NOT NULL DEFAULT '{}';
