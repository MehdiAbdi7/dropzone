-- Les photos d'une commande, montrées au client sur son suivi. Migration qui ajoute seulement : rien n'est modifié.
CREATE TABLE "order_photos" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "mime_type" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_photos_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "order_photos_order_id_idx" ON "order_photos"("order_id");

ALTER TABLE "order_photos" ADD CONSTRAINT "order_photos_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Elles ne servent qu'avant l'accord du client : dès que la commande quitte « à confirmer » (ou « réservée »), elles
-- partent. Dans la base et non dans le code : une commande change d'état par plusieurs chemins (confirmation, retrait,
-- annulation, expiration automatique), aucun ne peut l'oublier.
CREATE FUNCTION drop_order_photos() RETURNS trigger AS $$
BEGIN
    DELETE FROM order_photos WHERE order_id = NEW.id;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER drop_order_photos AFTER UPDATE OF status ON orders FOR EACH ROW
    WHEN (NEW.status IS DISTINCT FROM OLD.status AND NEW.status NOT IN ('pending', 'reserved'))
    EXECUTE FUNCTION drop_order_photos();

CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON order_photos FOR EACH STATEMENT EXECUTE FUNCTION note_data_change('data', 'orders');
