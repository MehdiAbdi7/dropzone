import { catalogKey, createGeneration, isVariantsKey, searchKept, variantQuery } from "./catalogKeys";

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
  if (!("caches" in window)) return null;
  const cache = await caches.open(CATALOG_CACHE);
  const exact = await cache.match(REQUEST(key));
  if (exact) return exact.json();
  if (!isVariantsKey(key)) return null;
  const entries: { key: string; body: { data: never[]; meta: { total: number } } }[] = [];
  for (const request of await cache.keys()) {
    const stored = request.url.replace("https://catalogue.local", "");
    if (isVariantsKey(stored)) entries.push({ key: stored, body: await (await cache.match(request))!.json() });
  }
  return entries.length > 0 ? searchKept(entries, variantQuery(key)) : null;
}

// ---- La préparation à l'avance ----------------------------------------------------------------------------------------

const WARM_EVERY_MS = 6 * 60 * 60 * 1000;
const WARMED_AT = "dropzone-catalog-warmed-at";
let warming = false;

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

// Fait la même tournée que le vendeur au sélecteur : catégories, séries, affiches, appareils de chaque modèle. Toutes les
// 6 heures au plus, en ligne seulement, sans bloquer l'écran (3 lectures à la fois). Rien ne se perd si le réseau tombe en
// route : ce qui est déjà gardé reste, et la tournée reprend au prochain passage.
export async function warmCatalog(): Promise<void> {
  if (warming || !("caches" in window) || !navigator.onLine) return;
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const last = Number(localStorage.getItem(WARMED_AT) ?? 0);
  if (Date.now() - last < WARM_EVERY_MS) return;
  warming = true;
  // La génération au départ : si le catalogue est oublié en route (déconnexion, autre compte), la tournée s'arrête.
  const seen = generation.now();
  const fetchKept = <Body>(url: string) => fetchOne<Body>(url, seen);
  try {
    type Model = { name: string; onSale: boolean };
    const categories = (await fetchKept<{ data: { slug: string; productCount: number }[] }>("/categories")).data;
    await fetchKept("/colors");
    const jobs: (() => Promise<unknown>)[] = [];
    for (const category of categories.filter((one) => one.productCount > 0)) {
      // Les 200 premiers appareils de la catégorie : de quoi chercher au clavier sans réseau, même dans un modèle que la
      // tournée des séries ci-dessous n'aurait pas atteint.
      await fetchKept(`/admin/variants?${new URLSearchParams({ category: category.slug, limit: "200" })}`);
      const groups = (await fetchKept<{ data: { brand: { slug: string }; series: { slug: string }[] }[] }>(`/series?category=${encodeURIComponent(category.slug)}`)).data;
      for (const group of groups) {
        for (const series of group.series) {
          jobs.push(async () => {
            const poster = (await fetchKept<{ data: { models: Model[] } }>(`/series/${category.slug}/${group.brand.slug}/${series.slug}`)).data;
            for (const model of poster.models.filter((one) => one.onSale)) {
              const query = new URLSearchParams({ category: category.slug, limit: "200", q: model.name });
              await fetchKept(`/admin/variants?${query}`);
            }
          });
        }
      }
    }
    // Trois files en parallèle, chacune prend la tâche suivante quand elle a fini.
    let next = 0;
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        while (next < jobs.length) await jobs[next++]();
      }),
    );
    if (generation.same(seen)) localStorage.setItem(WARMED_AT, String(Date.now()));
  } catch (error) {
    console.error("[hors ligne] catalogue non préparé :", error);
  } finally {
    warming = false;
  }
}

// Oublie le catalogue gardé (déconnexion, autre compte) et la date de la dernière préparation.
export async function forgetCatalog(): Promise<void> {
  generation.bump();
  localStorage.removeItem(WARMED_AT);
  if ("caches" in window) await caches.delete(CATALOG_CACHE);
}
