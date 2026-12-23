"use client";

import { useState, type ReactNode } from "react";
import EditDialog from "@/features/admin/products/EditDialog";
import type { ProductKind } from "@/types/api";
import ShopPicker from "./ShopPicker";

// L'appareil d'un client (réparation, reprise) trouvé dans le catalogue : le parcours de la vente (catégorie, marque,
// série, modèle) puis la couleur du modèle, sans états ni stock.
export default function PickFromCatalogue({
  onPick,
  kinds,
  children,
}: {
  onPick: (modelName: string, color: string, kind: ProductKind) => void;
  // Les sortes proposées ; sans elles, tous les appareils.
  kinds?: ProductKind[];
  // Un autre déclencheur que le bouton habituel.
  children?: (open: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      {children ? (
        children(() => setOpen(true))
      ) : (
        <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen(true)}>
          Chercher dans le catalogue
        </button>
      )}
      <EditDialog size="lg" open={open} title="Appareil du catalogue" onClose={() => setOpen(false)}>
        <ShopPicker
          {...(kinds ? { colorKinds: kinds } : {})}
          onPickColor={(modelName, color, kind) => {
            onPick(modelName, color, kind);
            setOpen(false);
          }}
        />
      </EditDialog>
    </div>
  );
}
