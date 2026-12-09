// Le service worker du back-office (09/12) : il permet d'ouvrir l'écran de vente et de chercher un appareil sans réseau.
// Il ne garde que trois choses, toutes en lecture :
//  - les fichiers du site (/_next/static/…, qui ne changent jamais pour une même adresse) ;
//  - les écrans où l'on enregistre une vente (vente, échange, réparations) : la dernière version vue, utilisée seulement si
//    le réseau échoue. Ni factures, ni fiches de commande, ni caisse : elles montrent des données de clients ;
//  - la lecture du catalogue (appareils, catégories) : idem, la dernière réponse vue.
// Tout le reste (écritures, caisse, commandes, boutique) passe sans intermédiaire. Le cache est vidé à la déconnexion, au
// changement de compte et dès que le serveur répond 401 (session expirée). Les ventes faites sans réseau ne passent
// pas par ici : elles sont gardées par le site lui-même (lib/offline).
const CACHE = "dropzone-admin-v1";
// Ce que le sélecteur de produits lit : la recherche d'appareils du back-office et le parcours du catalogue.
const CATALOG = ["/api/admin/variants", "/api/categories", "/api/series", "/api/colors"];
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

// Le réseau d'abord ; s'il échoue, la dernière réponse gardée.
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.status === 401) await caches.delete(CACHE);
    else if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const kept = await cache.match(request);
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
  } else if (SCREENS.some((path) => url.pathname === path)) {
    event.respondWith(networkFirst(request));
  } else if (CATALOG.some((path) => url.pathname.startsWith(path))) {
    event.respondWith(networkFirst(request));
  }
});
