import { addDays, algiersDate } from "@/lib/algiersTime";
import type { Role } from "@/types/api";
import { REPAIR_READS, drain, followUps, orderReads } from "./download";
import { catalogKey, createGeneration, isVariantsKey, searchKept, searchRepairs, variantQuery } from "./catalogKeys";
import { LOCAL_SEARCH, searchHistory, searchLocally } from "./localSearch";
import { askIfChanged } from "./conditional";
import { viewWithPending } from "./overlay";
import { forgetParts } from "./versions";
import { knownItems } from "./pending";
import { PHOTO_CACHE } from "./photos";
import { hasStorage, listOps } from "./queue";

// Le catalogue gardé sur le téléphone pour vendre sans réseau (09/12). Chaque lecture du sélecteur de produits réussie est
// gardée dans le « Cache Storage » du navigateur (sans service worker : la page l'écrit et le relit elle-même), et
// `keepAll` parcourt à la demande, en ligne, tout ce que les écrans peuvent demander. Hors ligne, `readKept` rend la dernière
// réponse vue. Le cache contient les prix : il est vidé à la déconnexion et au changement de compte (serviceWorker.ts).
export const CATALOG_CACHE = "dropzone-catalog-v1";
const REQUEST = (key: string) => new Request(`https://catalogue.local${key}`);

const generation = createGeneration();
export const catalogGeneration = generation.now;

// `seen` : la génération au moment où la lecture a été lancée. Si le catalogue a été oublié depuis, on n'écrit rien.
export async function keepRead(key: string, body: unknown, seen: number = generation.now(), version?: string | null): Promise<void> {
  if (!("caches" in window) || !generation.same(seen)) return;
  const cache = await caches.open(CATALOG_CACHE);
  if (!generation.same(seen)) return;
  await cache.put(REQUEST(key), new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json", ...(version ? { ETag: version } : {}) } }));
}

// La dernière réponse vue pour cette clé. Une recherche d'appareils jamais faite est refaite sur ce qui a été gardé.
export async function readKept(key: string): Promise<unknown | null> {
  const ops = hasStorage() ? await listOps().catch(() => []) : [];
  // Les noms et prix ne servent qu'à ce qui a été saisi hors ligne : inutile de les lire quand rien n'attend.
  const known = ops.length > 0 ? knownItems((await keptSearches()).map((entry) => entry.body)) : undefined;
  return viewWithPending(key, ops, readCached, known);
}

async function readCached(key: string): Promise<unknown | null> {
  if (!("caches" in window)) return null;
  const cache = await caches.open(CATALOG_CACHE);
  const exact = await cache.match(REQUEST(key));
  if (exact) return exact.json();
  const [path, query] = key.split("?");
  const params = new URLSearchParams(query);
  if (path === "/admin/repairs" && params.get("q")) {
    const stage = await cache.match(REQUEST(`/admin/repairs?stage=${params.get("stage")}`));
    return stage ? searchRepairs(await stage.json(), params.get("q")!) : null;
  }
  if (path === "/admin/history" && params.get("q")) {
    const q = params.get("q")!;
    params.delete("q");
    const period = await cache.match(REQUEST(`${path}?${params}`));
    return period ? { data: searchHistory((await period.json()).data, q) } : null;
  }
  if (LOCAL_SEARCH[path]) {
    const rows = await keptRows(cache, LOCAL_SEARCH[path]);
    return rows ? searchLocally(key, rows) : null;
  }
  if (!isVariantsKey(key)) return null;
  const entries = await keptSearches();
  return entries.length > 0 ? searchKept(entries, variantQuery(key)) : null;
}

// Toutes les lignes d'une liste gardée page par page, ou null si une page manque (rien de partiel à l'écran).
async function keptRows(cache: Cache, first: string): Promise<unknown[] | null> {
  const rows: unknown[] = [];
  for (let page = 1, pages = 1; page <= pages; page++) {
    const kept = await cache.match(REQUEST(first.replace("page=1", `page=${page}`)));
    if (!kept) return null;
    const body = (await kept.json()) as { data: unknown[]; pagination: { pages: number } };
    rows.push(...body.data);
    pages = body.pagination.pages;
  }
  return rows;
}

// Toutes les recherches d'appareils gardées : pour chercher hors ligne, et pour nommer les articles d'une vente en attente.
export async function keptSearches(): Promise<{ key: string; body: { data: never[]; meta: { total: number } } }[]> {
  if (!("caches" in window)) return [];
  const cache = await caches.open(CATALOG_CACHE);
  const entries = [];
  for (const request of await cache.keys()) {
    const key = request.url.replace("https://catalogue.local", "");
    if (isVariantsKey(key)) entries.push({ key, body: await (await cache.match(request))!.json() });
  }
  return entries;
}

// ---- La préparation à l'avance ----------------------------------------------------------------------------------------

// « Cette adresse n'a sûrement pas changé » : la copie gardée suffit.
export type Skip = (url: string) => boolean | Promise<boolean>;

// Lit une adresse de l'API et la garde pour le hors ligne. Lève une erreur si la lecture échoue. Une réponse déjà gardée et
// inchangée sur le serveur n'est pas retéléchargée (conditional.ts). Rend aussi son poids, et si elle a apporté du nouveau.
async function fetchOne(url: string, seen: number, skip?: Skip): Promise<{ body: unknown; bytes: number; fresh: boolean }> {
  const key = catalogKey(url);
  const kept = key ? await (await caches.open(CATALOG_CACHE)).match(REQUEST(key)) : undefined;
  const before = kept ? await kept.clone().text() : null;
  // Une page que le serveur sait inchangée n'est même pas redemandée (targeted.ts). Jamais gardée : elle l'est.
  if (before !== null && (await skip?.(url))) return { body: JSON.parse(before), bytes: before.length, fresh: false };
  const { response, unchanged } = await askIfChanged(`/api${url}`, kept);
  if (response.status === 401) await forgetCatalog();
  if (!unchanged && !response.ok) throw new Error(`${url} : ${response.status}`);
  // Le catalogue a été oublié pendant la tournée (déconnexion, autre compte) : on arrête, rien n'est écrit.
  if (!generation.same(seen)) throw new Error("catalogue oublié pendant la préparation");
  const body = (await response.json()) as unknown;
  const text = JSON.stringify(body);
  if (key && !unchanged) await keepRead(key, body, seen, response.headers.get("ETag"));
  return { body, bytes: text.length, fresh: text !== before };
}

// La page gardée est-elle encore, mot pour mot, celle du serveur ? Au moindre doute, non.
export async function isStillSame(url: string): Promise<boolean> {
  const kept = await (await caches.open(CATALOG_CACHE)).match(REQUEST(catalogKey(url)!));
  return askIfChanged(`/api${url}`, kept).then(
    ({ unchanged }) => unchanged,
    () => false,
  );
}

// Six lectures à la fois (30/12 ; trois avant) : mesuré sur le site en ligne, presque deux fois plus vite. Au-delà, rien de plus.
const PARALLEL = 6;
export type Progress = { done: number; total: number; bytes: number; fresh: number; failed: number };

// Lit et garde ces adresses et tout ce qu'elles font découvrir (download.ts). Une lecture qui échoue n'arrête pas les autres :
// elle est comptée. S'arrête si le catalogue est oublié en route (déconnexion, autre compte).
export async function keepAll(first: string[], role: Role, onProgress?: (progress: Progress) => void, skip?: Skip): Promise<Progress> {
  const progress = { done: 0, total: 0, bytes: 0, fresh: 0, failed: 0 };
  if (!("caches" in window) || !navigator.onLine) return { ...progress, failed: 1 };
  const seen = generation.now();
  // Les ventes d'aujourd'hui et des deux jours d'avant s'ouvriront sans réseau.
  const since = addDays(algiersDate(new Date()), -2);
  const reads = new Set(first);
  await drain(reads, PARALLEL, async (url) => {
    if (!generation.same(seen)) return;
    try {
      const { body, bytes, fresh } = await fetchOne(url, seen, skip);
      progress.bytes += bytes;
      if (fresh) progress.fresh += bytes;
      for (const read of followUps(url, body, since, role)) reads.add(read);
    } catch (error) {
      progress.failed++;
      console.warn("[hors ligne] non gardé :", error);
    }
    progress.done++;
    progress.total = reads.size;
    onProgress?.({ ...progress });
  });
  return progress;
}

// Gardées à chaque ouverture du back-office en ligne et après un envoi : elles bougent bien plus vite que le catalogue.
export const keepRepairs = (role: Role) => keepAll(REPAIR_READS, role);
export const keepOrders = (role: Role) => keepAll(orderReads(role), role);

// Les photos que montrent les pages gardées.
export async function keptPhotoUrls(): Promise<Set<string>> {
  const cache = await caches.open(CATALOG_CACHE);
  const found = new Set<string>();
  for (const request of await cache.keys()) {
    const text = await (await cache.match(request))?.text();
    for (const [url] of text?.matchAll(/https:\/\/res\.cloudinary\.com\/[^"\\]+?\/image\/upload\/[^"\\]+/g) ?? []) found.add(url);
  }
  return found;
}

// Oublie le catalogue et les photos gardés (déconnexion, autre compte) et ce qui était noté comme téléchargé.
export async function forgetCatalog(): Promise<void> {
  generation.bump();
  forgetParts();
  if ("caches" in window) await Promise.all([caches.delete(CATALOG_CACHE), caches.delete(PHOTO_CACHE)]);
}
