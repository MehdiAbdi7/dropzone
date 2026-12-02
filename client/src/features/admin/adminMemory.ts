import { sectionFor } from "./navConfig";

// La mémoire du back-office (02/12, demande de Mehdi, comme celle de la boutique : features/shop/shopMemory.ts) : quand on
// passe d'une section à une autre (Commandes, Catalogue, Historique…) puis qu'on revient, on retrouve la dernière page de
// cette section avec ses choix (onglet, filtre, période : tout est dans l'adresse), au lieu de repartir de la première page.
//
// Une mémoire PAR SECTION, dans un seul objet en `sessionStorage` : elle dure tant que l'onglet reste ouvert. Cliquer sur la
// section déjà affichée repart de sa première page (AdminNav) : c'est le moyen de « recommencer » une section.
// Chaque lecture et chaque écriture est dans un try/catch : stockage bloqué, la navigation marche comme avant.

const STORAGE_KEY = "dz-admin-dernieres-pages";
// Prévient les composants de la même page : l'événement `storage` du navigateur ne part que vers les AUTRES onglets.
const CHANGE_EVENT = "dz-admin-memoire";

export type AdminPages = Record<string, string>;

// Ce qu'on lit dans le stockage n'est jamais confiance aveugle : une adresse du back-office, appartenant à la section
// demandée. Jamais « //autre-site », ni une page d'une autre section.
export function safeAdminHref(sectionKey: string, stored: unknown): string | null {
  if (typeof stored !== "string" || stored.startsWith("//") || !/^\/admin[^\s\\]*$/.test(stored)) {
    return null;
  }
  const path = stored.split(/[?#]/)[0] ?? "";
  return sectionFor(path)?.key === sectionKey ? stored : null;
}

// Le contenu brut du stockage → les pages valides par section. Un contenu abîmé donne une mémoire vide.
export function parseAdminPages(raw: string | null): AdminPages {
  if (!raw) {
    return {};
  }
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return {};
  }
  const pages: AdminPages = {};
  for (const [key, value] of Object.entries(data)) {
    const href = safeAdminHref(key, value);
    if (href) {
      pages[key] = href;
    }
  }
  return pages;
}

export function readAdminRaw(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

// Note la page affichée comme la dernière de sa section. Ne fait rien pour une page qui n'est dans aucune section.
export function rememberAdminPage(path: string, href: string) {
  const section = sectionFor(path);
  if (!section) {
    return;
  }
  try {
    const pages = parseAdminPages(window.sessionStorage.getItem(STORAGE_KEY));
    if (pages[section.key] === href) {
      return;
    }
    pages[section.key] = href;
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pages));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeAdminMemory(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
