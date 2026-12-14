// « Chercher les nouveautés » sans tout revérifier (13/12). Le serveur donne, pour chaque zone de données, un numéro qui
// change à chaque écriture dans la base (GET /admin/offline/versions). Le téléphone garde les numéros de son dernier
// téléchargement COMPLET et ne refait que les zones dont le numéro a changé. Sans numéro gardé, ou si le serveur ne répond
// pas aux versions (ancienne version de l'API), tout est refait : le défaut est toujours le téléchargement complet.

export const AREAS = ["catalog", "orders", "repairs", "data"] as const;
export type Area = (typeof AREAS)[number];
// `changes` : ce qui a changé dans le catalogue depuis le numéro envoyé (targeted.ts). Jamais gardé sur le téléphone.
export type Versions = Record<Area, number> & { changes?: unknown };

export const VERSIONS_KEY = "dropzone-offline-versions";

// La zone d'une lecture des « autres écrans » (download.ts) : le catalogue et ses fiches, les pièces de l'atelier, ou le
// reste (tableau de bord, clients, dépenses, historique, réglages, comptes…).
export function areaOf(url: string): Area {
  const path = url.split("?")[0];
  if (/^\/admin\/(products|catalog|models)(\/|$)/.test(path) || ["/admin/brands", "/admin/accessory-makers", "/admin/choices", "/admin/gift-options"].includes(path)) return "catalog";
  if (/^\/admin\/parts?(\/|-|$)/.test(path)) return "repairs";
  return "data";
}

// Les zones à refaire : toutes sans numéros gardés ou sans réponse du serveur, sinon celles dont le numéro a bougé.
export function staleAreas(kept: Versions | null, fresh: Versions | null): Set<Area> {
  if (!kept || !fresh) return new Set(AREAS);
  return new Set(AREAS.filter((area) => kept[area] !== fresh[area]));
}

export function parseVersions(value: unknown): Versions | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  return AREAS.every((area) => Number.isInteger(record[area])) ? (record as Versions) : null;
}

export function keptVersions(): Versions | null {
  try {
    return parseVersions(JSON.parse(localStorage.getItem(VERSIONS_KEY) ?? "null"));
  } catch {
    return null;
  }
}

export const keepVersions = (versions: Versions) =>
  localStorage.setItem(VERSIONS_KEY, JSON.stringify(Object.fromEntries(AREAS.map((area) => [area, versions[area]]))));
export const forgetVersions = () => localStorage.removeItem(VERSIONS_KEY);

// Les numéros du serveur, ou null s'il ne répond pas : on retombe alors sur le téléchargement complet.
export async function readVersions(fetcher: typeof fetch = fetch, since?: number): Promise<Versions | null> {
  try {
    const response = await fetcher(`/api/admin/offline/versions${since ? `?since=${since}` : ""}`, { credentials: "include" });
    if (!response.ok) return null;
    return parseVersions(((await response.json()) as { data: unknown }).data);
  } catch {
    return null;
  }
}
