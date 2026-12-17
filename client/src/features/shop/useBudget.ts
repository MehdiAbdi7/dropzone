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

function parse(stored: string | null): Budget | null {
  const [min, max] = (stored ?? "-").split("-");
  return makeBudget(min, max);
}

export const storedBudget = () => parse(read());

// Le client a-t-il déjà réglé (ou retiré) un budget dans cet onglet ?
export const budgetChosen = () => read() !== null;

export function setBudget(budget: Budget | null) {
  // Retiré s'écrit aussi (« - ») : une vieille adresse avec un budget ne le ramène pas.
  memory = `${budget?.min ?? ""}-${budget?.max ?? ""}`;
  try {
    window.sessionStorage.setItem(KEY, memory);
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
  return useMemo(() => parse(stored), [stored]);
}
