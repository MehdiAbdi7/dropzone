// Le service worker du back-office (09/12) : il permet d'ouvrir et de parcourir les écrans de vente sans réseau.
// Il ne garde que deux choses, toutes en lecture :
//  - les fichiers du site (/_next/static/…, qui ne changent jamais pour une même adresse) ;
//  - les écrans où l'on enregistre une vente (vente, échange, réparations) : la dernière version vue, utilisée seulement si
//    le réseau échoue. Ni factures, ni fiches de commande, ni caisse : elles montrent des données de clients.
// Le catalogue (appareils, prix) n'est PAS ici : la page le garde elle-même (lib/offline/catalog.ts) et l'oublie à la
// déconnexion. Tout le reste (écritures, caisse, commandes, boutique) passe sans intermédiaire. Les ventes faites sans réseau
// ne passent pas par ici non plus (lib/offline). Le cache est vidé à la déconnexion, au changement de compte et dès que le
// serveur répond 401 (session expirée).
const CACHE = "dropzone-admin-v2";
const SCREENS = ["/admin/vente", "/admin/echange", "/admin/reparations"];

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

// Un écran est gardé sous son chemin seul, en deux versions : la page entière (ouverture ou rechargement) et les données
// que Next demande quand on change d'écran (en-tête RSC). Ce changement d'écran porte une adresse qui varie à chaque fois
// (?_rsc=…) : sans cette clé fixe, rien ne serait jamais retrouvé.
const screenKey = (request, url) => new Request(`${url.origin}${url.pathname}?__${request.headers.get("RSC") ? "rsc" : "html"}`);

// Le réseau d'abord ; s'il échoue, la dernière version gardée.
async function networkFirst(request, key) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.status === 401) await caches.delete(CACHE);
    else if (response.ok) cache.put(key, response.clone());
    return response;
  } catch (error) {
    const kept = await cache.match(key, { ignoreVary: true });
    if (kept) return kept;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
  } else if (SCREENS.includes(url.pathname)) {
    event.respondWith(networkFirst(request, screenKey(request, url)));
  }
});
