"use client";

import { useState } from "react";
import NeonStage from "@/features/home/NeonStage";
import type { OrderDetail } from "@/types/api";
import OrderDetailView from "./OrderDetailView";
import RepairTrackForm from "./RepairTrackForm";
import TrackForm from "./TrackForm";

type Kind = "order" | "repair";

// La page de suivi (18/11, atelier étape 4) : deux choix en haut, « Commande » et « Réparation », puis le même
// formulaire (numéro et téléphone). Changer de choix repart d'un formulaire vierge (`key`) : une commande ne reste
// jamais affichée sous « Réparation ».
// Depuis le 04/12 (demande de Mehdi), la commande trouvée prend toute la page : le titre et le formulaire s'effacent
// pour qu'elle tienne à l'écran avec son bon, et « Autre recherche » y revient.
export default function TrackChoice({ initialKind, initialNumber }: { initialKind: Kind; initialNumber?: string }) {
  const [kind, setKind] = useState<Kind>(initialKind);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  // Après « Autre recherche », le formulaire revient vide : sinon la dernière commande se rouvrirait toute seule.
  const [again, setAgain] = useState(false);

  if (order) {
    return (
      <NeonStage>
        <OrderDetailView
          order={order}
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
        <div role="group" aria-label="Que voulez-vous suivre ?" className="flex flex-wrap justify-center gap-2">
          <button type="button" className="chip" aria-pressed={kind === "order"} onClick={() => setKind("order")}>
            Commande
          </button>
          <button type="button" className="chip" aria-pressed={kind === "repair"} onClick={() => setKind("repair")}>
            Réparation
          </button>
        </div>
        {kind === "order" ? <TrackForm key="order" initialNumber={again ? undefined : initialNumber} onFound={setOrder} /> : <RepairTrackForm key="repair" />}
      </div>
    </NeonStage>
  );
}
