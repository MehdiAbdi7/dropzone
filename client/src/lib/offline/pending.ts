import type { QueuedOp } from "./plan";

// Ce qu'on montre d'un enregistrement fait sans réseau et pas encore envoyé (09/12), partie sans navigateur. La file ne
// contient que ce que le formulaire a envoyé (des références, pas des noms) : les noms et les prix viennent du catalogue
// gardé pour le hors ligne.

// « store » : les ventes au magasin. Chaque onglet n'a que sa liste (10/12).
export type PendingScope = "all" | "store" | "exchange" | "delivery" | "pickup" | "repair";
type Op = Pick<QueuedOp, "url" | "body">;

export function inScope(op: Op, scope: PendingScope): boolean {
  if (scope === "all") return true;
  if (scope === "store") return op.url === "/admin/sales";
  if (scope === "exchange") return op.url === "/admin/exchanges";
  if (scope === "repair") return op.url === "/admin/repairs";
  return op.url === "/admin/orders" && op.body.fulfillment === scope;
}

export type KnownItem = { productName: string; options: Record<string, string>; price: number };

// Les articles gardés, rangés par référence. `kept` : les réponses de recherche d'appareils du catalogue gardé.
export function knownItems(kept: ({ data: (KnownItem & { reference: string })[] } | null)[]): Map<string, KnownItem> {
  return new Map(kept.flatMap((body) => body?.data ?? []).map((hit) => [hit.reference, hit]));
}

// `amount` : null quand on ne le connaît pas.
export type PendingItem = { label: string; amount: number | null };
export type PendingSummary = { title: string; client: string; items: PendingItem[]; total: { label: string; amount: number } | null };

const CREATIONS = ["/admin/sales", "/admin/exchanges", "/admin/orders", "/admin/repairs"];

type Line = { reference: string; quantity: number; unitPrice?: number };

const text = (value: unknown) => (typeof value === "string" ? value : "");
const amount = (value: unknown) => (typeof value === "number" ? value : null);
const list = <Item>(value: unknown) => (Array.isArray(value) ? (value as Item[]) : []);

function titleOf(op: Op): string {
  if (op.url === "/admin/sales") return "Vente au magasin";
  if (op.url === "/admin/exchanges") return "Échange";
  if (op.url === "/admin/repairs") return "Réparation";
  return op.body.fulfillment === "delivery" ? "Livraison" : "Réservation";
}

function articleOf(line: Line, known: Map<string, KnownItem>): PendingItem {
  const item = known.get(line.reference);
  const options = Object.values(item?.options ?? {});
  const name = item ? `${item.productName}${options.length ? ` (${options.join(", ")})` : ""}` : line.reference;
  const price = line.unitPrice ?? item?.price;
  return { label: `${line.quantity} × ${name}`, amount: price === undefined ? null : price * line.quantity };
}

export function describeOp(op: Op, known: Map<string, KnownItem>): PendingSummary {
  const { body } = op;
  // Un geste (étape, pièce, caisse) : son nom est déjà en tête de ligne, il n'y a rien à détailler.
  if (!CREATIONS.includes(op.url)) return { title: "Geste en attente", client: "", items: [], total: null };
  const base = { title: titleOf(op), client: [text(body.fullName), text(body.phone)].filter(Boolean).join(" · ") };
  // Une réparation n'a pas d'articles : l'appareil, la panne, et la main-d'œuvre quand elle est fixée.
  if (op.url === "/admin/repairs") {
    return { ...base, items: [{ label: `${text(body.deviceName)} : ${text(body.issue)}`, amount: amount(body.laborPrice) }], total: null };
  }
  const items = list<Line>(body.lines).map((line) => articleOf(line, known));
  const shipping = amount(body.shippingFee);
  if (shipping !== null) items.push({ label: "Frais de livraison", amount: shipping });
  for (const tradeIn of list<{ price?: number }>(body.tradeIns)) {
    items.push({ label: "Produit repris", amount: tradeIn.price === undefined ? null : -tradeIn.price });
  }
  const complete = items.length > 0 && items.every((item) => item.amount !== null);
  const sum = items.reduce((total, item) => total + (item.amount ?? 0), 0);
  return { ...base, items, total: complete ? { label: op.url === "/admin/exchanges" ? "Différence" : "Total", amount: sum } : null };
}
