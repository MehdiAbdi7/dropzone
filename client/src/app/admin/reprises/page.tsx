"use client";

import { useState } from "react";
import { useTradeInsQuery } from "@/features/admin/api/exchangeApi";
import TradeInCard from "@/features/admin/exchange/TradeInCard";
import { errorMessage } from "@/lib/errors";

// Les reprises (lot 5, 15/11) : les téléphones que des clients ont rendus en échange. Une reprise entre en
// stock mais PAS en vente : elle attend ici, hors du site, jusqu'à ce que l'admin fixe son prix de revente.
// « Mettre en vente » en fait une affaire dans la fiche de son modèle ; son prix d'achat est le prix de reprise.
export default function TradeInsPage() {
  const [published, setPublished] = useState<string | null>(null);
  const [text, setText] = useState("");
  // Seulement celles qui attendent leur prix : une fois en vente, un appareil se retrouve dans Stock.
  const list = useTradeInsQuery("pending");
  // Chercher dans la liste : modèle, couleur, client, téléphone ou numéro d'échange.
  const words = text.trim().toLowerCase().split(/\s+/);
  const shown = list.data?.filter((tradeIn) => {
    const all = `${tradeIn.deviceModel.brand} ${tradeIn.deviceModel.name} ${tradeIn.color} ${tradeIn.customerName} ${tradeIn.customerPhone} ${tradeIn.orderReference}`.toLowerCase();
    return words.every((word) => all.includes(word));
  });

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="tabbed-title text-2xl sm:text-3xl">Reprises</h1>
        <p className="text-sm text-ink-muted">Les appareils rendus par les clients : hors du site tant que le prix de revente n&apos;est pas fixé.</p>
      </div>

      <label className="block lg:w-96">
        <span className="sr-only">Chercher une reprise</span>
        <input className="input" type="search" autoComplete="off" maxLength={60} placeholder="Modèle, client, téléphone…" value={text} onChange={(event) => setText(event.target.value)} />
      </label>

      {published ? (
        <p role="status" className="rounded-md bg-surface-2 p-3 font-semibold">
          « {published} » est en vente au prix que tu as fixé : tu la retrouves dans Stock et dans la fiche de son modèle.
        </p>
      ) : null}

      {list.error ? (
        <p role="alert" className="field-error">
          {errorMessage(list.error)}
        </p>
      ) : list.isLoading ? (
        <p className="text-ink-muted">Chargement…</p>
      ) : shown?.length ? (
        <ul className="grid gap-3 lg:grid-cols-2">
          {shown.map((tradeIn) => (
            <TradeInCard key={tradeIn.id} tradeIn={tradeIn} onPublished={setPublished} />
          ))}
        </ul>
      ) : (
        <p className="text-ink-muted">
          {list.data?.length ? "Aucune reprise ne correspond à cette recherche." : "Aucune reprise à mettre en vente."}
        </p>
      )}
    </div>
  );
}
