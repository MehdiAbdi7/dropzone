"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { homeFor } from "./access";
import { useAdminRole } from "./AdminRoleContext";
import { backAction, showsBackButton } from "./backButtonRules";

// Le bouton retour de la barre du haut (30/11, demande de Mehdi), visible sur toutes les pages du back-office sauf la première
// du rôle. Il vit dans la barre du haut, qui est dans le `layout` : elle n'est PAS recréée quand on change de page, donc ce
// composant garde sa mémoire (`useRef`) d'une page à l'autre.
export default function AdminBackButton() {
  const router = useRouter();
  const pathname = usePathname();
  const role = useAdminRole();
  const home = homeFor(role);

  // Un `useRef` est une boîte qui survit aux rendus SANS en provoquer un nouveau quand on la change (contrairement à
  // useState). On y note la page où on était la dernière fois : si elle est différente de celle d'aujourd'hui, la personne
  // a navigué dans le back-office, et « page précédente » est une page du back-office. Le `useEffect` s'exécute APRÈS
  // chaque changement de `pathname` ; le clic (goBack) relit la boîte au moment où on appuie, pas besoin de re-rendre.
  const lastPath = useRef(pathname);
  const cameFromAdmin = useRef(false);
  useEffect(() => {
    if (lastPath.current !== pathname) {
      cameFromAdmin.current = true;
      lastPath.current = pathname;
    }
  }, [pathname]);

  if (!showsBackButton(pathname, home)) {
    return null;
  }

  function goBack() {
    if (backAction(cameFromAdmin.current) === "history") {
      router.back();
    } else {
      router.push(home);
    }
  }

  return (
    <button type="button" className="btn btn-primary btn-small btn-pill shrink-0" onClick={goBack} aria-label="Retour">
      <ArrowLeftIcon size={22} />
      {/* Téléphone : la flèche seule (il faut laisser la place au logo et aux boutons de droite) ; le mot dès 640 px. */}
      <span className="hidden sm:inline">Retour</span>
    </button>
  );
}
