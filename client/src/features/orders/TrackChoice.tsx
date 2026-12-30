"use client";

import { skipToken } from "@reduxjs/toolkit/query";
import { useState } from "react";
import NeonStage from "@/features/home/NeonStage";
import type { OrderDetail } from "@/types/api";
import { useLastOrder } from "./lastOrder";
import OrderDetailView from "./OrderDetailView";
import { useKnownOrderQuery, useSendReceiptMutation, useTrackPhotosQuery } from "./ordersApi";
import RepairTrackForm from "./RepairTrackForm";
import TrackForm from "./TrackForm";
import TrackWaiting from "./TrackWaiting";

type Kind = "order" | "repair";

// La page de suivi (18/11, atelier étape 4) : deux choix en haut, « Commande » et « Réparation », puis le même
// formulaire (numéro et téléphone). Changer de choix repart d'un formulaire vierge (`key`) : une commande ne reste
// jamais affichée sous « Réparation ».
// Depuis le 04/12 (demande de Mehdi), la commande trouvée prend toute la page : le titre et le formulaire s'effacent
// pour qu'elle tienne à l'écran avec son bon, et « Autre recherche » y revient.
export default function TrackChoice({ initialKind, initialNumber, initialPhone }: { initialKind: Kind; initialNumber?: string; initialPhone?: string }) {
  const [kind, setKind] = useState<Kind>(initialKind);
  // La commande trouvée par le formulaire, avec le téléphone tapé : il accompagne la photo du reçu (12/12).
  const [found, setFound] = useState<{ order: OrderDetail; phone: string } | null>(null);
  // Après « Autre recherche », le formulaire revient vide : sinon la dernière commande se rouvrirait toute seule.
  const [again, setAgain] = useState(false);
  // La dernière commande passée d'ici (10/12) ou le lien reçu par email (29/12) : le téléphone est connu, rien à saisir.
  const last = useLastOrder();
  const knownPhone = initialPhone ?? (last && last.reference === initialNumber ? last.phone : undefined);
  const known = !again && kind === "order" && initialKind === "order" && initialNumber && knownPhone ? { number: initialNumber, phone: knownPhone } : null;
  const opening = useKnownOrderQuery(known ?? skipToken, { refetchOnMountOrArgChange: 30 });
  const order = found?.order ?? (known ? opening.currentData : undefined);
  const phone = found?.phone ?? knownPhone ?? "";
  // La réparation ouverte par le lien d'un email (30/12) : son suivi seul, sans titre ni formulaire, comme une commande.
  const [directRepair, setDirectRepair] = useState(initialKind === "repair" && Boolean(initialNumber && initialPhone));
  const [sendReceipt] = useSendReceiptMutation();
  // Demandées seulement quand la commande en a.
  const { data: photos } = useTrackPhotosQuery({ number: order?.reference ?? "", phone }, { skip: !order?.photos?.length });

  // Le temps que la commande arrive : le formulaire vide apparaissait puis disparaissait d'un coup (30/12). le logo
  // de chargement reste (TrackWaiting).
  if (known && !order && !opening.isError) {
    return (
      <NeonStage>
        <TrackWaiting />
      </NeonStage>
    );
  }

  if (order) {
    return (
      <NeonStage>
        <div key="order" className="track-in w-full">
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
                  setFound(null);
                }}
              >
                Autre recherche
              </button>
            }
          />
        </div>
      </NeonStage>
    );
  }

  return (
    <NeonStage
      title={directRepair ? undefined : "Suivre une commande ou une réparation"}
      intro="Choisissez ce que vous suivez, puis entrez le numéro reçu et le téléphone donné au magasin."
    >
      <div className="w-full max-w-3xl space-y-6">
        {directRepair ? null : (
          <div role="group" aria-label="Que voulez-vous suivre ?" className="segmented mx-auto">
            <button type="button" aria-pressed={kind === "order"} onClick={() => setKind("order")}>
              Commande
            </button>
            <button type="button" aria-pressed={kind === "repair"} onClick={() => setKind("repair")}>
              Réparation
            </button>
          </div>
        )}
        {kind === "order" ? <TrackForm key="order" initialNumber={again ? undefined : initialNumber} initialPhone={again ? undefined : initialPhone} openingError={known ? opening.error : undefined} onFound={(order, phone) => setFound({ order, phone })} /> : <RepairTrackForm key="repair" direct={directRepair} onDirectChange={setDirectRepair} initialNumber={initialKind === "repair" ? initialNumber : undefined} initialPhone={initialKind === "repair" ? initialPhone : undefined} />}
      </div>
    </NeonStage>
  );
}
