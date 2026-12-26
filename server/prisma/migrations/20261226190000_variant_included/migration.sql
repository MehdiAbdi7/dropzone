-- « Fourni avec » (26/12) : ce qui accompagne un appareil, coché sur chaque variante. Les valeurs sont des listes
-- ordinaires (page Listes), que le magasin complète ou vide à sa guise : le nom « Fourni avec … » les reconnaît.
-- Migration additive : l'ancienne API ignore la nouvelle colonne.
ALTER TABLE "product_variants" ADD COLUMN "included" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

INSERT INTO "choice_lists" ("name", "kinds", "multiple") VALUES ('Fourni avec (téléphone)', ARRAY['phone']::"ProductKind"[], true) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "choices" ("list_id", "label")
SELECT "id", "value" FROM "choice_lists", unnest(ARRAY[
  'Chargeur d''origine', 'Chargeur compatible', 'Câble USB-C vers USB-C', 'Câble USB-C vers Lightning', 'Câble USB-A vers USB-C', 'Câble USB-A vers Lightning', 'Écouteurs filaires', 'Écouteurs sans fil', 'Adaptateur jack', 'Outil d''éjection SIM', 'Stylet', 'Coque', 'Verre trempé posé', 'Film de protection', 'Notice et documents', 'Carte de garantie', 'Facture d''achat'
]) WITH ORDINALITY AS "values"("value", "position")
WHERE "name" = 'Fourni avec (téléphone)' ORDER BY "position"
ON CONFLICT DO NOTHING;

INSERT INTO "choice_lists" ("name", "kinds", "multiple") VALUES ('Fourni avec (PC portable)', ARRAY['laptop']::"ProductKind"[], true) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "choices" ("list_id", "label")
SELECT "id", "value" FROM "choice_lists", unnest(ARRAY[
  'Chargeur d''origine', 'Chargeur compatible', 'Câble secteur', 'Câble de charge USB-C', 'Câble MagSafe', 'Adaptateur de prise', 'Stylet', 'Clavier détachable', 'Souris sans fil', 'Souris filaire', 'Tapis de souris', 'Sacoche', 'Sac à dos', 'Housse', 'Hub USB-C', 'Adaptateur HDMI', 'Casque', 'Notice et documents', 'Carte de garantie', 'Facture d''achat'
]) WITH ORDINALITY AS "values"("value", "position")
WHERE "name" = 'Fourni avec (PC portable)' ORDER BY "position"
ON CONFLICT DO NOTHING;

INSERT INTO "choice_lists" ("name", "kinds", "multiple") VALUES ('Fourni avec (tablette)', ARRAY['tablet']::"ProductKind"[], true) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "choices" ("list_id", "label")
SELECT "id", "value" FROM "choice_lists", unnest(ARRAY[
  'Chargeur d''origine', 'Chargeur compatible', 'Câble USB-C', 'Câble Lightning', 'Apple Pencil', 'S Pen', 'Stylet compatible', 'Clavier', 'Étui clavier', 'Coque ou étui', 'Verre trempé posé', 'Écouteurs', 'Outil d''éjection SIM', 'Notice et documents', 'Carte de garantie', 'Facture d''achat'
]) WITH ORDINALITY AS "values"("value", "position")
WHERE "name" = 'Fourni avec (tablette)' ORDER BY "position"
ON CONFLICT DO NOTHING;

INSERT INTO "choice_lists" ("name", "kinds", "multiple") VALUES ('Fourni avec (accessoire)', ARRAY['accessory']::"ProductKind"[], true) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "choices" ("list_id", "label")
SELECT "id", "value" FROM "choice_lists", unnest(ARRAY[
  'Câble de charge', 'Boîtier de charge', 'Embouts de rechange', 'Prise secteur', 'Adaptateur', 'Pochette de rangement', 'Chiffon de nettoyage', 'Kit de pose', 'Notice et documents', 'Carte de garantie'
]) WITH ORDINALITY AS "values"("value", "position")
WHERE "name" = 'Fourni avec (accessoire)' ORDER BY "position"
ON CONFLICT DO NOTHING;

INSERT INTO "choice_lists" ("name", "kinds", "multiple") VALUES ('Fourni avec (montre)', ARRAY['watch']::"ProductKind"[], true) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "choices" ("list_id", "label")
SELECT "id", "value" FROM "choice_lists", unnest(ARRAY[
  'Câble de charge', 'Chargeur', 'Bracelet d''origine', 'Bracelet supplémentaire', 'Coque de protection', 'Verre de protection posé', 'Notice et documents', 'Carte de garantie', 'Facture d''achat'
]) WITH ORDINALITY AS "values"("value", "position")
WHERE "name" = 'Fourni avec (montre)' ORDER BY "position"
ON CONFLICT DO NOTHING;

INSERT INTO "choice_lists" ("name", "kinds", "multiple") VALUES ('Fourni avec (audiovisuel)', ARRAY['audiovisual']::"ProductKind"[], true) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "choices" ("list_id", "label")
SELECT "id", "value" FROM "choice_lists", unnest(ARRAY[
  'Câble secteur', 'Adaptateur secteur', 'Télécommande', 'Piles', 'Câble HDMI', 'Câble USB', 'Manette', 'Support ou trépied', 'Micro', 'Housse de transport', 'Notice et documents', 'Carte de garantie', 'Facture d''achat'
]) WITH ORDINALITY AS "values"("value", "position")
WHERE "name" = 'Fourni avec (audiovisuel)' ORDER BY "position"
ON CONFLICT DO NOTHING;
