"use client";

import { useState } from "react";
import { PlusIcon } from "@/components/ui/icons";
import { useModelsQuery } from "@/features/admin/api/catalogApi";
import { emptyTradeIn, MAX_TRADE_INS, tradeInPrice, tradeInProblem, withModel, type TradeInDraft } from "@/features/admin/exchange/exchange";
import TradeInForm from "@/features/admin/exchange/TradeInForm";
import { useColorPhoto } from "@/features/admin/exchange/useColorPhoto";
import EditDialog from "@/features/admin/products/EditDialog";
import PickFromCatalogue from "@/features/admin/sales/PickFromCatalogue";
import Dot from "@/features/admin/ui/Dot";
import { formatPrice } from "@/lib/format";
import type { ProductKind } from "@/types/api";
import PhoneTile from "./PhoneTile";
import { tradeInRows } from "./tradeInRows";

// Ce que le client peut rendre : des appareils (pas d'accessoire, pas de montre).
const KINDS: ProductKind[] = ["phone", "tablet", "laptop"];

const nameOf = (draft: TradeInDraft) => (draft.model ? `${draft.model.brand} ${draft.model.name}` : "Produit à reprendre");

type Window = { index: number; kind: "sheet" | "details" } | null;

// La colonne « Le client rend » d'un échange : 5 appareils au plus, chacun avec sa fiche de reprise et ses détails. Le bouton
// ouvre le parcours de la boutique (modèle puis couleur, en stock ou non), puis la fiche à remplir.
export default function TradeInSlots({ drafts, onChange }: { drafts: TradeInDraft[]; onChange: (drafts: TradeInDraft[]) => void }) {
  const [open, setOpen] = useState<Window>(null);
  // La place que le prochain choix du catalogue remplit : au bout de la liste, c'est un appareil de plus. Rien n'est ajouté
  // tant qu'un modèle n'est pas choisi.
  const [target, setTarget] = useState(0);
  const { data: models = [] } = useModelsQuery();
  const several = drafts.length > 1;
  const empty = !several && !drafts[0]?.model;
  const shown = open ? drafts[open.index] : undefined;
  const replace = (index: number, next: TradeInDraft) =>
    onChange(index < drafts.length ? drafts.map((current, place) => (place === index ? next : current)) : [...drafts, next]);

  return (
    <PickFromCatalogue
      kinds={KINDS}
      onPick={(modelName, color, kind) => {
        const model = models.find((one) => one.kind === kind && one.name === modelName);
        if (!model) return;
        replace(target, withModel(drafts[target] ?? emptyTradeIn(model.kind), model, color));
        setOpen({ index: target, kind: "sheet" });
      }}
    >
      {(pick) => {
        const choose = (index: number) => {
          setTarget(index);
          pick();
        };
        return (
          <>
          <section aria-label="Ce que le client rend" className="swap-side neon-deco">
            <div className="swap-head">
              <h2 className="text-base">Ce que le client rend{several ? ` (${drafts.length})` : ""}</h2>
              {!empty && drafts.length < MAX_TRADE_INS ? (
                <button type="button" className="btn btn-secondary btn-small" onClick={() => choose(drafts.length)}>
                  <PlusIcon size={16} />
                  Appareil
                </button>
              ) : null}
            </div>
            <div className="swap-list">
              {empty ? (
                <PhoneTile
                  label="Produit repris"
                  image={null}
                  empty="device"
                  actions={
                    <button type="button" className="btn btn-primary" onClick={() => choose(0)}>
                      Choisir le produit repris
                    </button>
                  }
                />
              ) : (
                drafts.map((draft, index) => (
                  <Returned
                    // La clé est la place : toutes les valeurs viennent de `drafts`, aucune case n'a d'état à elle.
                    key={index}
                    draft={draft}
                    index={index}
                    row={several}
                    onSheet={() => setOpen({ index, kind: "sheet" })}
                    onDetails={() => setOpen({ index, kind: "details" })}
                    // Un seul appareil : « Retirer » le vide, il en faut toujours un à reprendre.
                    onRemove={() => onChange(several ? drafts.filter((_, place) => place !== index) : [emptyTradeIn()])}
                  />
                ))
              )}
            </div>
          </section>

            <EditDialog
              done="Terminé"
              open={open?.kind === "sheet" && shown !== undefined}
              title={several && open ? `Fiche de reprise, appareil ${open.index + 1}` : "Fiche de reprise"}
              onClose={() => setOpen(null)}
            >
              {open && shown ? (
                <TradeInForm tiles draft={shown} onChange={(next) => replace(open.index, next)} idPrefix={`tradein-${open.index + 1}`} />
              ) : null}
            </EditDialog>
            <EditDialog
              open={open?.kind === "details" && shown !== undefined}
              title={shown ? nameOf(shown) : "Détails"}
              size="sm"
              onClose={() => setOpen(null)}
            >
              {shown ? <Details draft={shown} /> : null}
            </EditDialog>
          </>
        );
      }}
    </PickFromCatalogue>
  );
}

function Returned({
  draft,
  index,
  row,
  onSheet,
  onDetails,
  onRemove,
}: {
  draft: TradeInDraft;
  index: number;
  row: boolean;
  onSheet: () => void;
  onDetails: () => void;
  onRemove: () => void;
}) {
  const photo = useColorPhoto(draft);
  const price = tradeInPrice(draft);
  const state = draft.variant.grade ? `État ${draft.variant.grade}/10` : "";
  const done = tradeInProblem(draft) === null;

  return (
    <PhoneTile
      row={row}
      label={`Produit repris ${index + 1}`}
      image={photo}
      name={nameOf(draft)}
      subtitle={[draft.variant.options.Couleur, draft.variant.options.Stockage, state].filter(Boolean).join(" · ")}
      actions={
        <>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            aria-label={`Fiche de reprise (${done ? "remplie" : "à remplir"})`}
            onClick={onSheet}
          >
            <Dot done={done} />
            Fiche
          </button>
          <button type="button" className="btn btn-secondary btn-small" onClick={onDetails}>
            Détails
          </button>
          <button type="button" className="btn btn-secondary btn-small" onClick={onRemove}>
            Retirer
          </button>
        </>
      }
    >
      <p className="phone-tile-price">{Number.isNaN(price) ? "Prix à saisir" : formatPrice(price)}</p>
    </PhoneTile>
  );
}

function Details({ draft }: { draft: TradeInDraft }) {
  return (
    <dl className="facts">
      {tradeInRows(draft).map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
