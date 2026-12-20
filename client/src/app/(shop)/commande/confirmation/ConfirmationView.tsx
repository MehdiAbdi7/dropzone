"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { STORE_INFO } from "@/config/storeInfo";
import OrderSlipSection from "@/features/orders/OrderSlipSection";
import SlipDialog from "@/features/orders/SlipDialog";
import { useTrackOrderMutation, type PlacedOrder } from "@/features/orders/ordersApi";
import { formatPrice } from "@/lib/format";
import { pickupLabel } from "@/lib/pickupLabel";

// La dernière commande, gardée dans sessionStorage par le formulaire. Lue avec
// useSyncExternalStore : rien côté serveur, la valeur réelle côté navigateur.
function readLastOrder(): string | null {
  try {
    return sessionStorage.getItem("dropzone-last-order");
  } catch {
    return null;
  }
}

export default function ConfirmationView({ number }: { number: string | undefined }) {
  const raw = useSyncExternalStore(
    () => () => {},
    readLastOrder,
    () => null,
  );
  const last = raw ? (JSON.parse(raw) as Partial<PlacedOrder>) : null;
  const mine = last && last.reference === number ? last : null;
  // Un réservation au magasin (14/11) : le créneau et le paiement au magasin.
  const pickup = mine?.type === "pickup" && ((mine.pickupDate && mine.pickupTime) || mine.reservationMode === "unlimited") ? mine : null;
  const unlimited = pickup?.reservationMode === "unlimited";

  // Le bon de commande (lot 6) : le détail de la commande, relu avec son numéro et le téléphone gardés avec
  // elle (comme le fait la page « Suivi »). Sans eux (page ouverte autrement), pas de bon.
  const [track, { data: detail }] = useTrackOrderMutation();
  const orderNumber = mine?.reference;
  const orderPhone = mine?.phone;
  useEffect(() => {
    if (orderNumber && orderPhone) void track({ number: orderNumber, phone: orderPhone });
  }, [orderNumber, orderPhone, track]);

  return (
    <div className="card neon-deco mx-auto max-w-2xl space-y-3 p-5 sm:space-y-5 sm:p-8">
      <p className="font-display text-sm font-bold text-blue-ink">{pickup ? "Appareil réservé" : "Commande enregistrée"}</p>
      <h1 className="text-2xl sm:text-3xl">Merci, votre commande n° {number ?? "?"} est reçue.</h1>
      {pickup ? (
        <>
          {unlimited ? (
            <div className="space-y-2">
              <p>
                Pour valider votre réservation, vous verserez une avance de{" "}
                <strong className="font-display text-xl">{formatPrice(pickup.advanceAmount ?? 0)}</strong>.
              </p>
              <p>
                Le magasin vous appelle. Les numéros <strong>BaridiMob et CCP</strong> apparaîtront ensuite sur la page{" "}
                <Link href={`/suivi?numero=${number ?? ""}`} className="text-blue-ink underline">
                  Suivi
                </Link>{" "}
                de votre commande. Vous aurez alors <strong>1 jour</strong> pour verser l&apos;avance et y envoyer la photo de votre reçu,
                sinon l&apos;appareil est remis en vente. Votre réservation est validée dès que le
                magasin a vérifié le versement.
              </p>
            </div>
          ) : (
            <p>
              Réservation au magasin <strong>{pickupLabel(pickup.pickupDate!, pickup.pickupTime!)}</strong>. Votre appareil est réservé
              jusqu&apos;à la fermeture du magasin ce jour-là.
            </p>
          )}
          {mine?.total !== undefined ? (
            <p>
              Montant à payer au magasin{unlimited ? " (avance déduite)" : ""} : <strong className="font-display text-xl">{formatPrice(mine.total)}</strong>
            </p>
          ) : null}
        </>
      ) : (
        <>
          {mine?.total !== undefined ? (
            <p>
              Montant à payer à la livraison : <strong className="font-display text-xl">{formatPrice(mine.total)}</strong>
            </p>
          ) : null}
          <p className="text-ink-muted">{STORE_INFO.confirmation}</p>
        </>
      )}
      <p className="text-ink-muted">Gardez ce numéro : avec votre téléphone, il permet de suivre la commande.</p>
      {/* Le bon (lot 6) : à retélécharger aussi depuis la page « Suivi ». */}
      {detail ? (
        <SlipDialog label="Votre bon de commande" buttonLabel="Voir et télécharger mon bon">
          <OrderSlipSection order={detail} compact />
        </SlipDialog>
      ) : null}
      <div className="no-print flex flex-wrap gap-3">
        <Link href={`/suivi?numero=${number ?? ""}`} className="btn btn-primary">
          Suivre ma commande
        </Link>
        <Link href="/boutique" className="btn btn-secondary">
          Continuer mes achats
        </Link>
      </div>
    </div>
  );
}
