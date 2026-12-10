import type { PosterModel, SeriesSummary } from "@/types/api";
import { DELIVERY_PATHS, PART_PATHS, catalogKey, createGeneration, isVariantsKey, searchKept, searchRepairs, variantQuery } from "./catalogKeys";
import { viewWithPending } from "./overlay";
import { ORDER_LISTS } from "./overlayOrders";
import { knownItems } from "./pending";
import { PHOTO_CACHE, keepPhoto } from "./photos";
import { hasStorage, listOps } from "./queue";

// Le catalogue gardé sur le téléphone pour vendre sans réseau (09/12). Chaque lecture du sélecteur de produits réussie est
// gardée dans le « Cache Storage » du navigateur (sans service worker : la page l'écrit et le relit elle-même), et
// `warmCatalog` parcourt à l'avance, en ligne, tout ce que le sélecteur peut demander. Hors ligne, `readKept` rend la dernière
// réponse vue. Le cache contient les prix : il est vidé à la déconnexion et au changement de compte (serviceWorker.ts).
export const CATALOG_CACHE = "dropzone-catalog-v1";
const REQUEST = (key: string) => new Request(`https://catalogue.local${key}`);

const generation = createGeneration();
export const catalogGeneration = generation.now;

// `seen` : la génération au moment où la lecture a été lancée. Si le catalogue a été oublié depuis, on n'écrit rien.
export async function keepRead(key: string, body: unknown, seen: number = generation.now()): Promise<void> {
  if (!("caches" in window) || !generation.same(seen)) return;
  const cache = await caches.open(CATALOG_CACHE);
  if (!generation.same(seen)) return;
  await cache.put(REQUEST(key), new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } }));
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
  if (!isVariantsKey(key)) return null;
  const entries = await keptSearches();
  return entries.length > 0 ? searchKept(entries, variantQuery(key)) : null;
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

const WARM_EVERY_MS = 2 * 60 * 60 * 1000;
const WARMED_AT = "dropzone-catalog-warmed-at";
let warming = false;

// L'avancement de la préparation, lisible par le menu du back-office (useSyncExternalStore) : le vendeur voit si le catalogue
// est prêt pour une coupure. « partial » : la tournée est finie mais des lectures ont échoué, la suivante les reprendra.
export type WarmState = { status: "idle" | "running" | "done" | "partial"; done: number; total: number; failed: number };
export const WARM_IDLE: WarmState = { status: "idle", done: 0, total: 0, failed: 0 };
let state: WarmState = WARM_IDLE;
const listeners = new Set<() => void>();
const setState = (next: WarmState) => {
  state = next;
  listeners.forEach((listener) => listener());
};
export const subscribeWarm = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const warmState = () => state;
// L'heure de la dernière préparation complète (0 : jamais).
export const warmedAt = () => Number(localStorage.getItem(WARMED_AT) ?? 0);

async function fetchOne<Body>(url: string, seen: number): Promise<Body> {
  const response = await fetch(`/api${url}`, { credentials: "include" });
  if (response.status === 401) await forgetCatalog();
  if (!response.ok) throw new Error(`${url} : ${response.status}`);
  // Le catalogue a été oublié pendant la tournée (déconnexion, autre compte) : on arrête, rien n'est écrit.
  if (!generation.same(seen)) throw new Error("catalogue oublié pendant la préparation");
  const body = (await response.json()) as Body;
  const key = catalogKey(url);
  if (key) await keepRead(key, body, seen);
  return body;
}

// Fait la même tournée que le vendeur au sélecteur : catégories, séries, affiches, appareils de chaque modèle, et les photos
// qui manquent : séries, modèles et coloris en stock. Toutes les
// 2 heures au plus (sauf `force`, le bouton du menu), en ligne seulement, sans bloquer l'écran (3 lectures à la fois).
// Une lecture qui échoue n'arrête pas la tournée : elle est comptée, le reste est gardé, et la tournée suivante reprend.
export async function warmCatalog(force = false): Promise<void> {
  if (warming || !("caches" in window) || !navigator.onLine) return;
  if (!force && (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  if (!force && Date.now() - warmedAt() < WARM_EVERY_MS) return;
  warming = true;
  // La génération au départ : si le catalogue est oublié en route (déconnexion, autre compte), la tournée s'arrête.
  const seen = generation.now();
  const fetchKept = <Body>(url: string) => fetchOne<Body>(url, seen);
  let failed = 0;
  setState({ status: "running", done: 0, total: 0, failed: 0 });
  try {
    // Demande au navigateur de ne pas effacer le catalogue et les photos quand la place manque. Un refus ne change rien d'autre.
    navigator.storage?.persist?.().catch(() => false);
    const photos = await caches.open(PHOTO_CACHE);
    // Une photo manquée ne compte pas dans `failed` : sinon une seule photo cassée empêcherait le catalogue d'être « prêt ».
    // La tournée suivante la redemande.
    const keep = async (url: string | null) => {
      if (!url) return;
      await keepPhoto(photos, url, () => generation.same(seen)).catch((error) => console.warn("[hors ligne] photo non gardée :", error));
    };
    // Les appareils d'une recherche, avec la photo de chacun : c'est celle de SA couleur (le serveur la choisit).
    const fetchVariants = async (query: Record<string, string>) => {
      const found = await fetchKept<{ data: { image: string | null }[] }>(`/admin/variants?${new URLSearchParams(query)}`);
      for (const hit of found.data) await keep(hit.image);
    };
    const categories = (await fetchKept<{ data: { slug: string; kind: string; productCount: number }[] }>("/categories")).data;
    await fetchKept("/colors");
    // Les pièces d'abord : trois lectures courtes, et le technicien doit pouvoir répondre au client sans réseau.
    for (const path of PART_PATHS) await fetchKept(path).catch(() => failed++);
    const jobs: (() => Promise<unknown>)[] = [];
    for (const category of categories.filter((one) => one.productCount > 0)) {
      // Les 200 premiers appareils de la catégorie : de quoi chercher au clavier sans réseau, même dans un modèle que la
      // tournée des séries ci-dessous n'aurait pas atteint.
      await fetchVariants({ category: category.slug, limit: "200" }).catch(() => failed++);
      // Les accessoires se choisissent par type (Coques, Chargeurs…) : les types, puis les produits de chacun.
      if (category.kind === "accessory") {
        const { data } = await fetchKept<{ data: { types: { slug: string }[] } }>(`/accessories/${category.slug}`);
        for (const type of data.types) {
          jobs.push(() => fetchVariants({ category: category.slug, type: type.slug, limit: "200" }));
        }
      }
      const groups = (await fetchKept<{ data: { brand: { slug: string }; series: SeriesSummary[] }[] }>(`/series?category=${encodeURIComponent(category.slug)}`)).data;
      for (const group of groups) {
        for (const series of group.series) {
          jobs.push(async () => {
            await keep(series.coverUrl ?? series.fallback.image);
            const poster = (await fetchKept<{ data: { models: PosterModel[] } }>(`/series/${category.slug}/${group.brand.slug}/${series.slug}`)).data;
            for (const model of poster.models) await keep(model.image);
            // Tous les modèles de la série, en vente ou non : chaque écran du sélecteur a ainsi sa réponse gardée.
            for (const model of poster.models) {
              await fetchVariants({ category: category.slug, limit: "200", q: model.name });
            }
          });
        }
      }
    }
    setState({ status: "running", done: 0, total: jobs.length, failed });
    // Trois files en parallèle, chacune prend la tâche suivante quand elle a fini.
    let next = 0;
    let done = 0;
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        while (next < jobs.length && generation.same(seen)) {
          try {
            await jobs[next++]();
          } catch (error) {
            failed++;
            console.error("[hors ligne] lecture du catalogue manquée :", error);
          }
          setState({ status: "running", done: ++done, total: jobs.length, failed });
        }
      }),
    );
    if (!generation.same(seen)) return setState(WARM_IDLE);
    if (failed === 0) localStorage.setItem(WARMED_AT, String(Date.now()));
    setState({ status: failed === 0 ? "done" : "partial", done: jobs.length, total: jobs.length, failed });
  } catch (error) {
    console.error("[hors ligne] catalogue non préparé :", error);
    setState({ status: "partial", done: state.done, total: state.total, failed: failed + 1 });
  } finally {
    warming = false;
  }
}

// Garde les réparations en cours : les deux onglets, les compteurs et chaque fiche. Appelé à chaque ouverture du
// back-office en ligne et après un envoi (les fiches bougent bien plus vite que le catalogue). Un rôle sans les
// réparations, ou une coupure en route : on garde ce qu'on a.
export async function keepRepairs(): Promise<void> {
  if (!("caches" in window) || !navigator.onLine) return;
  const seen = generation.now();
  try {
    await fetchOne("/admin/repairs/counts", seen);
    for (const stage of ["new", "ongoing"]) {
      const { data } = await fetchOne<{ data: { id: number }[] }>(`/admin/repairs?stage=${stage}`, seen);
      for (const repair of data) await fetchOne(`/admin/repairs/${repair.id}`, seen);
    }
  } catch (error) {
    console.warn("[hors ligne] réparations non gardées :", error);
  }
}

// Garde les commandes à traiter, les ventes récentes et la caisse du jour, au même moment que les réparations. Chaque
// lecture est tentée seule : un rôle n'a pas droit à tout.
export async function keepOrders(): Promise<void> {
  if (!("caches" in window) || !navigator.onLine) return;
  const seen = generation.now();
  const keep = <Body>(url: string) => fetchOne<Body>(url, seen).catch((error) => (console.warn("[hors ligne] non gardé :", error), null));
  await Promise.all(["/admin/cash/today", "/admin/invoice-settings", ...DELIVERY_PATHS].map(keep));
  const open = new Set<number>();
  for (const url of ORDER_LISTS) {
    const list = await keep<{ data: { id: number; status: string }[] }>(url);
    // Les fiches : seulement des commandes qui peuvent encore avancer.
    for (const order of list?.data ?? []) {
      if (["pending", "confirmed", "shipped", "delivered", "reserved"].includes(order.status)) open.add(order.id);
    }
  }
  for (const id of open) await keep(`/admin/orders/${id}`);
}

// Oublie le catalogue et les photos gardés (déconnexion, autre compte) et la date de la dernière préparation.
export async function forgetCatalog(): Promise<void> {
  generation.bump();
  localStorage.removeItem(WARMED_AT);
  setState(WARM_IDLE);
  if ("caches" in window) await Promise.all([caches.delete(CATALOG_CACHE), caches.delete(PHOTO_CACHE)]);
}
