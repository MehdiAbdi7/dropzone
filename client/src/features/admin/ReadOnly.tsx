"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { canAccess, canEdit } from "./access";
import { useAdminRole } from "./AdminRoleContext";

// La consultation (04/12) : un seul endroit dit si la page affichée se modifie. Les pages cachent leurs boutons avec
// `CanEdit`. Ce n'est qu'un affichage : l'API refuse de toute façon l'écriture.
export function useCanEdit(): boolean {
  return canEdit(useAdminRole(), usePathname());
}

export function CanEdit({ children }: { children: ReactNode }) {
  return useCanEdit() ? children : null;
}

export function ReadOnlyBanner() {
  const role = useAdminRole();
  const path = usePathname();
  // Rien non plus sur une page fermée : elle renvoie ailleurs.
  if (canEdit(role, path) || !canAccess(role, path)) return null;
  return (
    <p role="note" className="mb-4 rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-sm font-semibold">
      Consultation seule : votre compte peut regarder cette page, pas la modifier.
    </p>
  );
}
