import { algiersDate } from "@/lib/algiersTime";
import { retargetUrl } from "./actions";
import { nextSeq, offlineReference, type OfflineKind, type QueuedOp } from "./plan";

// Le stockage de la file hors ligne (09/12) : IndexedDB, la mémoire du navigateur qui survit à la fermeture de l'onglet
// et du navigateur. Deux « tiroirs » : `ops` (les opérations en attente, rangées par leur identifiant) et `meta` (le numéro
// du téléphone et, pour chaque jour et chaque série, le dernier numéro de vente donné). Couche mince : la logique est dans plan.ts.
const DB_NAME = "dropzone-offline";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("ops", { keyPath: "clientId" });
      request.result.createObjectStore("meta");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Une transaction, ses opérations, et on attend qu'elle soit VRAIMENT écrite (`oncomplete`) avant de rendre la main : c'est
// à ce moment seulement que la vente est à l'abri.
async function run<T>(stores: ("ops" | "meta")[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const request = work(tx);
    tx.oncomplete = () => {
      db.close();
      resolve(request ? request.result : undefined);
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export const hasStorage = () => typeof indexedDB !== "undefined";

// Le numéro de ce téléphone, donné une fois par le serveur ; null tant qu'il n'a jamais été en ligne dans le back-office.
export async function getDevice(): Promise<number | null> {
  return (await run(["meta"], "readonly", (tx) => tx.objectStore("meta").get("device") as IDBRequest<number | undefined>)) ?? null;
}

export async function saveDevice(number: number): Promise<void> {
  await run(["meta"], "readwrite", (tx) => {
    tx.objectStore("meta").put(number, "device");
  });
}

// Le compte connecté sur ce téléphone, noté à chaque fois que le back-office le connaît (donc en ligne). Hors ligne on ne peut
// pas se connecter : c'est forcément le dernier compte vu. Sert à lier chaque vente en file à son vendeur.
export async function getUser(): Promise<number | null> {
  return (await run(["meta"], "readonly", (tx) => tx.objectStore("meta").get("user") as IDBRequest<number | undefined>)) ?? null;
}

export async function saveUser(id: number): Promise<void> {
  await run(["meta"], "readwrite", (tx) => {
    tx.objectStore("meta").put(id, "user");
  });
}

// Met une vente en file ET lui donne son numéro, dans UNE transaction : deux onglets ouverts en même temps ne peuvent pas
// recevoir le même numéro. Le numéro du jour vient du jour d'Alger de la vente.
export async function enqueue(input: { kind: OfflineKind; url: string; body: Record<string, unknown>; clientId: string; soldAt: Date; device: number; userId: number }): Promise<QueuedOp> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["ops", "meta"], "readwrite");
    const meta = tx.objectStore("meta");
    // Une série par jour et par genre : « 2026-12-09:order ».
    const counterKey = `seq:${algiersDate(input.soldAt)}:${input.kind}`;
    const read = meta.get(counterKey) as IDBRequest<number | undefined>;
    let op: QueuedOp;
    read.onsuccess = () => {
      const seq = nextSeq(read.result);
      meta.put(seq, counterKey);
      op = {
        clientId: input.clientId,
        kind: input.kind,
        url: input.url,
        body: input.body,
        soldAt: input.soldAt.toISOString(),
        device: input.device,
        userId: input.userId,
        seq,
        reference: offlineReference(input.kind, input.soldAt, input.device, seq),
      };
      tx.objectStore("ops").add(op);
    };
    tx.oncomplete = () => {
      db.close();
      resolve(op);
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}

// Met un geste en file. Pas de numéro à donner : `reference` est celui de la fiche ou de la commande concernée.
export async function enqueueAction(input: { method: string; url: string; body: Record<string, unknown>; clientId: string; soldAt: Date; userId: number; reference: string }): Promise<void> {
  const op: QueuedOp = { ...input, kind: "action", soldAt: input.soldAt.toISOString(), device: 0, seq: 0 };
  await run(["ops"], "readwrite", (tx) => {
    tx.objectStore("ops").add(op);
  });
}

// La fiche créée hors ligne a reçu son vrai numéro : les gestes qui l'attendent le prennent.
export async function retargetOps(from: number, to: number): Promise<void> {
  for (const op of await listOps()) {
    const url = retargetUrl(op.url, from, to);
    if (url !== op.url) await putOp({ ...op, url });
  }
}

export async function putOp(op: QueuedOp): Promise<void> {
  await run(["ops"], "readwrite", (tx) => {
    tx.objectStore("ops").put(op);
  });
}

// Les opérations en attente, de la plus ancienne à la plus récente (l'ordre où le stock s'est vraiment vidé).
export async function listOps(): Promise<QueuedOp[]> {
  const all = ((await run(["ops"], "readonly", (tx) => tx.objectStore("ops").getAll())) ?? []) as QueuedOp[];
  return all.sort((a, b) => a.soldAt.localeCompare(b.soldAt) || a.seq - b.seq);
}

export async function removeOp(clientId: string): Promise<void> {
  await run(["ops"], "readwrite", (tx) => {
    tx.objectStore("ops").delete(clientId);
  });
}

export async function markProblem(clientId: string, problem: string): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("ops", "readwrite");
    const store = tx.objectStore("ops");
    const read = store.get(clientId) as IDBRequest<QueuedOp | undefined>;
    read.onsuccess = () => {
      if (read.result) store.put({ ...read.result, problem });
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
  });
}
