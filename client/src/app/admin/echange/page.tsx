"use client";

import { useState } from "react";
import SessionLists from "@/features/admin/sales/SessionLists";
import type { ExchangeDone as Done } from "@/features/admin/api/exchangeApi";
import ExchangeDone from "@/features/admin/exchange/ExchangeDone";
import { emptyTradeIn, type TradeInDraft } from "@/features/admin/exchange/exchange";
import TradeInsForm from "@/features/admin/exchange/TradeInsForm";
import SaleTicket from "@/features/admin/sales/SaleTicket";
import ShopPicker from "@/features/admin/sales/ShopPicker";
import { addToTicket, removeFromTicket, ticketQuantities, type TicketLine } from "@/features/admin/sales/ticket";
import { useCanEdit } from "@/features/admin/ReadOnly";

// L'échange (lot 5, 15/11) : le client rend un ou plusieurs téléphones (30/11) et en prend un autre. Le vendeur choisit ce que le
// magasin donne (comme un ticket de vente, prix négociable), puis saisit le téléphone du client, au
// prix de reprise qu'il fixe à la main. La différence passe dans la caisse du jour.
export default function ExchangePage() {
  const [lines, setLines] = useState<TicketLine[]>([]);
  // Les téléphones que le client rend (30/11 : un ou plusieurs), chacun avec sa fiche et son prix.
  const [tradeIns, setTradeIns] = useState<TradeInDraft[]>(() => [emptyTradeIn()]);
  const [done, setDone] = useState<Done | null>(null);
  // Un compteur pour repartir d'un formulaire vierge après chaque échange (nom, téléphone, moyen…).
  const [round, setRound] = useState(0);
  const canEdit = useCanEdit();

  function finish(exchange: Done) {
    setDone(exchange);
    setLines([]);
  }
  function startAgain() {
    setDone(null);
    setTradeIns([emptyTradeIn()]);
    setRound((current) => current + 1);
  }

  // En consultation : chercher un appareil, son prix et son stock, sans ticket ni encaissement.
  if (!canEdit) {
    return (
      <div className="max-w-3xl space-y-4">
        <h1 className="text-2xl sm:text-3xl">Échange</h1>
        <ShopPicker />
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl sm:text-3xl">Échange</h1>
      {done ? (
        <ExchangeDone exchange={done} onNew={startAgain} />
      ) : (
        <SaleTicket
          key={round}
          lines={lines}
          setLines={setLines}
          picker={
            <ShopPicker
              onPick={(hit) => setLines((current) => addToTicket(current, hit))}
              onRemove={(hit) => setLines((current) => removeFromTicket(current, hit.sku))}
              quantities={ticketQuantities(lines)}
            />
          }
          exchange={{ tradeIns, form: <TradeInsForm drafts={tradeIns} onChange={setTradeIns} /> }}
          onDone={finish}
        />
      )}
      <SessionLists scope="exchange" type="exchange" />
    </div>
  );
}
