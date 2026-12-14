-- La reprise telle que le client l'a rendue : `color` et `sheet` changent à la remise en état, cette copie jamais.
ALTER TABLE "trade_ins" ADD COLUMN "received" JSONB;

-- Les reprises déjà enregistrées : on garde leur état d'aujourd'hui.
UPDATE "trade_ins" SET "received" = "sheet" || jsonb_build_object('color', "color");
