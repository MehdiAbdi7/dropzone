"use client";

import { useState, type ReactNode } from "react";
import EditDialog from "@/features/admin/products/EditDialog";

// Les documents d'une fiche, derrière un seul bouton : ils prenaient le haut de la fenêtre et repoussaient l'étape en
// cours sous le bas de l'écran, sur téléphone.
export default function DocumentsWindow({ label = "Documents", children }: { label?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-secondary btn-small ml-auto shrink-0" onClick={() => setOpen(true)}>
        {label}
      </button>
      <EditDialog open={open} title={label} size="sm" onClose={() => setOpen(false)}>
        {children}
      </EditDialog>
    </>
  );
}
