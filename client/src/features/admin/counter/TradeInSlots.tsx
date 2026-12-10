"use client";

import { useState } from "react";
import ProductImage from "@/components/ui/ProductImage";
import { CloseIcon, DocumentIcon, EyeIcon } from "@/components/ui/icons";
import { useModelColorsQuery } from "@/features/admin/api/colorsApi";
import { emptyTradeIn, MAX_TRADE_INS, tradeInPrice, tradeInProblem, type TradeInDraft } from "@/features/admin/exchange/exchange";
import TradeInForm from "@/features/admin/exchange/TradeInForm";
import EditDialog from "@/features/admin/products/EditDialog";
import { formatPrice } from "@/lib/format";
import PhoneTile, { TileButton, tileGrid } from "./PhoneTile";
import { tradeInRows } from "./tradeInRows";

const nameOf = (draft: TradeInDraft) => (draft.model ? `${draft.model.brand} ${draft.model.name}` : "Téléphone à reprendre");

// La photo officielle de la couleur choisie ; sans elle (hors ligne, ou rôle sans accès), l'icône du téléphone.
function useColorPhoto(draft: TradeInDraft) {
  const { data } = useModelColorsQuery(draft.model?.id ?? 0, { skip: !draft.model });
  return data?.colors.find((color) => color.name === draft.variant.options.Couleur)?.photoUrl ?? null;
}

type Window = { index: number; kind: "sheet" | "details" } | null;

// La case de droite d'un échange : un téléphone repris la remplit, plusieurs se la partagent en carrés (5 au plus),
// chacun avec ses boutons.
export default function TradeInSlots({ drafts, onChange }: { drafts: TradeInDraft[]; onChange: (drafts: TradeInDraft[]) => void }) {
  const [open, setOpen] = useState<Window>(null);
  const several = drafts.length > 1;
  const canAdd = drafts.length < MAX_TRADE_INS;
  const compact = drafts.length > 1;
  const shown = open ? drafts[open.index] : undefined;
  const add = () => onChange([...drafts, emptyTradeIn()]);
  // Un seul téléphone : « Retirer » le vide, il en faut toujours un à reprendre.
  const remove = (index: number) => onChange(several ? drafts.filter((_, place) => place !== index) : [emptyTradeIn()]);

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base">Le client rend{several ? ` (${drafts.length})` : ""}</h2>
        {several ? null : (
          <button type="button" className="btn btn-secondary btn-small" onClick={add}>
            + Téléphone
          </button>
        )}
      </div>
      <div className={tileGrid(several ? drafts.length + (canAdd ? 1 : 0) : 1)}>
        {drafts.map((draft, index) => (
          <Tile
            // La clé est la place : toutes les valeurs viennent de `drafts`, aucune case n'a d'état à elle.
            key={index}
            draft={draft}
            index={index}
            compact={compact}
            onSheet={() => setOpen({ index, kind: "sheet" })}
            onDetails={() => setOpen({ index, kind: "details" })}
            onRemove={() => remove(index)}
          />
        ))}
        {several && canAdd ? (
          <button type="button" className="min-h-16 rounded-lg border border-dashed border-line font-semibold text-ink-muted lg:min-h-0" onClick={add}>
            + Téléphone
          </button>
        ) : null}
      </div>

      <EditDialog
        open={open?.kind === "sheet" && shown !== undefined}
        title={several && open ? `Fiche de reprise · téléphone ${open.index + 1}` : "Fiche de reprise"}
        onClose={() => setOpen(null)}
      >
        {open && shown ? (
          <TradeInForm
            paged
            draft={shown}
            onChange={(next) => onChange(drafts.map((current, place) => (place === open.index ? next : current)))}
            idPrefix={`tradein-${open.index + 1}`}
          />
        ) : null}
      </EditDialog>

      <EditDialog open={open?.kind === "details" && shown !== undefined} title={shown ? nameOf(shown) : "Détails"} size="sm" onClose={() => setOpen(null)}>
        {shown ? <Details draft={shown} /> : null}
      </EditDialog>
    </>
  );
}

function Tile({
  draft,
  index,
  compact,
  onSheet,
  onDetails,
  onRemove,
}: {
  draft: TradeInDraft;
  index: number;
  compact: boolean;
  onSheet: () => void;
  onDetails: () => void;
  onRemove: () => void;
}) {
  const photo = useColorPhoto(draft);
  const price = tradeInPrice(draft);
  const state = draft.variant.grade ? `État ${draft.variant.grade}/10` : "";
  const subtitle = [draft.variant.options.Couleur, draft.variant.options.Stockage, state].filter(Boolean).join(" · ");

  return (
    <PhoneTile
      label={`Téléphone repris ${index + 1}`}
      image={photo}
      name={nameOf(draft)}
      {...(subtitle ? { subtitle } : {})}
      actions={
        <>
          <TileButton label="Fiche de reprise" icon={<DocumentIcon />} compact={compact} status={tradeInProblem(draft) === null} onClick={onSheet} />
          <TileButton label="Détails" icon={<EyeIcon />} compact={compact} onClick={onDetails} />
          <TileButton label="Retirer" icon={<CloseIcon />} compact={compact} onClick={onRemove} />
        </>
      }
    >
      <p className="font-display text-sm font-bold tabular-nums">{Number.isNaN(price) ? "Prix à saisir" : formatPrice(price)}</p>
    </PhoneTile>
  );
}

function Details({ draft }: { draft: TradeInDraft }) {
  const photo = useColorPhoto(draft);
  return (
    <div className="space-y-4">
      {photo ? (
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-surface-2">
          <ProductImage offline src={photo} alt="" sizes="(min-width: 640px) 28rem, 90vw" />
        </div>
      ) : null}
      <dl className="space-y-2 text-sm">
        {tradeInRows(draft).map((row) => (
          <div key={row.label} className="flex justify-between gap-4 border-b border-line pb-2 last:border-0">
            <dt className="shrink-0 text-ink-muted">{row.label}</dt>
            <dd className="text-right font-semibold">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
