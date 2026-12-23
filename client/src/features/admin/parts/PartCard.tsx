"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { ClockIcon, PencilIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { useDeletePartMutation, type PartRow } from "@/features/admin/api/partsApi";
import { Cost } from "@/features/admin/costs/CostGuard";
import { errorMessage } from "@/lib/errors";
import { formatPrice } from "@/lib/format";
import ArrivalDialog from "./ArrivalDialog";
import PartFormDialog from "./PartFormDialog";
import PartJournalDialog from "./PartJournalDialog";
import { useAdminRole } from "@/features/admin/AdminRoleContext";
import { repairCapabilities } from "@/features/admin/repairs/repairsView";
import { isOutOfStock, partFullState, partState } from "./partsView";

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
  const stock = (
    <span className="tone-pill" data-tone={out ? "red" : "blue"}>
      {out ? "Épuisée" : `${part.stock} en stock`}
    </span>
  );
  // Un seul geste écrit en toutes lettres, celui de tous les jours ; les autres sont des icônes (23/12) : quatre boutons
  // pleins par ligne cachaient le nom et le prix de la pièce.
  const actions = (
    <>
      {caps.editsPart ? (
        <button type="button" className="btn btn-secondary btn-small gap-1.5" onClick={() => setOpen("arrival")}>
          <PlusIcon size={16} />
          Arrivage
        </button>
      ) : null}
      {caps.editsPart ? (
        <button type="button" className="row-icon" aria-label={`Modifier ${part.name}`} title="Modifier" onClick={() => setOpen("edit")}>
          <PencilIcon size={18} />
        </button>
      ) : null}
      {caps.seesPartJournal ? (
        <button type="button" className="row-icon" aria-label={`Journal de ${part.name}`} title="Journal des mouvements" onClick={() => setOpen("journal")}>
          <ClockIcon size={18} />
        </button>
      ) : null}
      {/* Supprimer (15/12) : Gérant et responsable magasin, les mêmes que pour corriger un stock. */}
      {caps.managesStock ? (
        <ConfirmDialog
          trigger={<TrashIcon size={18} />}
          triggerLabel={`Supprimer ${part.name}`}
          triggerClassName="row-icon row-icon-danger"
          title={`Supprimer « ${part.name} » ?`}
          confirmLabel="Supprimer"
          onConfirm={remove}
        >
          La pièce disparaît pour de bon, avec son journal{part.stock > 0 ? ` et ses ${part.stock} en stock` : ""}. Ce clic ne se défait pas.
        </ConfirmDialog>
      ) : null}
    </>
  );
  const failure = problem ? (
    <p role="alert" className="field-error w-full">
      {problem}
    </p>
  ) : null;

  // Téléphone : le nom sur toute la largeur, le prix et le stock dessous, puis les gestes. Dès la tablette, tout sur une ligne.
  if (line) {
    return (
      <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3.5 py-3 md:grid-cols-[minmax(0,1fr)_7rem_7rem_auto] md:gap-x-4">
        <div className="col-span-2 min-w-0 md:col-span-1">
          <h3 className="font-display text-sm leading-snug font-bold">{part.name}</h3>
          <p className="text-xs text-ink-muted md:truncate">{[partFullState(part), models].filter(Boolean).join(" · ")}</p>
        </div>
        <p className="font-display text-sm font-bold tabular-nums md:order-3 md:text-right">
          {formatPrice(part.salePrice)}
          {caps.seesPartCost ? (
            <span className="block font-sans text-xs font-normal text-ink-muted">
              achat <Cost>{formatPrice(part.purchasePrice)}</Cost>
            </span>
          ) : null}
        </p>
        <div className="md:order-2">{stock}</div>
        <div className="col-span-2 flex items-center justify-end gap-1 md:order-4 md:col-span-1">{actions}</div>
        {failure}
        {dialogs}
      </li>
    );
  }

  return (
    <li className="card flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {categoryName ? <p className="text-xs font-semibold text-blue-ink">{categoryName}</p> : null}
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
      <div className="mt-auto flex items-center justify-end gap-1">{actions}</div>
      {failure}
      {dialogs}
    </li>
  );
}
