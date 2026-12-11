-- L'IMEI ou le numéro de série d'une occasion (11/12). Une colonne en plus, vide : rien ne change pour les variantes
-- existantes. Unique quand elle existe (PostgreSQL accepte plusieurs NULL dans un index unique).
ALTER TABLE "product_variants" ADD COLUMN "serial_number" TEXT;
CREATE UNIQUE INDEX "product_variants_serial_number_key" ON "product_variants"("serial_number");
