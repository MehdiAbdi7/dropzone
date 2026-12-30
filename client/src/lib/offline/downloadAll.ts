import { addDays, algiersDate } from "@/lib/algiersTime";
import type { Role } from "@/types/api";
import { CATALOG_CACHE, DOWNLOADED_AT, catalogGeneration, changeCount, fetchOne, noteChange, keepOrders, keepParts, keepRepairs, readKept, warmCatalog, warmState } from "./catalog";
import { canAccess } from "@/features/admin/access";
import { drain, followUps, readsFor, screensFor } from "./download";
import { ORDER_LISTS } from "./overlayOrders";
import { PHOTO_CACHE, keepPhoto, photoUsage } from "./photos";
import { isUntouched, parseChanges } from "./targeted";
import { ADMIN_CACHE } from "./serviceWorker";
import { areaOf, keepVersions, keptVersions, readVersions, staleAreas } from "./versions";

// « Télécharger le back-office » (10/12) : en ligne, un seul bouton garde sur le téléphone tout ce que le rôle voit, pour
// travailler sans réseau. Trois temps : le catalogue et ses photos (la tournée de catalog.ts), les données des autres
// écrans (download.ts), puis les écrans eux-mêmes (le service worker). Une lecture manquée n'arrête pas le reste. Une
// photo déjà gardée n'est jamais redemandée à Cloudinary (crédits de bande passante).
// Depuis le 13/12, seules les zones qui ont changé sur le serveur depuis le dernier téléchargement complet sont refaites
// (versions.ts) : sans changement, une seule lecture suffit.
export type DownloadState = {
  status: "idle" | "running" | "done" | "partial" | "unavailable";
  step: "catalogue" | "données" | "écrans";
  done: number;
  total: number;
  failed: number;
  // Ce que ce téléchargement a apporté de nouveau : données, photos, écrans.
  changes: number;
};
export const DOWNLOAD_IDLE: DownloadState = { status: "idle", step: "catalogue", done: 0, total: 0, failed: 0, changes: 0 };
let state = DOWNLOAD_IDLE;
const listeners = new Set<() => void>();
const setState = (next: Partial<DownloadState>) => {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
};
export const subscribeDownload = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const downloadState = () => state;
// L'heure du dernier téléchargement complet (0 : jamais).
export const downloadedAt = () => Number(localStorage.getItem(DOWNLOADED_AT) ?? 0);

// La place que prend le back-office sur l'appareil, en octets : les écrans, les données et les photos.
export async function downloadedBytes(): Promise<number> {
  let bytes = 0;
  for (const name of [ADMIN_CACHE, CATALOG_CACHE, PHOTO_CACHE]) bytes += (await photoUsage(await caches.open(name))).bytes;
  return bytes;
}

// Trois tours de six (sw.js, PARALLEL) : des paquets assez petits pour que la barre avance.
const CHUNK = 18;
// L'heure de la dernière vérification complète du catalogue.
const FULL_CHECK_AT = "dropzone-offline-full-check";
const WEEK = 7 * 24 * 60 * 60 * 1000;
// La version du site dont les écrans sont gardés : ils ne changent qu'avec elle.
const SCREENS_BUILD = "dropzone-screens-build";
const BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "";

// Les écrans à demander : tous après une mise à jour du site, sinon seulement ceux qui ne sont pas encore gardés (la
// fiche d'un nouveau produit, par exemple). La clé est celle du service worker (sw.js, keyFor).
async function missingScreens(screens: string[]): Promise<string[]> {
  if (localStorage.getItem(SCREENS_BUILD) !== BUILD) return screens;
  const cache = await caches.open(ADMIN_CACHE);
  const kept = await Promise.all(screens.map((screen) => cache.match(`${location.origin}${screen}?__html`, { ignoreVary: true })));
  return screens.filter((_screen, index) => !kept[index]);
}

// Un paquet d'écrans confié au service worker. Sans réponse en une minute (service worker arrêté), il compte comme manqué.
function askScreens(worker: ServiceWorker, screens: string[]): Promise<number> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => resolve(screens.length), 60_000);
    channel.port1.onmessage = (event) => {
      window.clearTimeout(timer);
      resolve((event.data as { failed: number }).failed);
    };
    worker.postMessage({ type: "download-screens", screens }, [channel.port2]);
  });
}

// Les fiches des commandes en cours : le tableau de bord et les alertes y mènent.
async function orderScreens(): Promise<string[]> {
  const list = (await readKept(ORDER_LISTS[0])) as { data: { id: number; status: string }[] } | null;
  const open = (list?.data ?? []).filter((order) => ["pending", "confirmed", "shipped", "delivered", "reserved"].includes(order.status));
  return open.map((order) => `/admin/commandes/${order.id}`);
}

export async function downloadBackOffice(role: Role): Promise<void> {
  if (state.status === "running" || !navigator.onLine) return;
  const worker = "serviceWorker" in navigator ? (await navigator.serviceWorker.getRegistration())?.active : undefined;
  if (!worker || !("caches" in window)) return setState({ ...DOWNLOAD_IDLE, status: "unavailable" });
  const seen = catalogGeneration();
  const before = changeCount();
  // Oublié en route (déconnexion, autre compte) : tout s'arrête, rien n'est noté comme prêt.
  const forgotten = () => seen !== catalogGeneration();
  setState({ ...DOWNLOAD_IDLE, status: "running" });
  let failed = 0;
  // Les numéros du serveur AVANT la tournée : un changement pendant la tournée sera revu au prochain téléchargement.
  // Une nouvelle version du site peut demander des données qu'on n'avait pas (30/12) : tout est revu, sans reprendre ce qui est
  // identique (ETag).
  const kept = localStorage.getItem(SCREENS_BUILD) === BUILD ? keptVersions() : null;
  const fresh = await readVersions(undefined, kept?.catalog);
  const stale = staleAreas(kept, fresh);
  // Les seules pages à reprendre, si le serveur sait les désigner. Une fois par semaine, tout est revérifié quand même.
  const checkedLately = Date.now() - Number(localStorage.getItem(FULL_CHECK_AT) ?? 0) < WEEK;
  const changes = kept && checkedLately ? parseChanges(fresh?.changes) : null;
  const skip = changes ? (url: string) => isUntouched(url, changes) : undefined;
  try {
    // Le technicien n'a que les modèles et leurs couleurs, pour « Chercher dans le catalogue » (30/12) : ni appareils ni prix.
    if (stale.has("catalog")) {
      await warmCatalog(skip, canAccess(role, "/admin/produits"));
      if (warmState().status === "partial") failed += warmState().failed;
    }
    if (stale.has("repairs")) failed += (await keepParts()) + (await keepRepairs());
    if (stale.has("orders")) failed += await keepOrders(role);

    const reads = new Set(readsFor(role, algiersDate(new Date())).filter((read) => stale.has(areaOf(read))));
    const screens = new Set(screensFor(role));
    const photos = await caches.open(PHOTO_CACHE);
    let done = 0;
    // Les ventes d'aujourd'hui et des deux jours d'avant s'ouvriront sans réseau.
    const since = addDays(algiersDate(new Date()), -2);
    await drain(reads, 3, async (url) => {
      if (forgotten()) return;
      try {
        const found = followUps(url, await fetchOne(url, seen, skip), since, role);
        found.reads.filter((read) => stale.has(areaOf(read))).forEach((read) => reads.add(read));
        found.screens.forEach((screen) => screens.add(screen));
        for (const photo of found.photos) {
          await keepPhoto(photos, photo, () => !forgotten())
            .then((result) => (result === "kept" ? noteChange() : undefined))
            .catch((error) => console.warn("[hors ligne] photo non gardée :", error));
        }
      } catch (error) {
        failed++;
        console.warn("[hors ligne] non téléchargé :", error);
      }
      setState({ step: "données", done: ++done, total: reads.size, failed });
    });

    for (const screen of await orderScreens()) screens.add(screen);
    const wanted = await missingScreens([...screens]);
    setState({ step: "écrans", done: 0, total: wanted.length });
    for (let start = 0; start < wanted.length && !forgotten(); start += CHUNK) {
      const chunk = wanted.slice(start, start + CHUNK);
      const missed = await askScreens(worker, chunk);
      failed += missed;
      if (missed < chunk.length) noteChange();
      setState({ done: Math.min(start + CHUNK, wanted.length), failed });
    }
  } catch (error) {
    console.error("[hors ligne] téléchargement interrompu :", error);
    failed++;
  }
  if (forgotten()) return setState(DOWNLOAD_IDLE);
  if (failed === 0) {
    localStorage.setItem(DOWNLOADED_AT, String(Date.now()));
    localStorage.setItem(SCREENS_BUILD, BUILD);
    if (fresh) keepVersions(fresh);
    if (stale.has("catalog") && !changes) localStorage.setItem(FULL_CHECK_AT, String(Date.now()));
  }
  setState({ status: failed === 0 ? "done" : "partial", failed, changes: changeCount() - before });
}
