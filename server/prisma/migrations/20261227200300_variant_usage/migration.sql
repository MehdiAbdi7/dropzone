-- La gamme d'un PC suit sa configuration (27/12) : « Gaming : haut de gamme · … » sur chaque variante. La fiche du modèle ne
-- garde que les noms de ses usages.
ALTER TABLE "product_variants" ADD COLUMN "usage" TEXT;
