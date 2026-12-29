"use client";

import { useState } from "react";
import NeonStage from "@/features/home/NeonStage";
import type { OrderDetail } from "@/types/api";
import OrderDetailView from "./OrderDetailView";
import { useSendReceiptMutation, useTrackPhotosQuery } from "./ordersApi";
import RepairTrackForm from "./RepairTrackForm";
import TrackForm from "./TrackForm";

type Kind = "order" | "repair";

// La page de suivi (18/11, atelier étape 4) : deux choix en haut, « Commande » et « Réparation », puis le même
// formulaire (numéro et téléphone). Changer de choix repart d'un formulaire vierge (`key`) : une commande ne reste
// jamais affichée sous « Réparation ».
// Depuis le 04/12 (demande de Mehdi), la commande trouvée prend toute la page : le titre et le formulaire s'effacent
// pour qu'elle tienne à l'écran avec son bon, et « Autre recherche » y revient.
export default function TrackChoice({ initialKind, initialNumber, initialPhone }: { initialKind: Kind; initialNumber?: string; initialPhone?: string }) {
  const [kind, setKind] = useState<Kind>(initialKind);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  // Le téléphone tapé au suivi : il accompagne la photo du reçu (12/12).
  const [phone, setPhone] = useState("");
  const [sendReceipt] = useSendReceiptMutation();
  // Demandées seulement quand la commande en a.
  const { data: photos } = useTrackPhotosQuery({ number: order?.reference ?? "", phone }, { skip: !order?.photos?.length });
  // Après « Autre recherche », le formulaire revient vide : sinon la dernière commande se rouvrirait toute seule.
  const [again, setAgain] = useState(false);

  if (order) {
    return (
      <NeonStage>
        <OrderDetailView
          order={order}
          photos={order.photos?.length ? photos : []}
          sendReceipt={(photo) => sendReceipt({ number: order.reference, phone, photo }).unwrap()}
          action={
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setAgain(true);
                setOrder(null);
              }}
            >
              Autre recherche
            </button>
          }
        />
      </NeonStage>
    );
  }

  return (
    <NeonStage
      title="Suivre une commande ou une réparation"
      intro="Choisissez ce que vous suivez, puis entrez le numéro reçu et le téléphone donné au magasin."
    >
      <div className="w-full max-w-3xl space-y-6">
        <div role="group" aria-label="Que voulez-vous suivre ?" className="segmented mx-auto">
          <button type="button" aria-pressed={kind === "order"} onClick={() => setKind("order")}>
            Commande
          </button>
          <button type="button" aria-pressed={kind === "repair"} onClick={() => setKind("repair")}>
            Réparation
          </button>
        </div>
        {kind === "order" ? <TrackForm key="order" initialNumber={again ? undefined : initialNumber} initialPhone={again ? undefined : initialPhone} onFound={(found, typed) => {
              setPhone(typed);
              setOrder(found);
            }}
          /> : <RepairTrackForm key="repair" initialNumber={initialKind === "repair" ? initialNumber : undefined} initialPhone={initialKind === "repair" ? initialPhone : undefined} />}
      </div>
    </NeonStage>
  );
}
