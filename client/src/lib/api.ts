import { createApi, fetchBaseQuery, type FetchArgs } from "@reduxjs/toolkit/query/react";
import { catalogGeneration, forgetCatalog, keepRead, readKept } from "./offline/catalog";
import { catalogKey, withCatalogTimeout } from "./offline/catalogKeys";
import { KEPT_TIMEOUT_MS, createSlowNetwork } from "./offline/slowNetwork";
import { actionOf, actionTitle, cashRefusal, localId, targetsLocal } from "./offline/actions";
import { enqueue, enqueueAction, getDevice, getUser, hasStorage, listOps, putOp, removeOp } from "./offline/queue";
import { refresh } from "./offline/flush";
import { kindOf, offlineAnswer, type QueuedOp } from "./offline/plan";
import { UNLOCK_HEADER, unlockToken } from "./costUnlock";
import { refreshShop } from "./refreshShop";
import { changesShop } from "./shopCache";

const send = fetchBaseQuery({
  baseUrl: "/api",
  credentials: "include",
  prepareHeaders: (headers) => {
    const unlock = unlockToken();
    if (unlock) headers.set(UNLOCK_HEADER, unlock);
    return headers;
  },
});
type Send = typeof send;
type Result = Awaited<ReturnType<Send>>;

// Les ventes, échanges, commandes par téléphone et réparations (09/12) : on les envoie avec un identifiant et l'heure de la
// vente. Si le réseau manque (ou ne répond pas en 20 s), elles se gardent sur le téléphone avec leur numéro définitif
// (« 091226-H2-03 ») et partent toutes seules au retour du réseau (voir lib/offline/flush.ts). L'identifiant évite tout
// doublon : si le serveur avait reçu la vente sans que la réponse revienne, le renvoi est reconnu.
// Rend null pour toute autre requête : elle suit son chemin normal.
async function sendOrQueue(args: string | FetchArgs, ...rest: Parameters<Send> extends [unknown, ...infer R] ? R : never): Promise<Result | null> {
  const kind = typeof args === "string" ? null : kindOf(args.method, args.url);
  if (typeof args === "string" || !kind || !hasStorage() || typeof args.body !== "object" || args.body === null) {
    return null;
  }
  const clientId = crypto.randomUUID();
  const soldAt = new Date();
  const body = args.body as Record<string, unknown>;
  const result = await send({ ...args, timeout: 20_000, body: { ...body, offline: { clientId, soldAt: soldAt.toISOString() } } }, ...rest);
  const status = result.error?.status;
  if (status !== "FETCH_ERROR" && status !== "TIMEOUT_ERROR") {
    return result;
  }
  // Un téléphone jamais enregistré en ligne n'a pas de numéro à donner, et un compte inconnu ne peut pas être lié à la vente :
  // l'erreur normale s'affiche.
  const [device, userId] = await Promise.all([getDevice(), getUser()]);
  if (device === null || userId === null) return result;
  const op = await enqueue({ kind, url: args.url, body, clientId, soldAt, device, userId });
  await refresh();
  return { data: { data: offlineAnswer(op) } };
}

// Un encaissement hors ligne demande la caisse ouverte, comme en ligne.
async function refusedByDrawer(url: string, body: Record<string, unknown>, now: Date): Promise<string | null> {
  const repair = /^(\/admin\/repairs\/-?[0-9]+)\/status$/.exec(url)?.[1];
  const due = repair ? ((await readKept(repair)) as { data: { amountDue: number } } | null)?.data.amountDue : 0;
  const cash = (await readKept("/admin/cash/today")) as { data: Parameters<typeof cashRefusal>[3] } | null;
  return cashRefusal(url, body, due ?? 0, cash?.data ?? null, now.toLocaleDateString("en-CA"));
}

// Les gestes sur ce qui existe déjà (10/12 : étapes, pièces, encaissements, caisse). Même principe : envoyés avec un
// identifiant, gardés si le réseau manque. Tant que quelque chose attend, un nouveau geste attend derrière : l'ordre dans
// lequel les choses se sont passées est celui dans lequel le serveur les reçoit.
async function actOrQueue(args: string | FetchArgs, ...rest: Parameters<Send> extends [unknown, ...infer R] ? R : never): Promise<Result | null> {
  if (typeof args === "string" || !hasStorage() || !actionOf(args.method, args.url)) return null;
  const method = args.method!.toUpperCase();
  const body = (args.body ?? {}) as Record<string, unknown>;
  const clientId = crypto.randomUUID();
  const soldAt = new Date();
  const waiting = (await listOps()).filter((op) => !op.problem);
  let failed: Result | null = null;
  if (waiting.length === 0 && !targetsLocal(args.url)) {
    failed = await send({ ...args, timeout: 20_000, body: { ...body, offlineAction: { id: clientId, at: soldAt.toISOString() } } }, ...rest);
    const status = failed.error?.status;
    if (status !== "FETCH_ERROR" && status !== "TIMEOUT_ERROR") return failed;
  }
  const queued = { data: { data: { offline: true } } };
  // Corriger ou retirer une pièce ajoutée hors ligne : le serveur ne la connaît pas encore, on change l'ajout lui-même.
  const line = /\/parts\/(-[0-9]+)$/.exec(args.url);
  if (line) {
    const added = waiting.find((op: QueuedOp) => localId(op.clientId) === Number(line[1]));
    if (!added) return failed;
    if (method === "DELETE") await removeOp(added.clientId);
    else await putOp({ ...added, body: { ...added.body, quantity: body.quantity } });
    await refresh();
    return queued;
  }
  const refusal = await refusedByDrawer(args.url, body, soldAt);
  if (refusal) return { error: { status: 409, data: { error: { message: refusal } } } };
  const userId = await getUser();
  if (userId === null) return failed;
  await enqueueAction({ method, url: args.url, body, clientId, soldAt, userId, reference: actionTitle(method, args.url, body) });
  await refresh();
  if (navigator.onLine) window.dispatchEvent(new Event("dropzone-flush"));
  return queued;
}

// Après une écriture réussie du back-office, les pages de la boutique sont refaites (04/12). Sans attendre : l'écran du
// personnel ne ralentit pas, et si l'appel échoue, le renouvellement des 60 s prend le relais.
const network = createSlowNetwork();

const baseQuery: Send = async (args, store, extra) => {
  const queued = (await sendOrQueue(args, store, extra)) ?? (await actOrQueue(args, store, extra));
  if (queued) return queued;
  // Les lectures du sélecteur de produits : gardées quand elles réussissent, relues sans réseau (lib/offline/catalog.ts).
  // La génération est notée AVANT l'appel : si le catalogue est oublié pendant qu'il dure, la réponse n'est pas gardée.
  const key = typeof window === "undefined" ? null : catalogKey(args);
  const seen = catalogGeneration();
  // Une fiche pas encore envoyée n'existe que sur ce téléphone : inutile de la demander au serveur.
  if (key && targetsLocal(key.split("?")[0])) {
    const local = await readKept(key);
    if (local) return { data: local };
  }
  // La copie gardée, s'il y en a une : sur un réseau qui traîne, on n'attend pas longtemps pour la montrer.
  const kept = key ? await readKept(key) : null;
  if (kept && network.isSlow()) return { data: kept };
  // Noté AVANT l'appel : le laissez-passer peut expirer pendant qu'il dure, et la réponse porterait quand même les prix.
  const unlocked = unlockToken() !== null;
  const result = await send(key ? withCatalogTimeout(args, kept ? KEPT_TIMEOUT_MS : undefined) : args, store, extra);
  if (key) network.note(result.error?.status === "TIMEOUT_ERROR");
  // Une écriture qu'on ne sait pas garder, sans réseau : le dire clairement (la page se consulte seulement).
  if (!key && result.error?.status === "FETCH_ERROR" && typeof args !== "string" && (args.method ?? "GET").toUpperCase() !== "GET" && !navigator.onLine) {
    return { error: { status: 503, data: { error: { message: "Hors ligne : cette modification demande du réseau. Réessaie quand il revient." } } } };
  }
  if (key) {
    if (!result.error) {
      // Des prix d'achat ouverts par le code ne restent pas sur l'appareil (13/12).
      if (!unlocked) keepRead(key, result.data, seen).catch(() => undefined);
    } else if (result.error.status === 401) {
      // Session expirée : plus rien du catalogue ne reste sur le téléphone.
      forgetCatalog().catch(() => undefined);
    } else if (result.error.status === "FETCH_ERROR" || result.error.status === "TIMEOUT_ERROR") {
      if (kept) return { data: kept };
    }
  }
  if (!result.error && changesShop(args)) {
    refreshShop().catch((error) => console.error("[boutique] rafraîchissement impossible :", error));
  }
  return result;
};

// L'API RTK Query de base. Le navigateur appelle /api/… : le front relaie vers
// l'API (rewrites de next.config.ts), donc même origine et cookie envoyé tout seul.
// Chaque fonctionnalité ajoute ses routes avec `api.injectEndpoints` (features/*/…Api.ts).
export const api = createApi({
  reducerPath: "api",
  baseQuery,
  // Les étiquettes : une écriture « invalide » une étiquette, et les lectures qui
  // la portent se rechargent toutes seules.
  tagTypes: ["Me", "MyOrders", "Products", "Categories", "Brands", "Makers", "Models", "Choices", "Orders", "Stats", "Customers", "Series", "Stage", "Cash", "StoreHours", "History", "TradeIns", "InvoiceSettings", "Accounts", "Parts", "Repairs", "CostPin", "Expenses"],
  endpoints: () => ({}),
});
