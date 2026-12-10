"use client";

import { useState } from "react";
import { useTradeInsQuery, type TradeInStatus } from "@/features/admin/api/exchangeApi";
import CountCard from "@/features/admin/CountCard";
import TradeInCard from "@/features/admin/exchange/TradeInCard";
import { errorMessage } from "@/lib/errors";

// Les reprises (lot 5, 15/11) : les téléphones que des clients ont rendus en échange. Une reprise entre en
// stock mais PAS en vente : elle attend ici, hors du site, jusqu'à ce que l'admin fixe son prix de revente.
// « Mettre en vente » en fait une affaire dans la fiche de son modèle ; son prix d'achat est le prix de reprise.
export default function TradeInsPage() {
  const [status, setStatus] = useState<TradeInStatus>("pending");
  const [published, setPublished] = useState<string | null>(null);
  const [text, setText] = useState("");
  const list = useTradeInsQuery(status);
  // Le nombre à mettre en vente, vu depuis l'autre onglet aussi.
  const pending = useTradeInsQuery("pending");
  const listed = useTradeInsQuery("listed");
  // Chercher dans la liste affichée : modèle, couleur, client, téléphone ou numéro d'échange.
  const words = text.trim().toLowerCase().split(/\s+/);
  const shown = list.data?.filter((tradeIn) => {
    const all = `${tradeIn.deviceModel.brand} ${tradeIn.deviceModel.name} ${tradeIn.color} ${tradeIn.customerName} ${tradeIn.customerPhone} ${tradeIn.orderReference}`.toLowerCase();
    return words.every((word) => all.includes(word));
  });

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl">Reprises</h1>
        <p className="text-sm text-ink-muted">Les appareils rendus par les clients : hors du site tant que le prix de revente n&apos;est pas fixé.</p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Reprises à afficher" className="grid grid-cols-2 gap-3 lg:w-[30rem]">
          <CountCard label="À vendre" hint="Prix à fixer" count={pending.data?.length} alert pressed={status === "pending"} onClick={() => setStatus("pending")} />
          <CountCard label="En vente" hint="Déjà publiées" count={listed.data?.length} pressed={status === "listed"} onClick={() => setStatus("listed")} />
        </div>
        <label className="block lg:w-80">
          <span className="sr-only">Chercher une reprise</span>
          <input className="input" type="search" autoComplete="off" maxLength={60} placeholder="Modèle, client, téléphone…" value={text} onChange={(event) => setText(event.target.value)} />
        </label>
      </div>

      {published ? (
        <p role="status" className="rounded-md bg-surface-2 p-3 font-semibold">
          « {published} » est en vente : elle est dans la fiche de son modèle, au prix que tu as fixé.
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
          {list.data?.length ? "Aucune reprise ne correspond à cette recherche." : status === "pending" ? "Aucune reprise à mettre en vente." : "Aucune reprise n'a encore été mise en vente."}
        </p>
      )}
    </div>
  );
}
