"use client";

import { formatPrice } from "@/lib/format";
import { emptyTradeIn, MAX_TRADE_INS, tradeInsTotal, type TradeInDraft } from "./exchange";
import TradeInForm from "./TradeInForm";

// Les téléphones que le client rend dans un échange (30/11, demande de Mehdi : un client en donne parfois 2 ou 3). Une fiche complète
// par téléphone (TradeInForm : modèle, couleur, état, garantie et SON prix de reprise), un bouton « + » pour en ajouter un autre,
// un bouton pour en retirer, et le cumul des prix en bas. Les fiches sont dans l'ordre de saisie : leur numéro est leur place dans la liste.
export default function TradeInsForm({ drafts, onChange }: { drafts: TradeInDraft[]; onChange: (drafts: TradeInDraft[]) => void }) {
  const total = tradeInsTotal(drafts);
  const several = drafts.length > 1;

  // Remplacer UNE fiche sans toucher aux autres : on recopie la liste en changeant seulement la place `index`.
  const replaceAt = (index: number, draft: TradeInDraft) => onChange(drafts.map((current, place) => (place === index ? draft : current)));
  const removeAt = (index: number) => onChange(drafts.filter((_, place) => place !== index));

  return (
    <div className="space-y-4">
      {drafts.map((draft, index) => (
        // La clé est la place : retirer un téléphone du milieu décale les suivants, et React les réaffiche avec les bonnes valeurs
        // (elles viennent toutes de `drafts`, aucune fiche ne garde d'état à elle).
        <section key={index} aria-label={`Téléphone repris ${index + 1}`} className="space-y-2">
          {several ? (
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold">Téléphone {index + 1}</h3>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => removeAt(index)}>
                Retirer ce téléphone
              </button>
            </div>
          ) : null}
          <TradeInForm draft={draft} onChange={(next) => replaceAt(index, next)} idPrefix={`tradein-${index + 1}`} />
        </section>
      ))}

      <button
        type="button"
        className="btn btn-secondary w-full"
        disabled={drafts.length >= MAX_TRADE_INS}
        onClick={() => onChange([...drafts, emptyTradeIn()])}
      >
        + Ajouter un autre téléphone{drafts.length >= MAX_TRADE_INS ? ` (${MAX_TRADE_INS} au plus)` : ""}
      </button>

      {several ? (
        <p className="rounded-lg border border-line bg-surface-2 p-3 font-semibold" aria-live="polite">
          Total repris : {Number.isNaN(total) ? "il manque un prix" : formatPrice(total)}
        </p>
      ) : null}
    </div>
  );
}
