// Le service worker du back-office (09/12) : il permet d'ouvrir et de parcourir les écrans de vente sans réseau.
// Il ne garde que ceci, en lecture :
//  - les fichiers du site (/_next/static/…, qui ne changent jamais pour une même adresse) ;
//  - les écrans où l'on enregistre une vente (vente, échange, réparations) et celui des livraisons : la dernière version vue, utilisée seulement si
//    le réseau échoue. Ni factures, ni fiches de commande, ni caisse : elles montrent des données de clients ;
//  - les images et polices publiques (logo, icônes) : la copie gardée, rafraîchie quand le réseau répond ;
//  - la page de secours /hors-ligne, pour tout autre écran du back-office qui ne s'ouvre pas sans réseau.
// À l'installation, les trois écrans et leurs fichiers sont gardés d'avance : un téléphone qui vient de s'installer peut déjà
// ouvrir la vente sans réseau, sans avoir eu à les visiter un par un.
// Le catalogue (appareils, prix) n'est PAS ici : la page le garde elle-même (lib/offline/catalog.ts) et l'oublie à la
// déconnexion. Tout le reste (écritures, caisse, commandes, boutique) passe sans intermédiaire. Les ventes faites sans réseau
// ne passent pas par ici non plus (lib/offline). Le cache est vidé à la déconnexion, au changement de compte et dès que le
// serveur répond 401 (session expirée). Le nom du cache est répété dans lib/offline/serviceWorker.ts.
const CACHE = "dropzone-admin-v5";
// Livraisons : pour revoir sans réseau les livraisons prises au téléphone et pas encore envoyées (la page elle-même ne
// contient aucune donnée de client, la liste du serveur n'est jamais gardée).
const SCREENS = ["/admin/vente", "/admin/echange", "/admin/reparations", "/admin/livraisons", "/admin/pieces"];
const OFFLINE_PAGE = "/hors-ligne";
// Les fichiers publics du site (logo, icônes, images, polices) : gardés pour que le back-office garde son visage sans réseau.
// Ils ne montrent aucune donnée de client. Pré-chargés : le logo de la barre du haut.
const PUBLIC_FILES = ["/logo-dropzone.svg", "/icons/icon-192.png"];
const isPublicFile = (url) => /\.(?:svg|png|jpe?g|webp|avif|ico|woff2?)$/i.test(url.pathname) || url.pathname.startsWith("/_next/image");

// Un écran est gardé sous son chemin seul, en deux versions : la page entière (ouverture ou rechargement) et les données
// que Next demande quand on change d'écran (en-tête RSC). Ce changement d'écran porte une adresse qui varie à chaque fois
// (?_rsc=…) : sans cette clé fixe, rien ne serait jamais retrouvé.
const keyFor = (origin, pathname, rsc) => new Request(`${origin}${pathname}?__${rsc ? "rsc" : "html"}`);
const screenKey = (request, url) => keyFor(url.origin, url.pathname, request.headers.get("RSC"));

// Garde d'avance la page de secours, les écrans et les fichiers dont ils ont besoin. Ne fait jamais échouer
// l'installation : sans session (réponse redirigée vers la connexion) ou sans réseau, on garde ce qu'on peut.
async function precache() {
  const cache = await caches.open(CACHE);
  await Promise.all(
    PUBLIC_FILES.map(async (file) => {
      const response = await fetch(file).catch(() => null);
      if (response && response.ok) await cache.put(file, response);
    }),
  );
  for (const path of [OFFLINE_PAGE, ...SCREENS]) {
    try {
      const response = await fetch(path, { credentials: "same-origin" });
      // Une réponse redirigée (session absente) n'est pas l'écran : on ne la garde pas.
      if (!response.ok || response.redirected) continue;
      const html = await response.clone().text();
      await cache.put(keyFor(self.location.origin, path, false), response);
      const files = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+\.(?:js|css|woff2)/g) ?? []);
      await Promise.all(
        [...files].map(async (file) => {
          if (await cache.match(file)) return;
          const fileResponse = await fetch(file).catch(() => null);
          if (fileResponse && fileResponse.ok) await cache.put(file, fileResponse);
        }),
      );
    } catch {
      // Hors ligne ou serveur absent : tant pis, la prochaine visite en ligne les gardera.
    }
  }
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(precache());
});

// La page le demande à chaque ouverture du back-office avec du réseau (10/12) : l'installation ne se fait qu'une fois, et
// une déconnexion, un autre compte ou une session expirée vident ce cache. Sans cela, il ne se reconstruisait jamais.
self.addEventListener("message", (event) => {
  if (event.data?.type === "keep-screens") event.waitUntil(precache());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      // Seulement les anciennes versions de CE cache : le catalogue et les photos, gardés par la page, survivent à une mise à jour.
      .then((names) => Promise.all(names.filter((name) => name.startsWith("dropzone-admin-") && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

// La page de secours, ou une vraie erreur réseau si elle n'est pas gardée non plus.
async function offlineFallback(request) {
  if (request.mode !== "navigate") return Response.error();
  const cache = await caches.open(CACHE);
  return (await cache.match(keyFor(self.location.origin, OFFLINE_PAGE, false), { ignoreVary: true })) ?? Response.error();
}

// Le réseau d'abord ; s'il échoue, la dernière version gardée, sinon la page de secours.
async function networkFirst(request, key) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.status === 401) await caches.delete(CACHE);
    else if (response.ok && !response.redirected) cache.put(key, response.clone());
    return response;
  } catch {
    return (await cache.match(key, { ignoreVary: true })) ?? offlineFallback(request);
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

// Un fichier public : la copie gardée tout de suite, rafraîchie en arrière-plan quand le réseau répond. Sans copie ni réseau,
// la demande échoue comme avant (la page relance alors l'image au retour du réseau, voir OfflineSync).
async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(request);
  const fresh = fetch(request).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  });
  if (kept) {
    fresh.catch(() => undefined);
    return kept;
  }
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Un préchargement de Next ne rend qu'un morceau de la page : gardé, il remplacerait l'écran entier.
  if (request.headers.get("Next-Router-Prefetch") || request.headers.get("Next-Router-Segment-Prefetch")) return;

  if (url.pathname.startsWith("/_next/static/") && !isPublicFile(url)) {
    event.respondWith(cacheFirst(request));
  } else if (isPublicFile(url)) {
    event.respondWith(staleWhileRevalidate(request));
  } else if (SCREENS.includes(url.pathname)) {
    event.respondWith(networkFirst(request, screenKey(request, url)));
  } else if (request.mode === "navigate" && url.pathname.startsWith("/admin")) {
    // Un autre écran du back-office (commandes, caisse…) : normal avec du réseau, la page de secours sans.
    event.respondWith(fetch(request).catch(() => offlineFallback(request)));
  }
});
