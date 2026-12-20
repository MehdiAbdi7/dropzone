import { localId } from "./actions";
import { matchesText } from "./catalogKeys";
import { describeOp, type KnownItem } from "./pending";
import type { QueuedOp } from "./plan";
import type { Read } from "./overlay";

// Les commandes et la caisse hors ligne (10/12) : même principe que les réparations, les gestes en attente sont appliqués
// sur ce qui a été gardé. Aperçu seulement : le serveur refait tout à l'envoi.

type Line = { id: number; unitPrice: number; quantity: number; [field: string]: unknown };
type Order = {
  id: number;
  reference: string;
  type: string;
  status: string;
  fullName: string;
  phone: string;
  total: number;
  createdAt: string;
  items?: Line[];
  shippingFee?: number;
  advanceAmount?: number | null;
  advancePaidAt?: string | null;
  payments?: { id: number; createdAt: string; amount: number; method: unknown; kind: string; note: string | null }[];
  [field: string]: unknown;
};

// Les listes gardées, d'où toutes les autres se déduisent (le serveur en rend 50 au plus).
export const ORDER_LISTS = ["", "&stage=new", "&stage=ongoing", "&status=reserved"].map((filter) => `/admin/orders?limit=50&page=1&sort=newest${filter}`);

// Les mêmes règles que le serveur (order.service.ts).
const TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["collected", "returned"],
  reserved: ["cancelled"],
};
const ONGOING = ["confirmed", "shipped", "delivered"];

const text = (value: unknown) => (typeof value === "string" ? value : "");

const orderOf = (url: string): number | null => {
  const found = /^\/admin\/orders\/(-?[0-9]+)(\/|$)/.exec(url);
  return found ? Number(found[1]) : null;
};

// Une commande prise par téléphone sans réseau : ce que le formulaire a envoyé, avec les noms et prix du catalogue gardé.
function created(op: QueuedOp, known: Map<string, KnownItem>): Order {
  const body = op.body;
  const lines = (body.lines ?? []) as { reference: string; quantity: number; unitPrice?: number }[];
  const items = lines.map((line, index) => {
    const item = known.get(line.reference);
    return {
      id: -(index + 1),
      reference: line.reference,
      name: item?.productName ?? line.reference,
      options: item?.options ?? {},
      condition: "new",
      conditionReport: null,
      unitPrice: line.unitPrice ?? item?.price ?? 0,
      listPrice: null,
      grantedByName: null,
      quantity: line.quantity,
      isGift: false,
    };
  });
  const subtotal = items.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const shippingFee = typeof body.shippingFee === "number" ? body.shippingFee : 0;
  const type = body.fulfillment === "pickup" ? "pickup" : "delivery";
  return {
    id: localId(op.clientId),
    number: 0,
    dailyNumber: 0,
    reference: op.reference,
    type,
    status: type === "pickup" ? "reserved" : "pending",
    businessDate: op.soldAt.slice(0, 10),
    pickupDate: body.pickupDate ?? null,
    pickupTime: body.pickupTime ?? null,
    reservationMode: body.reservationMode ?? null,
    advanceAmount: null,
    advancePaidAt: null,
    wilaya: body.wilaya ?? null,
    commune: body.commune ?? null,
    address: body.address ?? null,
    note: body.note ?? null,
    fullName: text(body.fullName) || "Client",
    phone: text(body.phone),
    createdAt: op.soldAt,
    offlineSyncedAt: null,
    takenById: op.userId,
    takenByName: null,
    limitationsAccepted: true,
    user: null,
    items,
    subtotal,
    shippingFee,
    total: subtotal + shippingFee,
    allowedTransitions: type === "pickup" ? TRANSITIONS.reserved : TRANSITIONS.pending,
    paid: 0,
    payments: [],
    profit: null,
    discount: 0,
    events: [],
    tradeIns: [],
    _count: { items: items.length },
  };
}

// L'argent qu'un geste fait entrer (négatif : sortir), calculé sur la commande telle qu'elle était à ce moment-là.
function moneyOf(order: Order, action: string, body: Record<string, unknown>): number {
  if (action === "collect") return order.total;
  if (action === "pickup") return order.total - (order.advancePaidAt ? (order.advanceAmount ?? 0) : 0);
  if (action === "advance-received") return order.advanceAmount ?? 0;
  if (action === "return") return -Number(body.fee ?? 0);
  return 0;
}

// Les prix négociés envoyés avec une confirmation ou un retrait.
function negotiated(order: Order, body: Record<string, unknown>): Order {
  const prices = (body.prices ?? []) as { id: number; unitPrice: number }[];
  if (prices.length === 0 || !order.items) return order;
  const items = order.items.map((line) => ({ ...line, unitPrice: prices.find((price) => price.id === line.id)?.unitPrice ?? line.unitPrice }));
  const subtotal = items.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  return { ...order, items, subtotal, total: subtotal + (order.shippingFee ?? 0) };
}

function apply(before: Order, op: QueuedOp): Order {
  const action = op.url.split("/")[4];
  const order = negotiated(before, op.body);
  const at = op.soldAt;
  const status =
    action === "status" ? text(op.body.status) : ({ collect: "collected", pickup: "picked_up", return: "returned" }[action] ?? order.status);
  const next: Order = { ...order, status, allowedTransitions: TRANSITIONS[status] ?? [] };
  if (action === "baridi-number") next.baridiSharedAt = at;
  if (action === "advance-received") next.advancePaidAt = at;
  const amount = moneyOf(order, action, op.body);
  // L'avance est toujours un virement BaridiMob.
  const method = action === "advance-received" ? (op.body.method ?? "baridimob") : op.body.method;
  if (amount !== 0) {
    next.payments = [...(order.payments ?? []), { id: localId(op.clientId), createdAt: at, amount, method, kind: action === "return" ? "return_fee" : "pickup", note: null }];
    next.paid = Number(order.paid ?? 0) + amount;
  }
  return next;
}

async function detailOf(id: number, ops: QueuedOp[], read: Read, known: Map<string, KnownItem>): Promise<Order | null> {
  const creation = ops.find((op) => op.url === "/admin/orders" && localId(op.clientId) === id);
  const base = creation ? created(creation, known) : ((await read(`/admin/orders/${id}`)) as { data: Order } | null)?.data;
  if (!base) return null;
  return ops.filter((op) => op.kind === "action" && orderOf(op.url) === id).reduce(apply, base);
}

export async function ordersView(key: string, ops: QueuedOp[], read: Read, known: Map<string, KnownItem>): Promise<unknown | null> {
  const [path, query] = key.split("?");
  const one = orderOf(path);
  if (one !== null) {
    const order = await detailOf(one, ops, read, known);
    return order ? { data: order } : null;
  }

  const lists = await Promise.all(ORDER_LISTS.map(read));
  const rows = new Map<number, Order>();
  for (const list of lists) for (const row of (list as { data: Order[] } | null)?.data ?? []) rows.set(row.id, row);
  const params = new URLSearchParams(query);
  const stage = params.get("stage");
  const status = params.get("status");
  // Les commandes nées ici ne se mêlent qu'aux listes à traiter : ailleurs elles sont déjà dans « En attente d'envoi ».
  const creations = stage || status ? ops.filter((op) => op.url === "/admin/orders").map((op) => created(op, known)) : [];
  if (rows.size === 0 && creations.length === 0 && lists.every((list) => list === null)) return null;
  const touched = new Set(ops.filter((op) => op.kind === "action").map((op) => orderOf(op.url)));
  const all = await Promise.all(
    [...creations, ...rows.values()].map(async (row) => {
      if (!touched.has(row.id)) return row;
      const detail = await detailOf(row.id, ops, read, known);
      return detail ? { ...row, status: detail.status, total: detail.total, baridiSharedAt: detail.baridiSharedAt, advancePaidAt: detail.advancePaidAt } : row;
    }),
  );
  const type = params.get("type");
  const q = params.get("q") ?? "";
  const direction = params.get("sort") === "oldest" ? 1 : -1;
  const found = all
    .filter((row) => !type || row.type === type)
    .filter((row) => !status || row.status === status)
    .filter((row) => !stage || (stage === "new" ? row.status === "pending" : ONGOING.includes(row.status)))
    .filter((row) => matchesText(q, [row.reference, row.fullName, row.phone]))
    .sort((a, b) => direction * a.createdAt.localeCompare(b.createdAt));
  const page = Number(params.get("page")) || 1;
  const limit = Number(params.get("limit")) || 20;
  return {
    data: found.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total: found.length, pages: Math.max(1, Math.ceil(found.length / limit)) },
  };
}

// ---- La caisse ----------------------------------------------------------------------------------------------------------

type Summary = {
  openingFloat: number;
  cashIn: number;
  expectedCash: number;
  byMethod: Record<string, number>;
  total: number;
  countedCash: number | null;
  entered: number | null;
  gap: number | null;
};
type Cash = {
  day: { openingFloat: number; countedCash: number | null; openedAt: string; closedAt: string | null } | null;
  summary: Summary | null;
  movements: unknown[];
  [field: string]: unknown;
};

// Ce qu'une opération en attente met dans la caisse : une vente, un échange, ou un geste qui encaisse.
async function entryOf(op: QueuedOp, ops: QueuedOp[], read: Read, known: Map<string, KnownItem>): Promise<{ amount: number; method: string; kind: string } | null> {
  if (op.url === "/admin/sales" || op.url === "/admin/exchanges") {
    const total = describeOp(op, known).total?.amount;
    return total ? { amount: total, method: text(op.body.method) || "cash", kind: op.url === "/admin/sales" ? "sale" : "exchange" } : null;
  }
  const order = orderOf(op.url);
  if (order !== null) {
    const action = op.url.split("/")[4];
    // L'argent d'une livraison encaissée n'entre pas dans le tiroir, comme sur le serveur.
    if (action !== "pickup" && action !== "return") return null;
    const before = await detailOf(order, ops.slice(0, ops.indexOf(op)), read, known);
    const amount = before ? moneyOf(negotiated(before, op.body), action, op.body) : 0;
    return amount ? { amount, method: text(op.body.method), kind: action === "return" ? "return_fee" : "pickup" } : null;
  }
  return null;
}

// `repairDue` : ce qu'un Rendu en attente fait payer, calculé par le calque des réparations.
export async function cashView(
  key: string,
  ops: QueuedOp[],
  read: Read,
  known: Map<string, KnownItem>,
  repairDue: (op: QueuedOp) => Promise<number>,
): Promise<unknown | null> {
  const kept = (await read(key)) as { data: Cash } | null;
  if (!kept) return null;
  let { day, summary } = kept.data;
  const movements = [...kept.data.movements];
  let toCount = (kept.data.toCount ?? []) as { date: string }[];
  for (const op of ops) {
    if (op.url === "/admin/cash/open" && !day) {
      const openingFloat = Number(op.body.openingFloat);
      day = { openingFloat, countedCash: null, openedAt: op.soldAt, closedAt: null };
      summary = { openingFloat, cashIn: 0, expectedCash: openingFloat, byMethod: { cash: 0 }, total: 0, countedCash: null, entered: null, gap: null };
      continue;
    }
    // Un comptage d'un jour passé ne ferme pas la caisse d'aujourd'hui.
    if (op.url === "/admin/cash/close" && op.body.date && op.body.date !== kept.data.date) {
      toCount = toCount.filter((one) => one.date !== op.body.date);
      continue;
    }
    if (!day || !summary) continue;
    if (op.url === "/admin/cash/close") {
      const countedCash = Number(op.body.countedCash);
      day = { ...day, countedCash, closedAt: day.closedAt ?? op.soldAt };
      summary = { ...summary, countedCash, entered: countedCash - summary.openingFloat, gap: countedCash - summary.expectedCash };
      continue;
    }
    const repair = /^\/admin\/repairs\/.+\/status$/.test(op.url) && op.body.status === "returned";
    const entry = repair ? { amount: await repairDue(op), method: text(op.body.method), kind: "repair" } : await entryOf(op, ops, read, known);
    if (!entry?.amount) continue;
    const inDrawer = entry.method === "cash" ? entry.amount : 0;
    summary = {
      ...summary,
      cashIn: summary.cashIn + inDrawer,
      expectedCash: summary.expectedCash + inDrawer,
      total: summary.total + entry.amount,
      byMethod: { ...summary.byMethod, [entry.method]: (summary.byMethod[entry.method] ?? 0) + entry.amount },
    };
    movements.push({ id: localId(op.clientId), createdAt: op.soldAt, ...entry, orderId: null, note: "En attente d'envoi" });
  }
  return { data: { ...kept.data, day, summary, movements, toCount } };
}
