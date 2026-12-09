// Le service worker du back-office (09/12) : il permet d'ouvrir l'écran de vente et de chercher un appareil sans réseau.
// Il ne garde que trois choses, toutes en lecture :
//  - les fichiers du site (/_next/static/…, qui ne changent jamais pour une même adresse) ;
//  - les pages du back-office (/admin/…) : la dernière version vue, utilisée seulement si le réseau échoue ;
//  - la lecture du catalogue (appareils, catégories) : idem, la dernière réponse vue.
// Tout le reste (écritures, caisse, commandes, boutique) passe sans intermédiaire. Les ventes faites sans réseau ne passent
// pas par ici : elles sont gardées par le site lui-même (lib/offline).
const CACHE = "dropzone-admin-v1";
// Ce que le sélecteur de produits lit : la recherche d'appareils du back-office et le parcours du catalogue.
const CATALOG = ["/api/admin/variants", "/api/categories", "/api/series", "/api/colors"];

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
    if (response.ok) cache.put(request, response.clone());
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
  } else if (url.pathname.startsWith("/admin")) {
    event.respondWith(networkFirst(request));
  } else if (CATALOG.some((path) => url.pathname.startsWith(path))) {
    event.respondWith(networkFirst(request));
  }
});
