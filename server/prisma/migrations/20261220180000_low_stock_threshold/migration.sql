-- Le seuil de stock bas d'une variante neuve (20/12). Vide : le seuil du magasin (2). Zéro : jamais d'alerte.
ALTER TABLE "product_variants" ADD COLUMN "low_stock_at" INTEGER;
