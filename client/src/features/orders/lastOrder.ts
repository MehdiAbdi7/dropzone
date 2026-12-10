"use client";

import { useMemo, useSyncExternalStore } from "react";

// La dernière commande passée depuis ce navigateur (10/12, comme sur Niwa) : le client sans compte la retrouve par une
// icône dans la barre du haut. Le téléphone est gardé avec le numéro, le suivi demande les deux.
const KEY = "dz-last-order";
// Au-delà, la commande est livrée depuis longtemps : le raccourci ne sert plus, et le téléphone n'a pas à rester.
const TTL_MS = 30 * 24 * 60 * 60 * 1000;

type LastOrder = { reference: string; phone: string; savedAt: number };

// Ce texte vient du navigateur : sa forme est vérifiée avant usage.
export function parseLastOrder(raw: string | null, now = Date.now()): LastOrder | null {
  try {
    const kept = JSON.parse(raw ?? "") as Partial<LastOrder> | null;
    if (typeof kept?.reference !== "string" || typeof kept.phone !== "string" || typeof kept.savedAt !== "number") return null;
    return now - kept.savedAt > TTL_MS ? null : (kept as LastOrder);
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();

// « storage » prévient les autres onglets ; `listeners` celui qui vient de commander.
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveLastOrder(reference: string, phone: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ reference, phone, savedAt: Date.now() }));
  } catch {
    // Stockage refusé : pas de raccourci, la page de confirmation donne le numéro.
  }
  listeners.forEach((listener) => listener());
}

export function useLastOrder(): LastOrder | null {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return useMemo(() => parseLastOrder(raw), [raw]);
}
