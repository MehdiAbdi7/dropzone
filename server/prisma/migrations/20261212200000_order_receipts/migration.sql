-- Le reçu BaridiMob d'une réservation illimitée : la photo envoyée par le client (additive, aucune donnée existante touchée).
CREATE TABLE "order_receipts" (
    "order_id" INTEGER NOT NULL,
    "mime_type" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "refused_at" TIMESTAMP(3),
    "refusal_reason" TEXT,

    CONSTRAINT "order_receipts_pkey" PRIMARY KEY ("order_id")
);

ALTER TABLE "order_receipts" ADD CONSTRAINT "order_receipts_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
