"use client";

import { DialogFooter } from "@/components/ui/DialogFooter";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { useState, useId, type FormEvent } from "react";
import { usePublishTradeInMutation, useUpdateTradeInMutation, type TradeInRow } from "@/features/admin/api/exchangeApi";
import ProductImage from "@/components/ui/ProductImage";
import { PhoneIcon } from "@/components/ui/icons";
import { useModelColorsQuery } from "@/features/admin/api/colorsApi";
import ColorTag from "@/features/admin/ColorTag";
import { Cost } from "@/features/admin/costs/CostGuard";
import EditDialog from "@/features/admin/products/EditDialog";
import { errorMessage } from "@/lib/errors";
import { formatOptions, formatPrice } from "@/lib/format";
import { tradeInProblem, type TradeInDraft } from "./exchange";
import TradeInForm from "./TradeInForm";
import { DismantleDialog, UsePartDialog } from "./TradeInPartsDialogs";
import { buildTradeInUpdateBody, marginText, repairCostOf, resaleProblem, resalePrice, sheetSummary, tradeInToDraft } from "./tradeInView";
import { useCanEdit } from "@/features/admin/ReadOnly";

const dayLabel = (iso: string) => {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
};

// Une reprise du client (lot 5) : son téléphone, ce que le magasin lui a donné, et deux boutons (refonte du 18/11) :
// « Modifier la fiche » (le téléphone a été remis en état : batterie neuve, écran… la fiche le dit et les frais
// s'ajoutent au prix d'achat) et « Mettre en vente » (le prix de revente, fixé par l'admin). Chacun ouvre sa fenêtre.
export default function TradeInCard({ tradeIn, onPublished }: { tradeIn: TradeInRow; onPublished: (name: string) => void }) {
  const [open, setOpen] = useState<"edit" | "publish" | "usePart" | "dismantle" | null>(null);
  // En consultation, la reprise se lit : ses gestes sont ceux de l'admin.
  const canEdit = useCanEdit();
  // Le prix de reprise et le coût, la mise en vente et le démontage sont au Gérant (16/12).
  const owner = useAdminRole() === "admin";
  // La photo officielle de sa couleur ; sans elle (rôle sans accès, hors ligne), une icône.
  const { data: colors } = useModelColorsQuery(tradeIn.deviceModel.id);
  const photo = colors?.colors.find((color) => color.name === tradeIn.color)?.photoUrl ?? null;
  const kept = Object.fromEntries(Object.entries(tradeIn.sheet.options ?? {}).filter(([key]) => key !== "Couleur"));
  const name = `${tradeIn.deviceModel.brand} ${tradeIn.deviceModel.name}`;
  const close = () => setOpen(null);

  return (
    <li className="card flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-surface-2">
          {photo ? <ProductImage offline src={photo} alt="" sizes="80px" /> : <PhoneIcon className="absolute inset-0 m-auto h-10 w-10 text-ink-muted/50" />}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-lg leading-tight">{name}</h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <ColorTag color={tradeIn.color} />
            <span className="text-sm text-ink-muted">{formatOptions(kept)}</span>
          </div>
          {owner ? <p className="font-display font-bold tabular-nums">Repris à {formatPrice(tradeIn.price)}</p> : null}
          {/* Étape 6 : un appareil en panne laissé par un remplacement sous garantie (réparation R-…), repris à 0 DA. */}
          {tradeIn.repairNumber !== null ? (
            <p className="inline-block rounded-full bg-blue-soft px-2.5 py-0.5 text-xs font-bold">Remplacement sous garantie · {tradeIn.repairReference}</p>
          ) : null}
        </div>
      </div>
      <p className="text-sm">{sheetSummary(tradeIn.sheet) || "Fiche d'état sans détail"}</p>
      {/* Ce que l'appareil a coûté au magasin : la reprise, plus les pièces et la remise en état. Toujours affiché, car sans
          le code le serveur n'envoie pas la remise en état. */}
      {owner ? (
        <p className="text-sm font-semibold">
          Coût de l&apos;appareil :{" "}
          <Cost label="Coût de l'appareil">
            {formatPrice(tradeIn.price + tradeIn.repairCost)}
            {tradeIn.repairCost > 0 ? ` (dont pièces et remise en état ${formatPrice(tradeIn.repairCost)})` : ""}
          </Cost>
        </p>
      ) : null}
      <p className="text-sm text-ink-muted">
        Échange {tradeIn.orderReference} du {dayLabel(tradeIn.businessDate)} · {tradeIn.customerName} · {tradeIn.customerPhone}
      </p>

      {!canEdit ? (
        <p className="border-t border-line pt-3 text-sm font-semibold">En attente de mise en vente.</p>
      ) : (
        <div className="mt-auto grid grid-cols-2 gap-2 border-t border-line pt-3">
          <button type="button" className="btn btn-secondary" onClick={() => setOpen("edit")}>
            Modifier la fiche
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setOpen("usePart")}>
            Utiliser une pièce
          </button>
          {owner ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setOpen("dismantle")}>
                Démonter pour pièces
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setOpen("publish")}>
                Mettre en vente
              </button>
            </>
          ) : null}
          <UsePartDialog open={open === "usePart"} tradeIn={tradeIn} onClose={close} />
          <DismantleDialog open={open === "dismantle"} tradeIn={tradeIn} onClose={close} />
          <EditDialog open={open === "edit"} title={`Modifier la fiche : ${name}`} onClose={close} closeLabel="Annuler">
            <EditForm tradeIn={tradeIn} onDone={close} />
          </EditDialog>
          <EditDialog open={open === "publish"} title={`Mettre en vente : ${name}`} size="sm" onClose={close} closeLabel="Annuler">
            <PublishForm
              tradeIn={tradeIn}
              onDone={() => {
                close();
                onPublished(name);
              }}
            />
          </EditDialog>
        </div>
      )}
    </li>
  );
}

// Modifier la fiche d'état de la reprise (batterie, pièces changées, défauts, garantie…) et les frais de remise en état.
function EditForm({ tradeIn, onDone }: { tradeIn: TradeInRow; onDone: () => void }) {
  const [draft, setDraft] = useState<TradeInDraft>(() => tradeInToDraft(tradeIn));
  const [save, { isLoading, error }] = useUpdateTradeInMutation();
  const repair = repairCostOf(draft.repairCost);
  const problem = tradeInProblem(draft) ?? (Number.isNaN(repair) ? "Les frais de remise en état : un nombre entier de dinars." : null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (problem) return;
    try {
      await save({ id: tradeIn.id, body: buildTradeInUpdateBody(draft) }).unwrap();
      onDone();
    } catch {
      // L'erreur RTK Query est affichée sous le bouton ; la fiche reste telle quelle.
    }
  }

  const formId = useId();

  return (
    <form id={formId} onSubmit={submit} className="space-y-4" noValidate>
      <TradeInForm draft={draft} onChange={setDraft} editing />
      <DialogFooter>
        {problem ? <p className="w-full text-sm text-ink-muted">{problem}</p> : null}
        {error ? (
          <p role="alert" className="field-error w-full">
            {errorMessage(error)}
          </p>
        ) : null}
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading || problem !== null}>
          {isLoading ? "Enregistrement…" : "Enregistrer la fiche"}
        </button>
      </DialogFooter>
    </form>
  );
}

// Le prix de revente, fixé par l'admin. La marge compte le prix de reprise ET les frais de remise en état.
function PublishForm({ tradeIn, onDone }: { tradeIn: TradeInRow; onDone: () => void }) {
  const [price, setPrice] = useState("");
  const [publish, { isLoading, error }] = usePublishTradeInMutation();
  const problem = resaleProblem(price);
  const cost = tradeIn.price + tradeIn.repairCost;
  const margin = marginText(resalePrice(price), cost);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (problem) return;
    try {
      await publish({ id: tradeIn.id, price: resalePrice(price) }).unwrap();
      onDone();
    } catch {
      // L'erreur RTK Query est affichée sous le champ ; la reprise reste dans la liste.
    }
  }

  const formId = useId();

  return (
    <form id={formId} onSubmit={submit} className="space-y-4">
      <p className="text-sm text-ink-muted">
        Prix d&apos;achat de l&apos;occasion :{" "}
        <Cost>
          {formatPrice(cost)}
          {tradeIn.repairCost > 0 ? ` (reprise ${formatPrice(tradeIn.price)} + remise en état ${formatPrice(tradeIn.repairCost)})` : ""}
        </Cost>
        .
      </p>
      <label className="block text-sm font-semibold">
        <span className="label">Prix de revente (DA)</span>
        <input
          className="input w-full"
          inputMode="numeric"
          aria-label="Prix de revente"
          value={price}
          onChange={(event) => setPrice(event.target.value.replace(/\D/g, ""))}
        />
      </label>
      {margin ? (
        <p className="text-sm font-semibold" aria-live="polite">
          <Cost label="Marge">{margin}</Cost>
        </p>
      ) : null}
      <DialogFooter>
        {error ? (
          <p role="alert" className="field-error w-full">
            {errorMessage(error)}
          </p>
        ) : null}
        <button type="submit" form={formId} className="btn btn-primary" disabled={isLoading || problem !== null}>
          {isLoading ? "Mise en vente…" : "Mettre en vente"}
        </button>
      </DialogFooter>
    </form>
  );
}
