import { localId, targetsLocal } from "./actions";
import { getDevice, getUser, hasStorage, listOps, markProblem, removeOp, retargetOps, saveDevice } from "./queue";
import { outcomeOf, requestOf, sendableBy, type QueuedOp } from "./plan";

// L'envoi automatique (09/12) : au retour du réseau, chaque vente gardée sur le téléphone part toute seule, dans l'ordre,
// par la même route qu'en ligne. Le vendeur ne fait rien.

// Ce que l'écran affiche : combien de ventes attendent, combien le serveur a refusées (à regarder par le gérant).
// `others` : des ventes d'un autre compte attendent sur ce téléphone ; elles ne partent que quand ce compte se reconnecte.
// `queued` : tout ce qui attend sur ce téléphone, pour le montrer (`mine` : fait avec le compte connecté).
export type OfflineState = { waiting: number; others: number; problems: { reference: string; message: string }[]; queued: { op: QueuedOp; mine: boolean }[] };
export const EMPTY_STATE: OfflineState = { waiting: 0, others: 0, problems: [], queued: [] };

let state: OfflineState = EMPTY_STATE;
const listeners = new Set<() => void>();
export const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const getState = () => state;
const setState = (next: OfflineState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

// Relit la file et met l'écran à jour. Appelé après chaque mise en file et chaque envoi.
export async function refresh(): Promise<void> {
  if (!hasStorage()) return;
  const ops = await listOps();
  const { mine, others } = sendableBy(ops, await getUser());
  setState({
    queued: ops.map((op) => ({ op, mine: mine.includes(op) })),
    waiting: mine.filter((op) => !op.problem).length,
    others: others.length,
    problems: mine.filter((op) => op.problem).map((op) => ({ reference: op.reference, message: op.problem! })),
  });
}

// Le numéro du téléphone : demandé au serveur la première fois qu'il y a du réseau dans le back-office, gardé ensuite.
// Une seule demande à la fois : deux appels presque ensemble (React monte deux fois en développement) gaspilleraient un numéro.
let registering: Promise<number | null> | null = null;
export function ensureDevice(): Promise<number | null> {
  registering ??= register().finally(() => {
    registering = null;
  });
  return registering;
}

async function register(): Promise<number | null> {
  if (!hasStorage()) return null;
  const known = await getDevice();
  if (known !== null) return known;
  try {
    const response = await fetch("/api/admin/devices", { method: "POST", credentials: "include" });
    if (!response.ok) return null;
    const body = (await response.json()) as { data: { number: number } };
    await saveDevice(body.data.number);
    return body.data.number;
  } catch {
    return null;
  }
}

let running = false;

// Envoie ce qui attend. `onSent` : appelé quand au moins une vente est partie, pour relire les listes (stock, caisse…).
// Une seule envoi à la fois : dans l'onglet par le drapeau `running`, entre onglets par le verrou du navigateur.
export async function flush(onSent: () => void): Promise<void> {
  if (!hasStorage() || running) return;
  const locks = navigator.locks;
  if (locks) {
    await locks.request("dropzone-offline-flush", { ifAvailable: true }, async (lock) => {
      if (lock) await send(onSent);
    });
  } else {
    await send(onSent);
  }
}

async function liveUserId(): Promise<number | null> {
  try {
    const response = await fetch("/api/auth/me", { credentials: "include" });
    if (!response.ok) return null;
    return ((await response.json()) as { data: { id: number } }).data.id;
  } catch {
    return null;
  }
}

async function send(onSent: () => void): Promise<void> {
  running = true;
  let sent = false;
  try {
    // Le compte réellement connecté À CET INSTANT, demandé au serveur : le compte noté sur le téléphone peut être périmé (un
    // autre onglet resté ouvert après un changement de compte). Pas de réponse ou pas de session : on réessaiera plus tard.
    const live = await liveUserId();
    // La file est relue à chaque tour : une création envoyée donne son vrai numéro aux gestes qui la suivent.
    const tried = new Set<string>();
    for (;;) {
      const op = sendableBy(await listOps(), live).mine.find((one) => !one.problem && !targetsLocal(one.url) && !tried.has(one.clientId));
      if (!op) break;
      tried.add(op.clientId);
      let status: number | "network";
      let message: string | undefined;
      try {
        const request = requestOf(op);
        const response = await fetch(`/api${request.url}`, {
          method: request.method,
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request.body),
        });
        status = response.status;
        const answer = (await response.json().catch(() => null)) as { error?: { message?: string }; data?: { id?: number } } | null;
        if (!response.ok) message = answer?.error?.message;
        else if (op.kind !== "action" && answer?.data?.id) await retargetOps(localId(op.clientId), answer.data.id);
      } catch {
        status = "network";
      }
      const outcome = outcomeOf(status, message);
      if (outcome.kind === "later") break;
      if (outcome.kind === "refused") {
        await markProblem(op.clientId, outcome.message);
      } else {
        await removeOp(op.clientId);
        sent = true;
      }
    }
  } finally {
    running = false;
    await refresh();
    if (sent) onSent();
  }
}
