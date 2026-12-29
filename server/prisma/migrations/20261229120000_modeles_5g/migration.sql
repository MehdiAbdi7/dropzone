-- Les téléphones vendus en 4G et en 5G (29/12, demande de Mehdi) : deux modèles, le nom seul pour la 4G, « … 5G » pour la 5G, qui n'ont
-- ni la même puce ni le même prix. Liste et sources : recherche du 29/12. Le modèle 5G reprend la marque et l'année de la 4G. Il reste sans
-- série, donc hors de la Boutique, tant qu'aucun produit n'y est ajouté, et sans couleurs : on ne les devine pas.
INSERT INTO "device_models" ("brand", "name", "slug", "kind", "release_year")
SELECT "brand", "name" || ' 5G', "slug" || '-5g', "kind", "release_year"
FROM "device_models"
WHERE "kind" = 'phone' AND "name" IN (
  'Galaxy A07', 'Galaxy A14', 'Galaxy A15', 'Galaxy A16', 'Galaxy A17', 'Galaxy S20', 'Galaxy S20+', 'Galaxy S20 FE',
  'Redmi Note 12', 'Redmi Note 12 Pro', 'Redmi Note 13', 'Redmi Note 13 Pro', 'Redmi Note 14', 'Redmi Note 14 Pro', 'Reno4', 'Reno4 Pro',
  'Reno5', 'Reno6', 'Reno8', 'Reno12 F', 'Reno13 F', 'V21', 'V21e', 'V23e',
  'V40 Lite', 'V50 Lite', 'V60 Lite', 'P40 lite', 'Magic4 Lite'
)
ON CONFLICT DO NOTHING;
