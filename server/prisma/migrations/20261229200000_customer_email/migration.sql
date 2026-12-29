-- L'email facultatif du client (29/12, demande de Mehdi) : le récapitulatif d'une commande et les nouvelles d'une réparation. Vide pour
-- tout ce qui existe déjà.
ALTER TABLE "orders" ADD COLUMN "email" TEXT;
ALTER TABLE "repairs" ADD COLUMN "email" TEXT;
