import { algiersDate } from "@/lib/algiersTime";
import { localId } from "./actions";
import { matchesText } from "./catalogKeys";
import { cashView, ordersView } from "./overlayOrders";
import type { KnownItem } from "./pending";
import type { QueuedOp } from "./plan";

// Ce que l'écran montre hors ligne (10/12) : la dernière fiche vue, avec les gestes en attente appliqués par-dessus. Les
// écrans ne changent pas : ils relisent comme d'habitude. Le serveur reste le seul à décider ; ceci n'est qu'un aperçu,
// refait à chaque lecture et oublié dès que les gestes sont partis. Sans navigateur : `read` rend une réponse gardée.
export type Read = (key: string) => Promise<unknown | null>;

type Line = { id: number; partId: number; name: string; quantity: number; unitCost: number; unitPrice: number; consumed: boolean };
type Part = { id: number; name: string; purchasePrice: number; salePrice: number };
type Repair = {
  id: number;
  reference: string;
  status: string;
  fullName: string;
  phone: string;
  deviceName: string;
  underWarranty: boolean;
  laborPrice: number | null;
  parts: Line[];
  events: { status: string; createdAt: string; userId: number | null }[];
  nextStatuses: string[];
  [field: string]: unknown;
};

const text = (value: unknown) => (typeof value === "string" ? value : "");

// La même règle que le serveur (repairRules.ts).
function nextStatuses(status: string, underWarranty: boolean): string[] {
  if (status === "received") return underWarranty ? ["in_repair"] : ["quote", "in_repair"];
  if (status === "quote") return ["in_repair", "to_return"];
  if (status === "in_repair") return ["ready"];
  return status === "ready" || status === "to_return" ? ["returned"] : [];
}

// Les chiffres que le serveur calcule à chaque lecture, refaits après les gestes.
function finish(repair: Repair): Repair {
  const refused = repair.status === "to_return" || repair.events.some((event) => event.status === "to_return");
  const lines = repair.parts.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const total = refused ? (repair.laborPrice ?? 0) : (repair.laborPrice ?? 0) + lines;
  return {
    ...repair,
    refused,
    total,
    partsCount: repair.parts.length,
    amountDue: repair.status === "returned" || repair.underWarranty ? 0 : total,
    nextStatuses: nextStatuses(repair.status, repair.underWarranty),
  };
}

// Une fiche créée sans réseau : ce que le formulaire a envoyé.
function created(op: QueuedOp): Repair {
  const body = op.body;
  return finish({
    id: localId(op.clientId),
    number: 0,
    reference: op.reference,
    status: "received",
    fullName: text(body.fullName) || "Client",
    phone: text(body.phone),
    deviceName: text(body.deviceName),
    deviceColor: body.deviceColor ?? null,
    deviceState: body.deviceState ?? null,
    issue: text(body.issue),
    accessories: body.accessories ?? null,
    laborPrice: typeof body.laborPrice === "number" ? body.laborPrice : null,
    note: null,
    // La garantie se décide sur le serveur, à l'envoi.
    underWarranty: false,
    warrantyEndsAt: null,
    warrantyForcedOff: Boolean(body.forceOutOfWarranty),
    originOrderNumber: null,
    originOrderReference: null,
    replacementOrderNumber: null,
    replacementOrderReference: null,
    origin: null,
    paidAmount: null,
    payMethod: null,
    returnedOn: null,
    partsCost: null,
    createdAt: op.soldAt,
    offlineSyncedAt: null,
    parts: [],
    events: [{ status: "received", createdAt: op.soldAt, userId: op.userId }],
    nextStatuses: [],
  });
}

function apply(repair: Repair, op: QueuedOp, parts: Part[]): Repair {
  const [, , , , section, lineId] = op.url.split("/");
  const body = op.body;
  if (section === "status") {
    const status = text(body.status);
    const next: Repair = { ...repair, status, events: [...repair.events, { status, createdAt: op.soldAt, userId: op.userId }] };
    if (status === "in_repair") next.parts = next.parts.map((line) => ({ ...line, consumed: true }));
    if (status === "to_return") {
      next.parts = next.parts.map((line) => ({ ...line, consumed: false }));
      next.laborPrice = null;
    }
    if (status === "returned") {
      const before = finish(repair);
      Object.assign(next, { paidAmount: before.amountDue, payMethod: body.method ?? null, returnedOn: algiersDate(new Date(op.soldAt)) });
    }
    return next;
  }
  if (section === "parts") {
    if (op.method === "DELETE") return { ...repair, parts: repair.parts.filter((line) => line.id !== Number(lineId)) };
    if (op.method === "PATCH") return { ...repair, parts: repair.parts.map((line) => (line.id === Number(lineId) ? { ...line, quantity: Number(body.quantity) } : line)) };
    const part = parts.find((one) => one.id === body.partId);
    const line: Line = {
      id: localId(op.clientId),
      partId: Number(body.partId),
      name: part?.name ?? "Pièce",
      quantity: Number(body.quantity),
      unitCost: part?.purchasePrice ?? 0,
      unitPrice: part?.salePrice ?? 0,
      consumed: repair.status === "in_repair",
    };
    return { ...repair, parts: [...repair.parts, line] };
  }
  // La fiche modifiée : comme sur le serveur, un autre prix pendant la réparation redemande l'accord du client.
  const changedPrice = body.laborPrice !== undefined && body.laborPrice !== repair.laborPrice;
  const status = changedPrice && repair.status === "in_repair" && !repair.underWarranty ? "quote" : repair.status;
  return { ...repair, ...body, status };
}

const repairOf = (url: string): number | null => {
  const found = /^\/admin\/repairs\/(-?[0-9]+)(\/|$)/.exec(url);
  return found ? Number(found[1]) : null;
};

async function repairsView(key: string, ops: QueuedOp[], read: Read): Promise<unknown | null> {
  const [path, query] = key.split("?");
  const params = new URLSearchParams(query);
  const creations = ops.filter((op) => op.kind === "repair").map(created);
  const parts = (((await read("/admin/parts")) as { data?: Part[] } | null)?.data ?? []) as Part[];
  const detail = async (id: number): Promise<Repair | null> => {
    const base = creations.find((repair) => repair.id === id) ?? ((await read(`/admin/repairs/${id}`)) as { data: Repair } | null)?.data;
    if (!base) return null;
    return ops.filter((op) => op.kind === "action" && repairOf(op.url) === id).reduce((repair, op) => finish(apply(repair, op, parts)), base);
  };

  const one = repairOf(path);
  if (one !== null) {
    const repair = await detail(one);
    return repair ? { data: repair } : null;
  }

  const lists = await Promise.all(["new", "ongoing", "today"].map((stage) => read(`/admin/repairs?stage=${stage}`)));
  const kept = lists.flatMap((list) => (list as { data: Repair[] } | null)?.data ?? []);
  if (kept.length === 0 && creations.length === 0 && lists.every((list) => list === null)) return null;
  const touched = new Set(ops.filter((op) => op.kind === "action").map((op) => repairOf(op.url)));
  // Les fiches nées ici d'abord (les plus récentes), puis celles du serveur dans leur ordre.
  const rows = await Promise.all(
    [...[...creations].reverse(), ...kept].map(async (row) => (touched.has(row.id) || row.id < 0 ? ((await detail(row.id)) ?? row) : row)),
  );
  const inStage = (stage: string, status: string) =>
    stage === "new" ? status === "received" : stage === "ongoing" ? status !== "received" && status !== "returned" : stage === "open" ? status !== "returned" : status === stage;
  // Rendues aujourd'hui (la « Liste des réparations », 30/12) : la liste gardée peut dater d'hier, on regarde donc le jour.
  const today = algiersDate(new Date());
  const returnedToday = rows.filter((row) => row.status === "returned" && text(row.returnedOn).slice(0, 10) === today);

  if (path === "/admin/repairs/counts") {
    const names = ["open", "new", "ongoing", "received", "quote", "in_repair", "ready", "to_return", "returned"];
    return { data: Object.fromEntries(names.map((name) => [name, rows.filter((row) => inStage(name, row.status)).length])) };
  }
  const stage = params.get("stage") ?? "open";
  // Jamais gardée et rien rendu ici : on ne sait pas, plutôt que d'annoncer « rien aujourd'hui ».
  if (stage === "today") return lists[2] === null && returnedToday.length === 0 ? null : { data: returnedToday };
  const q = params.get("q") ?? "";
  return { data: rows.filter((row) => inStage(stage, row.status) && matchesText(q, [row.reference, row.fullName, row.deviceName, row.phone])) };
}

// La réponse à montrer pour cette lecture : `null` si rien n'est gardé ni en attente.
// `known` : les articles du catalogue gardé, pour nommer et chiffrer ce qui a été saisi hors ligne.
export async function viewWithPending(key: string, all: QueuedOp[], read: Read, known: Map<string, KnownItem> = new Map()): Promise<unknown | null> {
  const ops = all.filter((op) => !op.problem);
  const view = await pendingView(key, ops, read, known);
  return view ?? read(key);
}

async function pendingView(key: string, ops: QueuedOp[], read: Read, known: Map<string, KnownItem>): Promise<unknown | null> {
  // Les listes de commandes se refont hors ligne même sans rien en attente : le serveur les découpe de cent façons.
  if (key.startsWith("/admin/orders")) {
    const exact = ops.length === 0 ? await read(key) : null;
    return exact ?? ordersView(key, ops, read, known);
  }
  // Les réparations de même : « toutes celles en cours » se déduit des deux colonnes gardées.
  if (key.startsWith("/admin/repairs")) {
    const exact = ops.length === 0 && !key.includes("stage=today") ? await read(key) : null;
    return exact ?? repairsView(key, ops, read);
  }
  if (ops.length === 0) return null;
  if (key !== "/admin/cash/today") return null;
  return cashView(key, ops, read, known, async (op) => {
    const before = (await repairsView(`/admin/repairs/${repairOf(op.url)}`, ops.slice(0, ops.indexOf(op)), read)) as { data: { amountDue: number } } | null;
    return before?.data.amountDue ?? 0;
  });
}
