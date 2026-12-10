-- La mention fiscale imprimée sur les documents quand le magasin ne facture pas la TVA (10/12). Vide : rien ne s'imprime.
ALTER TABLE "invoice_settings" ADD COLUMN "fiscal_mention" TEXT NOT NULL DEFAULT '';
