"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useOnline } from "@/lib/useOnline";
import { canAccess, canEdit, editableOffline } from "./access";
import { useAdminRole } from "./AdminRoleContext";

// La consultation (04/12) : un seul endroit dit si la page affichée se modifie. Les pages cachent leurs boutons avec
// `CanEdit`. Ce n'est qu'un affichage : l'API refuse de toute façon l'écriture.
export function useCanEdit(): boolean {
  const role = useAdminRole();
  const path = usePathname();
  // Sans réseau, les pages hors du travail du magasin se consultent seulement (10/12).
  const online = useOnline();
  return canEdit(role, path) && (online || editableOffline(path));
}

export function CanEdit({ children }: { children: ReactNode }) {
  return useCanEdit() ? children : null;
}

export function ReadOnlyBanner() {
  const role = useAdminRole();
  const path = usePathname();
  const online = useOnline();
  // Rien non plus sur une page fermée : elle renvoie ailleurs.
  if (!canAccess(role, path)) return null;
  const offline = !online && !editableOffline(path);
  if (!offline && canEdit(role, path)) return null;
  return (
    <p role="note" className="mb-4 rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-sm font-semibold">
      {offline ? "Hors ligne : consultation seule. Les modifications de cette page demandent du réseau." : "Consultation seule : votre compte peut regarder cette page, pas la modifier."}
    </p>
  );
}

// Les grandes suppressions (commande, produit, marque, série, modèle, catégorie) : au Gérant seul (13/12).
export function OwnerOnly({ children }: { children: React.ReactNode }) {
  return useAdminRole() === "admin" ? <CanEdit>{children}</CanEdit> : null;
}
