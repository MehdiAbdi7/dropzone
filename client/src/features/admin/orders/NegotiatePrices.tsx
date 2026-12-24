"use client";

import ConditionBadge from "@/features/admin/ui/ConditionBadge";
import { useIsOwner } from "@/features/admin/AdminRoleContext";
import { useState } from "react";
import { ChevronDownIcon, TagIcon } from "@/components/ui/icons";
import { Cost, useCostReveal } from "@/features/admin/costs/CostGuard";
import { reductionText } from "@/features/admin/sales/ticket";
import { formatPrice } from "@/lib/format";
import { negotiationProfit, negotiationState, type NegotiableItem } from "./negotiation";

// Négocier le prix de chaque article avant de valider un retrait ou de confirmer une livraison
// (16/11, lot 3). Repliée par défaut : le cas courant (pas de négociation) n'est pas ralenti. Les
// prix saisis vivent dans la page (`prices`), pour que le bouton d'action les envoie et affiche le
// nouveau total. Les cadeaux ne se négocient pas : absents.
export default function NegotiatePrices({
  items,
  prices,
  onPrice,
  shippingFee,
}: {
  items: NegotiableItem[];
  prices: Record<number, number>;
  onPrice: (id: number, value: number) => void;
  shippingFee: number;
}) {
  const lines = items.filter((item) => !item.isGift);
  const state = negotiationState(items, prices, shippingFee);
  const profit = negotiationProfit(items, prices);
  // Une seule clé pour le panneau : un code montre l'achat et le bénéfice de toute la commande.
  const costKey = `negociation:${items[0]?.id}`;
  const { keepAlive } = useCostReveal(costKey);
  const owner = useIsOwner();
  // Sans le prix d'achat reçu de l'API, « … » : il arrive juste après le code.
  const money = (value: number | null | undefined) => (value === undefined ? "…" : value === null ? "inconnu" : formatPrice(value));
  // Ouvert ou fermé par le vendeur, jamais par le calcul : un panneau qui se refermait quand le champ
  // était vide (rien à envoyer) lui faisait perdre la saisie et cachait l'erreur.
  const [open, setOpen] = useState(false);
  return (
    <details className="fold" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        <TagIcon size={18} />
        Négocier les prix
        <ChevronDownIcon size={18} />
      </summary>
      <div className="fold-body space-y-3">
        {lines.map((item) => {
          const value = item.id in prices ? prices[item.id] : item.unitPrice;
          const reduction = reductionText({ listPrice: item.listPrice ?? item.unitPrice, unitPrice: value });
          return (
            <div key={item.id} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_11rem] sm:items-end">
              <p className="font-semibold">
                {item.quantity} × {item.name} {item.condition ? <ConditionBadge condition={item.condition} /> : null}
                {reduction ? <span className="block text-sm font-normal text-ink-muted">{reduction}</span> : null}
                {owner ? (
                  <span className="block text-sm font-normal text-ink-muted">
                    Achat : <Cost id={costKey}>{money(item.unitCost)}</Cost> · Bénéfice :{" "}
                    <Cost label="Bénéfice" id={costKey}>
                      {money(item.unitCost === undefined ? undefined : profit.lines[item.id])}
                    </Cost>
                  </span>
                ) : null}
              </p>
              <label className="block text-sm font-semibold">
                <span className="label">Prix accordé (DA)</span>
                <input
                  className="input"
                  inputMode="numeric"
                  aria-label={`Prix accordé de ${item.name}`}
                  value={Number.isNaN(value) ? "" : value}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, "");
                    onPrice(item.id, digits === "" ? Number.NaN : Number(digits));
                    // On négocie : le bénéfice ne doit pas se recacher pendant qu'on tape.
                    keepAlive();
                  }}
                />
              </label>
            </div>
          );
        })}
        {state.problem ? (
          <p role="alert" className="field-error">
            {state.problem}
          </p>
        ) : (
          <p className="text-sm text-ink-muted" aria-live="polite">
            Nouveau total : <strong className="tabular-nums">{formatPrice(state.total)}</strong>
            {shippingFee > 0 ? ` (livraison ${formatPrice(shippingFee)} comprise)` : ""}
          </p>
        )}
        {state.problem || !owner ? null : (
          <p className="text-sm text-ink-muted" aria-live="polite">
            Bénéfice de la commande :{" "}
            <strong className="tabular-nums">
              <Cost label="Bénéfice" id={costKey}>
                {money(items.some((item) => item.unitCost === undefined) ? undefined : profit.total)}
              </Cost>
            </strong>
          </p>
        )}
      </div>
    </details>
  );
}
