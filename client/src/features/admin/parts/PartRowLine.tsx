"use client";

import { useState, type ComponentType } from "react";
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
import { isOutOfStock, partFullState } from "./partsView";

// Les colonnes d'une ligne sur ordinateur, les mêmes que l'en-tête (PartGroups) : icône, nom, vente, achat, gestes.
export const PART_COLUMNS = "xl:grid-cols-[2.75rem_minmax(0,1fr)_8rem_8rem_16.5rem] xl:gap-x-4";

// Une pièce dans la liste (30/12) : la ligne d'un produit de « Produits et stock », avec l'icône de sa catégorie à la place de
// la photo. `models` : les appareils de la pièce, en une ligne.
export default function PartRowLine({ part, icon: Icon, models }: { part: PartRow; icon: ComponentType<{ size?: number }>; models?: string }) {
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
  // Téléphone : le nom, puis le prix et le stock dessous, puis les gestes. Sur ordinateur, les colonnes de l'en-tête (PartGroups).
  return (
    <li className={`${PART_COLUMNS} grid grid-cols-[auto_minmax(0,1fr)] items-center md:grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 px-3 py-2.5 transition-colors hover:bg-surface-2/60 xl:px-4`}>
      <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-muted max-xl:row-span-2" aria-hidden="true">
        <Icon size={20} />
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 text-sm leading-snug font-semibold">{part.name}</span>
        <span className="block text-xs text-ink-muted xl:truncate">{[partFullState(part), models].filter(Boolean).join(" · ")}</span>
      </span>
      <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums xl:block xl:text-right">
        <span className="text-sm font-bold xl:block">{formatPrice(part.salePrice)}</span>
        <span className={`text-xs whitespace-nowrap ${out ? "font-bold text-red" : "text-ink-muted"}`}>{out ? "Épuisée" : `${part.stock} en stock`}</span>
        {/* Le prix d'achat n'arrive qu'au Gérant. */}
        {caps.seesPartCost ? (
          <span className="text-xs text-ink-muted xl:hidden">
            achat <Cost>{formatPrice(part.purchasePrice)}</Cost>
          </span>
        ) : null}
      </span>
      {caps.seesPartCost ? (
        <span className="hidden text-right text-sm text-ink-muted tabular-nums xl:block">
          <Cost>{formatPrice(part.purchasePrice)}</Cost>
        </span>
      ) : null}
      {caps.editsPart || caps.seesPartJournal || caps.managesStock ? (
        <span className="col-span-full flex items-center justify-end gap-1 md:col-span-1 md:col-start-3 md:row-span-2 md:row-start-1 xl:col-start-5 xl:row-span-1">{actions}</span>
      ) : null}
      {problem ? (
        <p role="alert" className="field-error col-span-full">
          {problem}
        </p>
      ) : null}
      <ArrivalDialog open={open === "arrival"} part={part} onClose={close} />
      <PartFormDialog open={open === "edit"} part={part} onClose={close} />
      <PartJournalDialog open={open === "journal"} part={part} onClose={close} />
    </li>
  );
}
