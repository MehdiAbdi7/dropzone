import { algiersDate } from "@/lib/algiersTime";
import { actionOf } from "./actions";

// La partie « réfléchie » de la file hors ligne (09/12), sans navigateur : quelles requêtes se mettent en file, quel numéro
// reçoit la vente, ce que l'écran de fin affiche. Le stockage (IndexedDB) et l'envoi sont dans queue.ts et flush.ts.

export type OfflineKind = "order" | "repair";

// Les quatre créations qui passent en file quand le réseau manque, et la série de numéros de chacune. Les commandes, les
// ventes, les échanges partagent la série des commandes ; les réparations ont la leur (« R-… »).
const QUEUEABLE: Record<string, OfflineKind> = {
  "/admin/sales": "order",
  "/admin/exchanges": "order",
  "/admin/orders": "order",
  "/admin/repairs": "repair",
};

export function kindOf(method: string | undefined, url: string): OfflineKind | null {
  if ((method ?? "GET").toUpperCase() !== "POST") return null;
  return QUEUEABLE[url] ?? null;
}

// « 2026-12-09 » → « 091226 » : le jour d'une vente, écrit comme le fait le serveur.
function dayCode(day: string): string {
  const [year, month, date] = day.split("-");
  return `${date}${month}${year.slice(2)}`;
}

// Le numéro donné au client : « 091226-H2-03 », ou « R-091226-H2-03 » pour une réparation. H = hors ligne, 2 = ce téléphone,
// 03 = la 3e vente de ce téléphone ce jour-là. Le serveur écrit exactement le même (fonction SQL date_reference).
export function offlineReference(kind: OfflineKind, soldAt: Date, device: number, seq: number): string {
  const number = `${dayCode(algiersDate(soldAt))}-H${device}-${String(seq).padStart(2, "0")}`;
  return kind === "repair" ? `R-${number}` : number;
}

// Le numéro de la prochaine vente de ce téléphone ce jour-là : 1 s'il n'en a pas encore fait.
export const nextSeq = (lastToday: number | undefined): number => (lastToday ?? 0) + 1;

// Une opération en attente d'envoi.
export type QueuedOp = {
  clientId: string;
  // « action » : un geste sur ce qui existe déjà (étape, pièce, encaissement, caisse), voir actions.ts.
  kind: OfflineKind | "action";
  // Absent pour une création (toujours un POST).
  method?: string;
  url: string;
  // Le corps tel que le formulaire l'a envoyé, SANS le bloc `offline` (ajouté à chaque envoi par offlineBlock).
  body: Record<string, unknown>;
  soldAt: string;
  device: number;
  seq: number;
  reference: string;
  // Le compte qui a fait la vente : elle ne part que sous ce compte (un autre vendeur qui se connecte sur ce téléphone ne
  // l'envoie pas à sa place, sinon elle porterait son nom).
  userId: number;
  // Une réponse que le serveur a refusée pour de bon (stock épuisé, caisse du jour fermée…) : elle reste dans la file,
  // marquée, pour que le gérant la regarde. Elle n'est plus renvoyée toute seule.
  problem?: string;
};

// Les ventes qu'un compte peut envoyer : les siennes, et seulement si leur adresse est bien l'une des quatre créations
// autorisées (la file est lisible par n'importe quel script du site : on ne renvoie rien d'autre).
export function sendableBy<Op extends Pick<QueuedOp, "userId" | "url" | "kind" | "method">>(ops: Op[], userId: number | null): { mine: Op[]; others: Op[] } {
  const mine: Op[] = [];
  const others: Op[] = [];
  for (const op of ops) {
    if (userId !== null && op.userId === userId && (op.kind === "action" ? actionOf(op.method, op.url) : kindOf("POST", op.url) === op.kind)) mine.push(op);
    else others.push(op);
  }
  return { mine, others };
}

// Le bloc que le serveur attend avec l'opération.
export const offlineBlock = (op: Pick<QueuedOp, "clientId" | "soldAt" | "device" | "seq">) => ({
  clientId: op.clientId,
  soldAt: op.soldAt,
  device: op.device,
  seq: op.seq,
});

// La requête à rejouer. Une création porte son numéro (`offline`) ; un geste porte son identifiant (`offlineAction`).
export function requestOf(op: QueuedOp): { method: string; url: string; body: Record<string, unknown> } {
  if (op.kind === "action") {
    return { method: op.method ?? "POST", url: op.url, body: { ...op.body, offlineAction: { id: op.clientId, at: op.soldAt } } };
  }
  return { method: "POST", url: op.url, body: { ...op.body, offline: offlineBlock(op) } };
}

// Ce qu'on fait d'une réponse du serveur à un renvoi :
//  - « done » : enregistrée (201), ou déjà reçue avant (200) ;
//  - « refused » : le serveur a dit non pour de bon, on garde l'opération avec son message ;
//  - « later » : réseau absent, serveur qui démarre, session expirée : on réessaiera.
export type Outcome = { kind: "done" } | { kind: "refused"; message: string } | { kind: "later" };

export function outcomeOf(status: number | "network", message?: string): Outcome {
  if (status === "network") return { kind: "later" };
  if (status >= 200 && status < 300) return { kind: "done" };
  // 401/403 : il faut se reconnecter ; 408/429 et 5xx : le serveur n'est pas prêt. Dans tous ces cas, plus tard.
  if (status === 401 || status === 403 || status === 408 || status === 429 || status >= 500) return { kind: "later" };
  return { kind: "refused", message: message?.trim() || `Refusée par le serveur (${status})` };
}

// Ce que le formulaire reçoit à la place de la réponse du serveur : le numéro (le bon, définitif) et `offline: true` pour
// que l'écran de fin n'annonce ni montant encaissé ni facture. Les champs que le serveur calcule restent à zéro.
export function offlineAnswer(op: QueuedOp) {
  const common = { id: 0, number: 0, dailyNumber: op.device * 10_000 + op.seq, reference: op.reference, offline: true as const, notices: [] as string[] };
  if (op.kind === "repair") return { ...common, status: "received" };
  const fulfillment = op.body.fulfillment;
  const isPhoneOrder = op.url === "/admin/orders";
  return {
    ...common,
    total: 0,
    status: isPhoneOrder ? "pending" : "picked_up",
    type: fulfillment === "pickup" ? "pickup" : fulfillment === "delivery" ? "delivery" : "in_store",
    pickupDate: null,
    pickupTime: null,
    reservationMode: null,
    advanceAmount: null,
    difference: 0,
    tradeInIds: [] as number[],
  };
}
