"use client";

import { useMemo, useSyncExternalStore } from "react";
import { type Budget, makeBudget } from "./budget";

// Le budget se règle dans la Boutique, où il vit dans l'adresse (deviceSearch.ts). L'onglet en garde une copie pour les fiches : elles
// s'ouvrent sur un appareil que le client peut s'offrir. Sur le serveur et au premier rendu, pas de budget.
const KEY = "dz-budget";
// La copie en mémoire sert quand le navigateur refuse sessionStorage (navigation privée).
let memory = "-";

function read(): string {
  try {
    return window.sessionStorage.getItem(KEY) ?? memory;
  } catch {
    return memory;
  }
}

export function rememberBudget(budget: Budget | null) {
  memory = `${budget?.min ?? ""}-${budget?.max ?? ""}`;
  try {
    window.sessionStorage.setItem(KEY, memory);
  } catch {
    // La copie en mémoire suffit.
  }
}

// Il ne change jamais pendant qu'une fiche est ouverte : rien à surveiller.
const subscribe = () => () => {};

export function useBudget(): Budget | null {
  const stored = useSyncExternalStore(subscribe, read, () => "-");
  return useMemo(() => {
    const [min, max] = stored.split("-");
    return makeBudget(min, max);
  }, [stored]);
}
