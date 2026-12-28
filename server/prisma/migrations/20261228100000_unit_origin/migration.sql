-- Le pays d'origine par appareil, pour un lot venu de plusieurs pays (28/12). Vide : celui de la variante.
ALTER TABLE "variant_units" ADD COLUMN "origin" TEXT;
