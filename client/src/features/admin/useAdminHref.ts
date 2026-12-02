"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { parseAdminPages, readAdminRaw, subscribeAdminMemory } from "./adminMemory";

// Où mène le lien d'une section du back-office : la dernière page vue de cette section (adminMemory.ts), sauf si c'est la
// section déjà affichée (on repart alors de sa première page, c'est le moyen de « recommencer »). Le serveur et le premier
// affichage donnent la première page : `getServerSnapshot` renvoie null, sans erreur d'hydratation.
export function useAdminHref(activeKey: string | undefined): (section: { key: string; href: string }) => string {
  const raw = useSyncExternalStore(subscribeAdminMemory, readAdminRaw, () => null);
  const pages = useMemo(() => parseAdminPages(raw), [raw]);
  return useCallback(
    (section) => (section.key === activeKey ? section.href : (pages[section.key] ?? section.href)),
    [pages, activeKey],
  );
}
