"use client";

import { useCallback, useState, useSyncExternalStore, type SetStateAction } from "react";

// Un `useState` dont la valeur survit à la page (10/12, demande de Mehdi) : quitter la page, toucher à côté ou
// recharger ne fait plus perdre la saisie. Elle reste sur CE téléphone, jusqu'à la validation ou la déconnexion.
const PREFIX = "dz-draft:";
// JSON écrit NaN comme `null` : un prix vide reviendrait en `null`, et `null` vaut 0 dans un calcul.
const NAN = "__NaN__";

// Un prix d'achat venu du serveur (un nombre) n'est jamais écrit sur l'appareil ; un prix tapé (un texte) reste.
export const encodeDraft = (value: unknown): string =>
  JSON.stringify(value, (key, item) => {
    if (key === "purchasePrice" && typeof item === "number" && !Number.isNaN(item)) return undefined;
    return Number.isNaN(item) ? NAN : item;
  });

export function decodeDraft<T>(text: string | null): T | undefined {
  if (text === null) return undefined;
  try {
    return JSON.parse(text, (_key, item) => (item === NAN ? Number.NaN : item)) as T;
  } catch {
    return undefined;
  }
}

// La valeur lue une fois : useSyncExternalStore exige la même référence tant que rien n'a changé.
const values = new Map<string, unknown>();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function read<T>(key: string, initial: T): T {
  if (!values.has(key)) {
    let kept: T | undefined;
    try {
      kept = decodeDraft<T>(localStorage.getItem(PREFIX + key));
    } catch {
      // Stockage refusé (navigation privée) : la saisie vit le temps de la page.
    }
    values.set(key, kept ?? initial);
  }
  return values.get(key) as T;
}

function write(key: string, value: unknown) {
  values.set(key, value);
  try {
    localStorage.setItem(PREFIX + key, encodeDraft(value));
  } catch {
    // Même cas : on garde au moins la valeur en mémoire.
  }
  listeners.forEach((listener) => listener());
}

// Toutes les saisies gardées, à la déconnexion : elles portent des noms de clients.
export function clearDrafts() {
  values.clear();
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // Rien à effacer si le stockage est refusé.
  }
  listeners.forEach((listener) => listener());
}

// `initial` doit être une valeur stable (constante du module) : c'est elle que le serveur affiche.
export function useStoredState<T>(key: string, initial: T) {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, initial),
    () => initial,
  );
  const set = useCallback(
    (next: SetStateAction<T>) => {
      const current = read(key, initial);
      write(key, typeof next === "function" ? (next as (current: T) => T)(current) : next);
    },
    [key, initial],
  );
  return [value, set] as const;
}

// La saisie d'une création abandonnée volontairement, ou envoyée.
export function discardDraft(key: string) {
  values.delete(key);
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // Rien à effacer si le stockage est refusé.
  }
  listeners.forEach((listener) => listener());
}

// Le même formulaire sert à créer et à corriger : seule une création est gardée (`key` à null pour une correction, qui
// doit repartir de ce que l'API a, pas d'une vieille saisie).
export function useDraft<T>(key: string | null, initial: T) {
  const [first] = useState(initial);
  const local = useState(first);
  const stored = useStoredState(key ?? "-", first);
  return key === null ? local : stored;
}
