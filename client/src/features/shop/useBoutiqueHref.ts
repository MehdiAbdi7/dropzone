"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { BOUTIQUE_HOME, boutiqueLinkHref, readBoutiqueHref, subscribeBoutiqueMemory } from "./shopMemory";

// L'adresse du lien « Boutique ». Le serveur et le premier affichage du navigateur donnent /boutique (le serveur ne connaît
// pas la mémoire de l'onglet) ; `useSyncExternalStore` met ensuite l'adresse mémorisée sans erreur d'hydratation.
export function useBoutiqueHref(): string {
  const pathname = usePathname();
  const remembered = useSyncExternalStore(subscribeBoutiqueMemory, readBoutiqueHref, () => BOUTIQUE_HOME);
  return boutiqueLinkHref(pathname, remembered);
}
