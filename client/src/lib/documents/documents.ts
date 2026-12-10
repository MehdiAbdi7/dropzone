import { CONDITION_LABELS, PAYMENT_METHOD_LABELS } from "@/config/catalog";
import { warrantyLabel } from "@/config/warranty";
import { formatDate, formatOptions, formatPrice } from "@/lib/format";
import type { Condition, Options, OrderStatus, OrderType, PaymentMethod } from "@/types/api";

// Ce que disent les documents du magasin (10/12) : ticket de caisse, fiche colis, bon de commande. Sans dessin : une suite
// de blocs, que draw.ts met en page. La facture A4 numérotée reste à part (features/admin/invoice).

export type Shop = { shopName: string; address: string; phones: string; footerNote: string; fiscalMention: string; vatEnabled: boolean; vatRate: number };

// Ce qu'il faut savoir d'une commande ou d'une vente pour l'imprimer.
export type Paper = {
  reference: string;
  createdAt: string;
  type: OrderType;
  status: OrderStatus;
  fullName?: string;
  phone?: string;
  address?: string | null;
  commune?: string | null;
  wilaya?: string | null;
  note?: string | null;
  items: { name: string; options: Options; condition: Condition; quantity: number; unitPrice: number; isGift: boolean; warrantyMonths?: number | null }[];
  shippingFee: number;
  total: number;
  paid?: number;
  method?: PaymentMethod | null;
  tradeIns?: { price: number }[];
};

export type Block =
  | { kind: "title" | "center" | "text" | "bold" | "big"; text: string }
  | { kind: "row"; left: string; right: string; strong?: boolean }
  | { kind: "rule" };

export type Doc = { fileName: string; widthMm: number; blocks: Block[] };
export type DocKind = "ticket" | "parcel" | "orderForm";

const line = (kind: "title" | "center" | "text" | "bold" | "big", text: string): Block => ({ kind, text });
const row = (left: string, right: string, strong = false): Block => ({ kind: "row", left, right, strong });
const rule: Block = { kind: "rule" };

const header = (shop: Shop, title: string, paper: Pick<Paper, "reference" | "createdAt">): Block[] => [
  line("title", shop.shopName),
  ...[shop.address, shop.phones].filter(Boolean).map((text) => line("center", text)),
  rule,
  line("title", title),
  line("center", `${paper.reference} · ${formatDate(paper.createdAt)}`),
  rule,
];

function articles(paper: Paper, priced: boolean): Block[] {
  return paper.items.flatMap((item) => {
    const name = `${item.quantity} × ${item.name}`;
    const details = [CONDITION_LABELS[item.condition], Object.keys(item.options).length ? formatOptions(item.options) : null].filter(Boolean).join(" · ");
    const warranty = warrantyLabel(item.warrantyMonths ?? null);
    const price = item.isGift ? "Offert" : formatPrice(item.unitPrice * item.quantity);
    return [priced ? row(name, price, true) : line("bold", name), line("text", details), ...(warranty ? [line("text", warranty)] : [])];
  });
}

const shipping = (paper: Paper): Block[] =>
  paper.type === "delivery" ? [row("Livraison", paper.shippingFee === 0 ? "Offerte" : formatPrice(paper.shippingFee))] : [];

// La TVA détaillée quand le magasin y est soumis ; sinon la mention de son régime, telle qu'il l'a écrite dans les réglages.
function tax(shop: Shop, total: number): Block[] {
  if (!shop.vatEnabled) return shop.fiscalMention ? [line("center", shop.fiscalMention)] : [];
  const excluding = Math.round(total / (1 + shop.vatRate / 100));
  return [row("Total hors taxe", formatPrice(excluding)), row(`TVA ${shop.vatRate} %`, formatPrice(total - excluding))];
}

const client = (paper: Paper): Block[] => {
  const who = [paper.fullName, paper.phone].filter(Boolean).join(" · ");
  return who ? [line("text", `Client : ${who}`)] : [];
};

export function ticketDoc(paper: Paper, shop: Shop): Doc {
  const taken = (paper.tradeIns ?? []).reduce((sum, tradeIn) => sum + tradeIn.price, 0);
  const method = paper.method ? PAYMENT_METHOD_LABELS[paper.method] : null;
  return {
    fileName: `ticket-${paper.reference}`,
    widthMm: 80,
    blocks: [
      ...header(shop, "TICKET DE CAISSE", paper),
      ...articles(paper, true),
      rule,
      ...shipping(paper),
      row("Total", formatPrice(paper.total), true),
      ...(taken > 0 ? [row("Repris au client", formatPrice(taken)), row(paper.total >= taken ? "Différence payée" : "Rendu au client", formatPrice(Math.abs(paper.total - taken)), true)] : []),
      ...tax(shop, paper.total),
      ...(method ? [line("text", `Payé : ${method}`)] : []),
      ...client(paper),
      ...(shop.footerNote ? [rule, line("center", shop.footerNote)] : []),
    ],
  };
}

export function parcelDoc(paper: Paper, shop: Shop): Doc {
  const due = paper.total - (paper.paid ?? 0);
  const place = [paper.address, paper.commune, paper.wilaya].filter(Boolean).join(", ");
  return {
    fileName: `colis-${paper.reference}`,
    widthMm: 100,
    blocks: [
      line("title", "FICHE COLIS"),
      line("center", `${paper.reference} · ${formatDate(paper.createdAt)}`),
      rule,
      line("text", "DESTINATAIRE"),
      line("big", paper.fullName ?? ""),
      line("big", paper.phone ?? ""),
      line("bold", place),
      rule,
      ...(due > 0 ? [line("title", "À ENCAISSER"), line("title", formatPrice(due))] : [line("title", "Rien à encaisser")]),
      rule,
      ...articles(paper, false),
      ...(paper.note ? [rule, line("bold", `Remarque : ${paper.note}`)] : []),
      rule,
      line("text", `Expéditeur : ${[shop.shopName, shop.address, shop.phones].filter(Boolean).join(" · ")}`),
    ],
  };
}

export function orderFormDoc(paper: Paper, shop: Shop): Doc {
  const paid = paper.paid ?? 0;
  const place = paper.type === "pickup" ? "au magasin" : "à la livraison";
  return {
    fileName: `bon-de-commande-${paper.reference}`,
    widthMm: 148,
    blocks: [
      ...header(shop, "BON DE COMMANDE", paper),
      ...client(paper),
      ...[paper.address, paper.commune, paper.wilaya].some(Boolean) ? [line("text", [paper.address, paper.commune, paper.wilaya].filter(Boolean).join(", "))] : [],
      rule,
      ...articles(paper, true),
      rule,
      ...shipping(paper),
      row("Total", formatPrice(paper.total), true),
      ...(paid > 0 ? [row("Déjà payé", formatPrice(paid)), row("Reste à payer", formatPrice(paper.total - paid), true)] : [line("bold", `À payer ${place}`)]),
      ...tax(shop, paper.total),
      rule,
      line("center", "Ce bon n'est pas une facture : la facture est remise par le magasin."),
    ],
  };
}

type Deposit = {
  reference: string;
  received: string;
  fullName: string;
  phone: string;
  deviceName: string;
  deviceColor: string | null;
  deviceState: string | null;
  issue: string;
  accessories: string | null;
  warranty: string;
};

export function repairDoc(repair: Deposit, shop: Shop): Doc {
  const rows: [string, string][] = [
    ["Client", repair.fullName],
    ["Téléphone", repair.phone],
    ["Appareil", repair.deviceName],
    ["Couleur", repair.deviceColor ?? "Non précisée"],
    ["État à l'arrivée", repair.deviceState ?? "Non précisé"],
    ["Panne décrite", repair.issue],
    ["Accessoires laissés", repair.accessories ?? "Aucun"],
    ["Garantie", repair.warranty],
  ];
  return {
    fileName: `bon-de-depot-${repair.reference}`,
    widthMm: 80,
    blocks: [
      ...header(shop, "BON DE DÉPÔT", { reference: repair.reference, createdAt: repair.received }),
      ...rows.map(([label, value]) => line("text", `${label} : ${value}`)),
      rule,
      line("text", "Présentez ce bon pour récupérer votre appareil. Le magasin n'est pas responsable des données de l'appareil : sauvegardez-les avant le dépôt."),
      line("bold", "Signature du client :"),
      // La place pour signer.
      rule,
      rule,
      rule,
    ],
  };
}

// La facture à télécharger : les mêmes informations que la feuille A4 imprimée (InvoiceSheet).
type InvoicePaper = {
  number: string;
  issuedAt: string;
  reference: string;
  legal: string[];
  customer: string[];
  lines: { name: string; detail: string; quantity: number; total: number; isGift: boolean }[];
  totals: [string, string][];
  totalInWords: string;
  payment: string;
  notes: string[];
};

export function invoiceDoc(invoice: InvoicePaper, shop: Shop): Doc {
  return {
    fileName: `facture-${invoice.number}`,
    widthMm: 210,
    blocks: [
      line("title", shop.shopName),
      ...[shop.address, shop.phones, ...invoice.legal].filter(Boolean).map((text) => line("center", text)),
      rule,
      line("title", `FACTURE ${invoice.number}`),
      line("center", `Date : ${formatDate(invoice.issuedAt)} · Commande ${invoice.reference}`),
      rule,
      ...invoice.customer.map((text) => line("text", text)),
      rule,
      ...invoice.lines.flatMap((item) => [row(`${item.quantity} × ${item.name}`, item.isGift ? "Offert" : formatPrice(item.total), true), line("text", item.detail)]),
      rule,
      ...invoice.totals.map(([label, value]) => row(label, value, label.startsWith("Total"))),
      ...(shop.vatEnabled || !shop.fiscalMention ? [] : [line("center", shop.fiscalMention)]),
      rule,
      line("text", `Arrêtée la présente facture à la somme de : ${invoice.totalInWords}.`),
      line("text", `Mode de paiement : ${invoice.payment}`),
      ...invoice.notes.map((text) => line("text", text)),
      ...(shop.footerNote ? [rule, line("center", shop.footerNote)] : []),
    ],
  };
}

export const BUILDERS = { ticket: ticketDoc, parcel: parcelDoc, orderForm: orderFormDoc } as const;

// Quel document remettre : le ticket une fois payé au magasin, le bon tant que ce n'est pas payé, et la fiche à poser sur le
// colis dès que la livraison est confirmée avec le client.
export function documentsFor({ type, status }: Pick<Paper, "type" | "status">): DocKind[] {
  if (type === "in_store" || type === "exchange") return status === "cancelled" || status === "returned" ? [] : ["ticket"];
  if (type === "pickup") return status === "picked_up" ? ["ticket"] : status === "reserved" ? ["orderForm"] : [];
  if (status === "pending") return ["orderForm"];
  return status === "confirmed" || status === "shipped" || status === "delivered" ? ["parcel", "orderForm"] : [];
}
