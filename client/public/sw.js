// Le service worker du back-office (09/12) : il permet d'ouvrir et de parcourir ses écrans sans réseau.
// Il ne garde que ceci, en lecture :
//  - les fichiers du site (/_next/static/…, qui ne changent jamais pour une même adresse) ;
//  - les écrans du back-office : la dernière version vue ou téléchargée, utilisée seulement si le réseau échoue. Les
//    écrans seuls, sans données : celles-ci sont gardées par la page ;
//  - les images et polices publiques (logos, icônes) : la copie gardée, rafraîchie quand le réseau répond ;
//  - les photos : au réseau, et sans lui la copie que la page a téléchargée ;
//  - la page de secours /hors-ligne, pour un écran du back-office jamais gardé.
// Dès l'ouverture du back-office, la page demande de garder les écrans de travail du rôle connecté (30/12 : avant, les mêmes
// pour tous) : un téléphone qui vient de s'installer peut déjà ouvrir la vente sans réseau. « Télécharger le back-office » (lib/offline/downloadAll.ts) demande les autres.
// Le catalogue (appareils, prix) n'est PAS ici : la page le garde elle-même (lib/offline/catalog.ts) et l'oublie à la
// déconnexion. Les écritures et la boutique passent sans intermédiaire. Les ventes faites sans réseau ne passent pas par
// ici non plus (lib/offline). Le cache est vidé à la déconnexion, au changement de compte et dès que le serveur répond
// 401 (session expirée). Le nom du cache est répété dans lib/offline/serviceWorker.ts.
const CACHE = "dropzone-admin-v7";
const OFFLINE_PAGE = "/hors-ligne";
// Le nombre d'écrans demandés en même temps : ce qu'un navigateur ouvre d'habitude vers un même site.
const PARALLEL = 6;
// Les fichiers publics du site (logo, icônes, images, polices) : gardés pour que le back-office garde son visage sans réseau.
// Ils ne montrent aucune donnée de client. Tous gardés d'avance (30/12, environ 300 Ko) : les logos des marques jamais vues en
// ligne restaient vides sans réseau. Un test compare cette liste au dossier public/.
const PUBLIC_FILES = [
  ..."acer anker apple asus beats bose dell dji fitbit garmin gigabyte google honor hp huawei jbl lenovo microsoft motorola msi nokia oneplus oppo razer redmi samsung sony toshiba vivo xiaomi".split(" ").map((brand) => `/brands/${brand}.svg`),
  ..."cable camera case charger earbuds laptop phone screen-protector speaker tablet watch".split(" ").map((drawing) => `/products/${drawing}.svg`),
  ..."glass.webp neon-card-light.svg neon-card.svg neon-corner-left-flip-light.svg neon-corner-left-flip.svg neon-corner-left-light.svg neon-corner-left.svg neon-corner-right-flip-light.svg neon-corner-right-flip.svg neon-corner-right-light.svg neon-corner-right.svg neon-wall-light.webp neon-wall.webp plinth-light.svg spray.webp".split(" ").map((file) => `/${file}`),
  "/logo-dropzone.svg",
  "/logo-dropzone-excel.png",
  "/icons/icon-192.png",
  "/paiement/baridimob.jpg",
];
// Les photos gardées par la page (lib/offline/photos.ts), sous leur adresse d'origine.
const PHOTO_CACHE = "dropzone-photos-v2";
const isPublicFile = (url) => /\.(?:svg|png|jpe?g|webp|avif|ico|woff2?)$/i.test(url.pathname) || url.pathname.startsWith("/_next/image");

// Un écran est gardé sous son chemin seul : la page entière. Les données que Next demande quand on change d'écran sans
// recharger (en-tête RSC) ne sont PAS gardées (10/12) : leur réponse est taillée pour la page d'où l'on vient et pour la
// fiche ouverte ; rejouée ailleurs, le clic ne faisait rien. Sans réseau, cette demande échoue et Next ouvre la page entière.
const keyFor = (origin, pathname) => new Request(`${origin}${pathname}?__html`);

// Les fiches d'un produit ou d'une commande sont le même écran, au numéro près (30/12) : une seule est téléchargée, sous ce
// numéro que rien ne porte (répété dans lib/offline/download.ts), et on y met le numéro demandé.
const SAMPLE_ID = "999999999";
async function keptScreen(cache, pathname) {
  const sheet = /^(\/admin\/(?:produits|commandes)\/)(\d+)$/.exec(pathname);
  const sample = sheet && (await cache.match(keyFor(self.location.origin, sheet[1] + SAMPLE_ID), { ignoreVary: true }));
  if (sample) return new Response((await sample.text()).replaceAll(SAMPLE_ID, sheet[2]), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  return cache.match(keyFor(self.location.origin, pathname), { ignoreVary: true });
}

// Les fichiers du site qu'une page demande. Leurs noms changent à chaque mise en ligne : deux pages qui n'en demandent pas
// les mêmes viennent de deux versions du site.
const siteFiles = (html) => [...new Set(html.match(/\/_next\/static\/[^"'\\\s)]+\.(?:js|css|woff2)/g) ?? [])];
const versionOf = (html) => siteFiles(html).sort().join(" ");

// Garde un écran et les fichiers dont il a besoin. Rend faux s'il n'a pas pu l'être : pas de réseau, ou une réponse
// redirigée (session absente), qui n'est pas l'écran.
async function keepScreen(cache, path) {
  try {
    const response = await fetch(path, { credentials: "same-origin" });
    if (!response.ok || response.redirected) return false;
    const html = await response.clone().text();
    await cache.put(keyFor(self.location.origin, path), response);
    await Promise.all(
      siteFiles(html).map(async (file) => {
        if (await cache.match(file)) return;
        const fileResponse = await fetch(file).catch(() => null);
        if (fileResponse && fileResponse.ok) await cache.put(file, fileResponse);
      }),
    );
    return true;
  } catch {
    return false;
  }
}

// Garde d'avance la page de secours, des écrans et les fichiers publics. Ne fait jamais échouer l'installation : sans
// session ou sans réseau, on garde ce qu'on peut. Rend le nombre d'écrans manqués.
async function precache(screens) {
  const cache = await caches.open(CACHE);
  await Promise.all(
    PUBLIC_FILES.map(async (file) => {
      // Déjà là : rafraîchi quand il s'affiche (staleWhileRevalidate).
      if (await cache.match(file)) return;
      const response = await fetch(file).catch(() => null);
      if (response && response.ok) await cache.put(file, response);
    }),
  );
  // Plusieurs écrans à la fois (15/12) : Les files
  // se partagent la même liste : chacune prend le suivant dès qu'elle a fini.
  const queue = [OFFLINE_PAGE, ...screens].values();
  let failed = 0;
  const keepNext = async () => {
    for (const path of queue) {
      if (!(await keepScreen(cache, path))) failed++;
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, keepNext));
  return failed;
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(precache([]));
});

// La page le demande à chaque ouverture du back-office avec du réseau (10/12) : l'installation ne se fait qu'une fois, et
// une déconnexion, un autre compte ou une session expirée vident ce cache. Sans cela, il ne se reconstruisait jamais.
// « Télécharger le back-office » envoie ses écrans par petits paquets (le navigateur arrête un service worker qui
// travaille trop longtemps d'un seul coup) et attend la réponse de chacun.
self.addEventListener("message", (event) => {
  if (event.data?.type === "keep-screens") event.waitUntil(precache(event.data.screens ?? []));
  if (event.data?.type === "check-version" && outdated.has(new URL(event.source.url).pathname)) {
    event.source.postMessage({ type: "new-version" });
  }
  if (event.data?.type === "download-screens") {
    event.waitUntil(precache(event.data.screens).then((failed) => event.ports[0].postMessage({ failed })));
  }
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
  return (await cache.match(keyFor(self.location.origin, OFFLINE_PAGE), { ignoreVary: true })) ?? Response.error();
}

// Un réseau « connecté » où rien ne passe (15/12) : sans limite, un clic ne faisait rien alors que la page était gardée.
// Quand une copie existe, le réseau a 3 secondes ; ensuite, pendant 30 secondes, la copie est donnée tout de suite.
const SLOW_AFTER = 3000;
const STAY_SLOW = 30_000;
let slowUntil = 0;

// La réponse du réseau, ou null s'il n'a pas répondu à temps (ou pas du tout).
async function quickly(network) {
  const late = network.then(
    (response) => response,
    () => null,
  );
  if (Date.now() < slowUntil) return null;
  let timer;
  const response = await Promise.race([late, new Promise((resolve) => (timer = setTimeout(resolve, SLOW_AFTER, undefined)))]);
  clearTimeout(timer);
  if (response === undefined) {
    slowUntil = Date.now() + STAY_SLOW;
    return null;
  }
  if (response) slowUntil = 0;
  return response;
}

// Les écrans montrés depuis une copie plus vieille que le site en ligne (16/12). La page le demande aussi à son ouverture
// (« check-version ») : le message envoyé pendant qu'elle se chargeait encore serait perdu.
const outdated = new Set();

async function tellNewVersion(pathname) {
  outdated.add(pathname);
  const pages = await self.clients.matchAll({ type: "window" });
  for (const page of pages) if (new URL(page.url).pathname === pathname) page.postMessage({ type: "new-version" });
}

// Le réseau d'abord ; s'il échoue ou traîne, la dernière version gardée, sinon la page de secours. Quand la copie gardée
// part à la place du réseau trop lent, et que le réseau finit par répondre avec une autre version du site (une mise en
// ligne depuis), la page est prévenue : sinon on travaillait sur l'ancienne version sans le savoir (16/12).
async function networkFirst(request, key, event) {
  const { pathname } = new URL(request.url);
  outdated.delete(pathname);
  const cache = await caches.open(CACHE);
  const kept = await keptScreen(cache, pathname);
  const network = fetch(request).then(async (response) => {
    if (response.status === 401) await caches.delete(CACHE);
    else if (response.ok && !response.redirected) await cache.put(key, response.clone());
    return response;
  });
  // Sans copie, attendre le réseau : lent vaut mieux que rien.
  if (!kept) return network.catch(() => offlineFallback(request));
  const keptVersion = kept.clone().text().then(versionOf);
  const fresh = await quickly(network);
  if (fresh) return fresh;
  event.waitUntil(
    network
      .then(async (response) => {
        if (!response.ok || response.redirected) return;
        if (versionOf(await response.text()) !== (await keptVersion)) await tellNewVersion(pathname);
      })
      .catch(() => undefined),
  );
  return kept;
}

// La demande que Next fait quand on change d'écran sans recharger. Si elle traîne et que l'écran est gardé, on la fait
// échouer : Next ouvre alors la page entière, que `networkFirst` sert depuis le téléphone.
async function nextNavigation(request, pathname) {
  const cache = await caches.open(CACHE);
  if (!(await keptScreen(cache, pathname))) return fetch(request);
  return (await quickly(fetch(request))) ?? Response.error();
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

// Une photo Cloudinary sans réseau : la copie téléchargée, quel que soit l'écran (30/12 : chaque écran devait y penser, et
// plusieurs l'oubliaient). L'écran la demande souvent retouchée (« e_trim/e_unsharp_mask:200/ ») : on retire ces mots.
async function photoOrKept(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const original = request.url.replace(/(\/image\/upload\/)(?:[a-z]{1,2}_[^/]*\/)+/, "$1");
    const kept = await (await caches.open(PHOTO_CACHE)).match(original, { ignoreVary: true });
    if (kept) return kept;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.hostname === "res.cloudinary.com" && request.destination === "image") {
    event.respondWith(photoOrKept(request));
    return;
  }
  if (url.origin !== self.location.origin) return;
  // Les navigations et préchargements de Next (en-tête RSC) : au réseau, jamais gardés (voir keyFor).
  if (request.headers.get("RSC")) {
    if (url.pathname.startsWith("/admin")) event.respondWith(nextNavigation(request, url.pathname));
    return;
  }

  if (url.pathname.startsWith("/_next/static/") && !isPublicFile(url)) {
    event.respondWith(cacheFirst(request));
  } else if (isPublicFile(url)) {
    event.respondWith(staleWhileRevalidate(request));
  } else if (request.mode === "navigate" && url.pathname.startsWith("/admin")) {
    event.respondWith(networkFirst(request, keyFor(url.origin, url.pathname), event));
  }
});
