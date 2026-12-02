"use client";

import { useSyncExternalStore } from "react";
import { BOUTIQUE_HOME, readBoutiqueHref, subscribeBoutiqueMemory } from "./shopMemory";

// L'adresse du lien « Boutique ». Le serveur et le premier affichage du navigateur donnent /boutique (le serveur ne connaît
// pas la mémoire de l'onglet) ; `useSyncExternalStore` met ensuite l'adresse mémorisée sans erreur d'hydratation.
export function useBoutiqueHref(): string {
  return useSyncExternalStore(subscribeBoutiqueMemory, readBoutiqueHref, () => BOUTIQUE_HOME);
}
