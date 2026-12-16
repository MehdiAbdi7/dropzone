"use client";

import { useState } from "react";
import EditDialog from "@/features/admin/products/EditDialog";
import PartCategoriesPanel from "./PartCategoriesPanel";
import { PartForm } from "./PartFormDialog";
import type { PartDevice } from "./partsView";

type Tab = "part" | "categories";

// « Ajout et personnalisation » (21/11) : tout ce qui se règle à la main sur la page Pièces, dans une seule fenêtre,
// sans page de plus. « Nouvelle pièce » : on clique la catégorie, puis on crée la pièce dedans (comme pour un
// produit). « Catégories » : on les ajoute, on les renomme, on les supprime (admin seul : le technicien ne voit que
// la création d'une pièce).
export default function PartsManagerDialog({
  open,
  onClose,
  canEditCategories,
  modelId,
  device,
}: {
  // Le type ouvert sur la page : la pièce et les catégories créées sont les siennes.
  device: PartDevice;
  open: boolean;
  onClose: () => void;
  canEditCategories: boolean;
  // L'appareil ouvert sur la page : la pièce créée lui est liée d'office.
  modelId?: number;
}) {
  return (
    <EditDialog open={open} title="Ajout et personnalisation" size="sm" onClose={onClose}>
      <Body canEditCategories={canEditCategories} modelId={modelId} device={device} />
    </EditDialog>
  );
}

// Monté seulement fenêtre ouverte (EditDialog) : chaque ouverture repart sur « Nouvelle pièce ».
function Body({ canEditCategories, modelId, device }: { canEditCategories: boolean; modelId?: number; device: PartDevice }) {
  const [tab, setTab] = useState<Tab>("part");
  // `created` : le nom de la dernière pièce créée, pour confirmer ; `round` remet le formulaire à zéro pour la suivante.
  const [created, setCreated] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  return (
    <div className="space-y-5 p-5">
      {canEditCategories ? (
        <div role="group" aria-label="Que veux-tu régler ?" className="segmented">
          <button type="button" aria-pressed={tab === "part"} onClick={() => setTab("part")}>
            Nouvelle pièce
          </button>
          <button type="button" aria-pressed={tab === "categories"} onClick={() => setTab("categories")}>
            Catégories
          </button>
        </div>
      ) : null}

      {tab === "part" ? (
        <div className="space-y-4">
          {created ? (
            <p role="status" className="rounded-lg bg-blue-soft px-3 py-2 text-sm font-semibold text-blue-ink">
              « {created} » est créée. Tu peux en ajouter une autre.
            </p>
          ) : null}
          <PartForm
            key={round}
            device={device}
            initialModelIds={modelId ? [modelId] : []}
            onDone={(name) => {
              setCreated(name);
              setRound((value) => value + 1);
            }}
          />
        </div>
      ) : (
        <PartCategoriesPanel device={device} />
      )}
    </div>
  );
}
