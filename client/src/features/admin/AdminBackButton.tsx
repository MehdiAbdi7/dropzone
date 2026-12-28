"use client";

import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { useAdminRole } from "./AdminRoleContext";
import { backTarget } from "./backButtonRules";
import { useBackStep } from "./BackStepContext";

// Le bouton retour de la barre du haut (30/11) : il remonte d'une étape dans la page affichée (02/12, voir
// backButtonRules). Toujours à sa place (28/12, demande de Mehdi), grisé quand il n'y a pas d'étape avant.
export default function AdminBackButton() {
  const router = useRouter();
  const target = backTarget(usePathname(), useBackStep(), useAdminRole());

  return (
    <button
      type="button"
      className="admin-back btn btn-primary btn-small btn-pill shrink-0"
      disabled={!target}
      onClick={() => (typeof target === "string" ? router.push(target) : target?.())}
      aria-label="Retour"
    >
      <ArrowLeftIcon size={22} />
      {/* Téléphone : la flèche seule (il faut laisser la place au logo et aux boutons de droite) ; le mot dès 640 px. */}
      <span className="hidden sm:inline">Retour</span>
    </button>
  );
}
