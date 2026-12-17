"use client";

import { useMemo, useSyncExternalStore } from "react";
import { type Budget, makeBudget } from "./budget";

// Le budget suit le client d'une page à l'autre, le temps de l'onglet (sessionStorage) : le mettre dans chaque lien
// l'aurait perdu à la première redirection. Sur le serveur et au premier rendu, pas de budget.
const KEY = "dz-budget";
const listeners = new Set<() => void>();
// La copie en mémoire sert aussi quand le navigateur refuse sessionStorage (navigation privée).
let memory: string | null = null;

function read(): string | null {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

export function setBudget(budget: Budget | null) {
  memory = budget ? `${budget.min ?? ""}-${budget.max ?? ""}` : null;
  try {
    if (memory) window.sessionStorage.setItem(KEY, memory);
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // La copie en mémoire suffit.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useBudget(): Budget | null {
  const stored = useSyncExternalStore(subscribe, read, () => null);
  return useMemo(() => {
    const [min, max] = (stored ?? "-").split("-");
    return makeBudget(min, max);
  }, [stored]);
}
