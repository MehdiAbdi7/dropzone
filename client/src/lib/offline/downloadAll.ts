import { algiersDate } from "@/lib/algiersTime";
import type { Role } from "@/types/api";
import { catalogGeneration, isStillSame, keepAll, keptPhotoUrls, type Progress, type Skip } from "./catalog";
import { PART_PATHS } from "./catalogKeys";
import { PICKER_READS, REPAIR_READS, drain, orderReads, readsFor, screensFor } from "./download";
import { PHOTO_CACHE, PhotoRefused, keepPhoto, photoUsage, smallPhoto } from "./photos";
import { ADMIN_CACHE } from "./serviceWorker";
import { isUntouched, parseChanges, shapeOf } from "./targeted";
import { PARTS, areaOf, gonePhotos, knownSizes, markOf, noteGone, notePart, noteSize, partRecords, readVersions, type Counts, type Part, type PartRecord } from "./versions";

// « Télécharger le back-office » (10/12, par partie depuis le 30/12, demande de Mehdi) : en ligne, chaque partie se garde sur
// le téléphone d'un clic, pour travailler sans réseau, et dit quand elle a du nouveau. Les parties demandées passent l'une
// après l'autre. Une lecture manquée n'arrête pas le reste. Une photo déjà gardée n'est jamais redemandée à Cloudinary
// (crédits de bande passante).
export type PartState = Progress & {
  // « unavailable » : pas de service worker (le site en développement), les pages ne se gardent pas.
  status: "idle" | "waiting" | "running" | "partial" | "unavailable";
  // Le dernier téléchargement complet (0 : jamais) et la place prise, en octets.
  at: number;
  size: number;
  news: boolean;
  // Ce qui a changé, quand on sait le compter : des produits, ou des photos à prendre. 0 : on ne sait pas.
  count: number;
  // Le poids total annoncé, en octets : fixé avant de commencer, il ne bouge plus pendant le téléchargement (30/12, demande
  // de Mehdi ; avant, il était recalculé à chaque photo reçue et montait puis descendait).
  expected: number;
  // Pourquoi des photos manquent encore, quand Cloudinary le dit (« 429 » : trop de demandes).
  reason: string;
};
export type PartStates = Record<Part, PartState>;

const IDLE: PartState = { status: "idle", at: 0, size: 0, news: false, count: 0, expected: 0, reason: "", done: 0, total: 0, bytes: 0, fresh: 0, failed: 0 };
export const PARTS_IDLE = Object.fromEntries(PARTS.map((part) => [part, IDLE])) as PartStates;

let states = PARTS_IDLE;
const listeners = new Set<() => void>();
const setPart = (part: Part, next: Partial<PartState>) => {
  states = { ...states, [part]: { ...states[part], ...next } };
  listeners.forEach((listener) => listener());
};
export const subscribeParts = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const partStates = () => states;
export const isBusy = ({ status }: PartState) => status === "waiting" || status === "running";

// Le technicien n'a ni commandes ni caisse.
export const partsFor = (role: Role): Part[] => PARTS.filter((part) => part !== "orders" || orderReads(role).length > 0);

const WEEK = 7 * 24 * 60 * 60 * 1000;
const BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "";
// Les photos viennent de Cloudinary, pas du site : leur file ne ralentit rien d'autre.
const PHOTO_LANES = 12;
const RETRY_AFTER = 2000;

// Le poids à télécharger se calcule d'après ce qu'il y a AUJOURD'HUI dans la base (`counts`, donné par le serveur), à tant
// par produit, commande ou photo : il grandit avec le magasin. Poids moyens mesurés le 30/12 sur le site ; ensuite, chaque
// appareil les corrige avec ce qu'il a vraiment reçu (`knownSizes`).
let counts: Counts | null = null;
const PHOTO_BYTES = 28_500;
const ESTIMATES: Record<Exclude<Part, "photos">, (now: Counts) => number> = {
  // Les écrans ne dépendent que du site.
  pages: () => 4_900_000,
  catalog: ({ products }) => products * 8_600,
  orders: ({ openOrders }) => 2_000 + openOrders * 2_000,
  repairs: ({ repairs }) => 27_000 + repairs * 1_100,
  data: ({ orders }) => 30_000 + orders * 3_000,
};
// Le technicien n'a ni les appareils en vente ni les chiffres.
const TECHNICIAN: Partial<Record<Part, number>> = { pages: 0.6, catalog: 0.22, data: 0.5 };

// 0 : le serveur n'a pas encore répondu, aucun poids n'est annoncé plutôt qu'un faux.
function expectedSize(part: Part, role: Role, missing: number): number {
  if (!counts) return 0;
  const sizes = knownSizes();
  // Le catalogue gardé dit exactement quelles photos manquent ; sans lui, le serveur dit combien il y en a.
  if (part === "photos") return (partRecords().catalog ? missing : counts.photos) * (sizes.photo ?? PHOTO_BYTES);
  return Math.round(ESTIMATES[part](counts) * (sizes[`${role}/${part}`] ?? (role === "technician" ? TECHNICIAN[part] : undefined) ?? 1));
}

const today = () => algiersDate(new Date());

// Les photos à prendre : celles que montrent les pages gardées et qui ne sont pas encore là.
async function missingPhotos(): Promise<string[]> {
  const wanted = [...(await keptPhotoUrls())].filter(smallPhoto);
  const kept = new Set((await (await caches.open(PHOTO_CACHE)).keys()).map((request) => request.url));
  const gone = new Set(gonePhotos());
  return wanted.filter((url) => !gone.has(url) && !kept.has(new URL(url).href));
}

// Relit où en est chaque partie : ce qui est gardé, ce que le serveur a de nouveau et combien ça pèse. À l'entrée dans le
// back-office (OfflineSync), pour que la fenêtre s'ouvre avec les bons chiffres, puis à l'ouverture de la fenêtre, au
// retour du réseau et après chaque téléchargement. Sans réponse du serveur, rien n'est annoncé comme nouveau.
export async function refreshParts(role: Role): Promise<void> {
  if (!("caches" in window)) return;
  const records = partRecords();
  const fresh = navigator.onLine ? await readVersions(undefined, Number(records.catalog?.mark) || undefined) : null;
  counts = fresh?.counts ?? counts;
  const photos = await photoUsage(await caches.open(PHOTO_CACHE));
  // Sans le catalogue, on ne sait pas encore lesquelles.
  const missing = records.catalog ? (await missingPhotos()).length : 0;
  if (photos.count > 100) noteSize("photo", Math.round(photos.bytes / photos.count));
  for (const part of partsFor(role)) {
    if (isBusy(states[part])) continue;
    const expected = expectedSize(part, role, missing);
    if (part === "photos") {
      setPart(part, { at: records.photos?.at ?? 0, size: photos.bytes, news: missing > 0, count: missing, expected });
      continue;
    }
    const record = records[part];
    const mark = markOf(part, fresh, today(), BUILD);
    setPart(part, {
      at: record?.at ?? 0,
      size: record?.bytes ?? 0,
      expected,
      news: record !== undefined && navigator.onLine && mark !== null && record.mark !== mark,
      count: part === "catalog" ? (parseChanges(fresh?.changes)?.count ?? 0) : 0,
    });
  }
}

let queue: Promise<void> = Promise.resolve();

// Met des parties en file. Les photos se lisent dans le catalogue gardé : jamais téléchargé, il passe avant elles.
export function downloadParts(asked: Part[], role: Role): void {
  if (!navigator.onLine || !("caches" in window)) return;
  const wanted = new Set(asked);
  if (wanted.has("photos") && !partRecords().catalog) wanted.add("catalog");
  const seen = catalogGeneration();
  for (const part of PARTS) {
    if (!wanted.has(part) || isBusy(states[part])) continue;
    setPart(part, { status: "waiting", done: 0, total: 0, bytes: 0, fresh: 0, failed: 0, reason: "" });
    queue = queue.then(() => run(part, role, seen));
  }
}

async function run(part: Part, role: Role, seen: number): Promise<void> {
  // Oublié en route (déconnexion, autre compte) : tout s'arrête, rien n'est noté comme prêt.
  const forgotten = () => seen !== catalogGeneration();
  if (forgotten()) return setPart(part, IDLE);
  // Le total est fixé ici, une fois pour toutes. Les photos : le catalogue vient peut-être seulement de dire combien.
  setPart(part, { status: "running", expected: expectedSize(part, role, part === "photos" ? (await missingPhotos()).length : 0) });
  // L'écran reste allumé : un téléphone verrouillé coupe le téléchargement. Un refus ne change rien d'autre.
  const lock = await navigator.wakeLock?.request("screen").catch(() => null);
  const show = (progress: Progress) => setPart(part, progress);
  let end: { failed: number; record: PartRecord } | null = null;
  try {
    end = part === "pages" ? await runPages(role, show) : part === "photos" ? await runPhotos(forgotten, show) : await runReads(part, role, show);
  } catch (error) {
    console.error("[hors ligne] téléchargement interrompu :", error);
  }
  await lock?.release().catch(() => undefined);
  if (forgotten()) return setPart(part, IDLE);
  if (states[part].status === "unavailable") return;
  if (end?.failed === 0) {
    notePart(part, end.record);
    // De combien l'annonce s'est trompée : la prochaine en tient compte.
    if (part !== "photos" && counts && end.record.bytes > 0) noteSize(`${role}/${part}`, end.record.bytes / ESTIMATES[part](counts));
  }
  // Noté tout de suite : relire l'état prend quelques secondes, pendant lesquelles la partie paraissait encore à prendre.
  setPart(part, end?.failed === 0 ? { status: "idle", at: end.record.at, size: end.record.bytes, news: false } : { status: "partial", failed: end?.failed ?? 1 });
  await refreshParts(role).catch((error) => console.warn("[hors ligne] état inconnu :", error));
}

// Le catalogue, les commandes, les réparations et les autres données.
async function runReads(part: "catalog" | "orders" | "repairs" | "data", role: Role, show: (progress: Progress) => void) {
  // Demande au navigateur de ne pas effacer ce qui est gardé quand la place manque.
  navigator.storage?.persist?.().catch(() => false);
  const before = partRecords()[part];
  const now = Date.now();
  // Le numéro du serveur AVANT la tournée : un changement pendant la tournée sera revu au prochain téléchargement.
  const fresh = await readVersions(undefined, part === "catalog" ? Number(before?.mark) || undefined : undefined);
  // Les seules pages du catalogue à reprendre, si le serveur sait les désigner. Une fois par semaine, tout est revérifié.
  const changes = part === "catalog" && before && now - before.fullAt < WEEK ? parseChanges(fresh?.changes) : null;
  const others = readsFor(role, today()).filter((url) => areaOf(url) === part);
  const first = { catalog: [...PICKER_READS, ...others], orders: orderReads(role), repairs: [...PART_PATHS, ...REPAIR_READS, ...others], data: others }[part];
  const progress = await keepAll(first, role, show, changes ? untouched(changes, before?.build === BUILD) : undefined);
  const record = { at: now, mark: markOf(part, fresh, today(), BUILD) ?? "", bytes: progress.bytes, build: BUILD, fullAt: changes ? before!.fullAt : now };
  return { failed: progress.failed, record };
}

// Ce qui n'a pas changé d'après le serveur. Après une mise à jour du site (`sameBuild` faux), la même fiche peut avoir une
// information de plus sans qu'aucun produit n'ait bougé : une page de chaque sorte est comparée, et si elle diffère, toute
// la sorte est reprise. Avant le 30/12, chaque mise à jour faisait tout reprendre.
function untouched(changes: NonNullable<ReturnType<typeof parseChanges>>, sameBuild: boolean): Skip {
  const probes = new Map<string, Promise<boolean>>();
  return (url) => {
    if (!isUntouched(url, changes)) return false;
    if (sameBuild) return true;
    const shape = shapeOf(url);
    if (!probes.has(shape)) probes.set(shape, isStillSame(url));
    return probes.get(shape)!;
  };
}

async function runPhotos(forgotten: () => boolean, show: (progress: Progress) => void) {
  // Les photos d'avant le 30/12, gardées avec le vide autour : reprises recadrées.
  await caches.delete("dropzone-photos-v1");
  const store = await caches.open(PHOTO_CACHE);
  const wanted = new Set(await missingPhotos());
  const progress = { done: 0, total: wanted.size, bytes: 0, fresh: 0, failed: 0 };
  const gone: string[] = [];
  let missed = new Set<string>();
  const take = async (url: string) => {
    if (forgotten()) return;
    try {
      // En deux temps : `total += await …` relit l'ancien total, et douze photos à la fois s'écrasaient.
      const size = await keepPhoto(store, url, () => !forgotten());
      progress.bytes += size;
      progress.done++;
    } catch (error) {
      const status = error instanceof PhotoRefused ? error.status : 0;
      if (status === 404) {
        gone.push(url);
        progress.done++;
      } else {
        missed.add(url);
        setPart("photos", { reason: status ? `code ${status}` : "réseau" });
      }
      console.warn("[hors ligne] photo non gardée :", error);
    }
    progress.fresh = progress.bytes;
    show({ ...progress });
  };
  await drain(wanted, PHOTO_LANES, take);
  // Ce qui a raté est repris deux fois, plus doucement : une coupure d'un instant n'oblige pas à recliquer.
  for (let round = 0; round < 2 && missed.size > 0 && !forgotten(); round++) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER));
    const again = missed;
    missed = new Set();
    await drain(again, 4, take);
  }
  progress.failed = missed.size;
  noteGone(gone);
  return { failed: progress.failed, record: { at: Date.now(), mark: "", bytes: 0, build: BUILD, fullAt: 0 } };
}

// Des paquets de la taille d'un tour du service worker (sw.js, PARALLEL), pour que la barre avance.
const CHUNK = 6;

async function runPages(role: Role, show: (progress: Progress) => void) {
  const worker = "serviceWorker" in navigator ? (await navigator.serviceWorker.getRegistration())?.active : undefined;
  if (!worker) {
    setPart("pages", { status: "unavailable" });
    return null;
  }
  const size = async () => (await photoUsage(await caches.open(ADMIN_CACHE))).bytes;
  const before = await size();
  const screens = screensFor(role);
  const progress = { done: 0, total: screens.length, bytes: 0, fresh: 0, failed: 0 };
  for (let start = 0; start < screens.length; start += CHUNK) {
    const chunk = screens.slice(start, start + CHUNK);
    progress.failed += await askScreens(worker, chunk);
    progress.done += chunk.length;
    // Les écrans de travail sont déjà là, gardés à l'ouverture : ils comptent dans le total.
    progress.bytes = await size();
    progress.fresh = Math.max(0, progress.bytes - before);
    show({ ...progress });
  }
  return { failed: progress.failed, record: { at: Date.now(), mark: BUILD, bytes: await size(), build: BUILD, fullAt: 0 } };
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
