"use client";

import EditDialog from "@/features/admin/products/EditDialog";
import ShopPicker from "@/features/admin/sales/ShopPicker";
import type { CardActions } from "@/features/admin/sales/VariantPicker";

// La fenêtre du parcours de la boutique, au Comptoir (la vente comme l'échange).
export default function CatalogueDialog({
  open,
  onClose,
  message,
  ...actions
}: CardActions & { open: boolean; onClose: () => void; message: string }) {
  return (
    <EditDialog open={open} title="Catalogue" size="lg" done={actions.onPick ? "Voir le ticket" : undefined} onClose={onClose}>
      {open ? <ShopPicker message={message} {...actions} /> : null}
    </EditDialog>
  );
}
