"use client";

import { useState } from "react";
import { useTradeInsQuery } from "@/features/admin/api/exchangeApi";
import TradeInCard from "@/features/admin/exchange/TradeInCard";
import { SearchIcon, SwapIcon } from "@/components/ui/icons";
import EmptyState from "@/features/admin/ui/EmptyState";
import Loading from "@/features/admin/ui/Loading";
import { PageTools } from "@/features/admin/PageSlots";
import SearchField from "@/features/admin/ui/SearchField";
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
      <PageTools>
        <SearchField label="Chercher une reprise" placeholder="Modèle, client, téléphone…" value={text} onChange={setText} />
      </PageTools>

      {published ? (
        <p role="status" className="tone-note" data-tone="green">
          « {published} » est en vente. Vous la retrouvez dans Stock et dans la fiche de son modèle.
        </p>
      ) : null}

      {list.error ? (
        <p role="alert" className="field-error">
          {errorMessage(list.error)}
        </p>
      ) : list.isLoading ? (
        <Loading />
      ) : shown?.length ? (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {shown.map((tradeIn) => (
            <TradeInCard key={tradeIn.id} tradeIn={tradeIn} onPublished={setPublished} />
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={list.data?.length ? SearchIcon : SwapIcon}
          title={list.data?.length ? "Aucune reprise trouvée" : "Aucune reprise en attente"}
          text={list.data?.length ? "Essayez le modèle, le nom ou le téléphone du client." : "Un appareil repris au Comptoir, onglet Échange, attendra ici son prix de revente."}
        />
      )}
    </div>
  );
}
