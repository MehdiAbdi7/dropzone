"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useDeletePartMutation, type PartRow } from "@/features/admin/api/partsApi";
import { Cost } from "@/features/admin/costs/CostGuard";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import ArrivalDialog from "./ArrivalDialog";
import PartFormDialog from "./PartFormDialog";
import PartJournalDialog from "./PartJournalDialog";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { repairCapabilities } from "@/features/admin/repairs/repairsView";
import { isOutOfStock, partState } from "./partsView";

// Une pièce de l'atelier, en CARTE (21/11, avant : une ligne) : le nom, les deux prix, le stock en pastille (rouge
// « Épuisée » à 0 : la pièce reste affichée pour qu'on voie ce qu'il faut racheter), puis les gestes en bas. La page
// range les cartes en grille. `categoryName` : montré seulement dans une recherche, qui traverse les catégories.
// `line` (13/12) : une ligne compacte pour la liste « Disponibles » (nom et appareils à gauche, stock, prix et gestes à droite),
// au lieu d'une carte ; `models` : les appareils de la pièce, en une ligne. Les fenêtres sont les mêmes.
export default function PartCard({ part, categoryName, line = false, models }: { part: PartRow; categoryName?: string; line?: boolean; models?: string }) {
  const [open, setOpen] = useState<"arrival" | "edit" | "journal" | null>(null);
  const close = () => setOpen(null);
  const out = isOutOfStock(part);
  // L'admin et le technicien créent, modifient et réapprovisionnent les pièces ; le vendeur et le responsable les lisent.
  const caps = repairCapabilities(useAdminRole());
  const [deletePart] = useDeletePartMutation();
  // Le refus du serveur (pièce utilisée dans une réparation), montré sous les boutons.
  const [problem, setProblem] = useState<string | null>(null);
  const remove = () =>
    deletePart(part.id)
      .unwrap()
      .then(() => setProblem(null))
      .catch((error) => setProblem(errorMessage(error)));

  const dialogs = (
    <>
      <ArrivalDialog open={open === "arrival"} part={part} onClose={close} />
      <PartFormDialog open={open === "edit"} part={part} onClose={close} />
      <PartJournalDialog open={open === "journal"} part={part} onClose={close} />
    </>
  );
  const stock = out ? (
    <span className="shrink-0 rounded-full bg-red px-2.5 py-0.5 text-xs font-bold text-on-red">Épuisée</span>
  ) : (
    <span className="shrink-0 rounded-full border border-line px-2.5 py-0.5 text-xs font-bold tabular-nums">{part.stock} en stock</span>
  );
  const actions = (
    <>
      {caps.editsPart ? (
        <button type="button" className="btn btn-primary btn-small" onClick={() => setOpen("arrival")}>
          + Arrivage
        </button>
      ) : null}
      {caps.editsPart ? (
        <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen("edit")}>
          Modifier
        </button>
      ) : null}
      {caps.seesPartJournal ? (
        <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen("journal")}>
          Journal
        </button>
      ) : null}
      {/* Supprimer (15/12) : Gérant et responsable magasin, les mêmes que pour corriger un stock. */}
      {caps.managesStock ? (
        <ConfirmDialog
          trigger="Supprimer"
          triggerClassName="btn btn-small border-red text-red hover:bg-red-soft"
          title={`Supprimer « ${part.name} » ?`}
          confirmLabel="Supprimer"
          onConfirm={remove}
        >
          La pièce disparaît pour de bon, avec son journal{part.stock > 0 ? ` et ses ${part.stock} en stock` : ""}. Ce clic ne se défait pas.
        </ConfirmDialog>
      ) : null}
      {problem ? (
        <p role="alert" className="field-error w-full">
          {problem}
        </p>
      ) : null}
    </>
  );

  if (line) {
    return (
      <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
        <div className="min-w-0 flex-1 basis-48">
          <h3 className="font-display text-sm font-bold leading-snug">{part.name}</h3>
          {partState(part) ? <p className="text-xs font-semibold">{partState(part)}</p> : null}
          {models ? <p className="truncate text-xs text-ink-muted">{models}</p> : null}
        </div>
        {stock}
        <p className="w-24 shrink-0 text-right text-sm tabular-nums">
          {formatPrice(part.salePrice)}
          {caps.seesPartCost ? (
            <span className="block text-xs text-ink-muted">
              achat <Cost>{formatPrice(part.purchasePrice)}</Cost>
            </span>
          ) : null}
        </p>
        <div className="flex flex-wrap gap-1.5">{actions}</div>
        {dialogs}
      </li>
    );
  }

  return (
    <li className="card flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {categoryName ? <p className="text-xs font-semibold uppercase tracking-wide text-blue-ink">{categoryName}</p> : null}
          <h2 className="font-display text-base font-bold leading-snug">{part.name}</h2>
          {partState(part) ? <p className="text-xs font-semibold">{partState(part)}</p> : null}
        </div>
        {stock}
      </div>
      <p className="text-sm text-ink-muted tabular-nums">
        {/* Le prix d'achat n'arrive qu'à l'admin et au technicien. */}
        {caps.seesPartCost ? (
          <>
            Achat <Cost>{formatPrice(part.purchasePrice)}</Cost> ·{" "}
          </>
        ) : null}
        Vente {formatPrice(part.salePrice)}
      </p>
      <div className="mt-auto flex flex-wrap gap-1.5">{actions}</div>
      {dialogs}
    </li>
  );
}
