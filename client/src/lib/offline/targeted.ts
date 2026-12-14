// « Chercher les nouveautés » ciblé (15/12), partie sans navigateur : quelles pages gardées n'ont sûrement pas changé.
// Seules quatre grandes familles (des centaines de pages) peuvent être sautées ; tout le reste est toujours redemandé, et
// au moindre doute (adresse inconnue, pas de réponse du serveur) la page est redemandée.
// Ce fichier n'importe rien : le test du serveur (nouveautes.test.ts) le vérifie sur les vraies pages.

export type CatalogChanges = {
  products: number[];
  categories: string[];
  series: string[];
  seriesIds: number[];
  queries: string[];
};

export function parseChanges(value: unknown): CatalogChanges | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const lists = ["products", "categories", "series", "seriesIds", "queries"].every((name) => Array.isArray(record[name]));
  return lists ? (record as unknown as CatalogChanges) : null;
}

export function isUntouched(url: string, changes: CatalogChanges): boolean {
  const [path, query] = url.split("?");
  const product = /^\/admin\/products\/(\d+)$/.exec(path);
  if (product) return !changes.products.includes(Number(product[1]));
  const catalogSeries = /^\/admin\/catalog\/series\/(\d+)$/.exec(path);
  if (catalogSeries) return !changes.seriesIds.includes(Number(catalogSeries[1]));
  const poster = /^\/series\/([^/]+\/[^/]+\/[^/]+)$/.exec(path);
  if (poster) return !changes.series.includes(poster[1]);
  if (path !== "/admin/variants") return false;
  const params = new URLSearchParams(query);
  const category = params.get("category");
  if (!category) return false;
  if (!changes.categories.includes(category)) return true;
  const q = params.get("q");
  return q !== null && !changes.queries.includes(q);
}
