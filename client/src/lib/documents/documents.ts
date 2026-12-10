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
  | { kind: "rule" }
  // Des cadres à signer, côte à côte, posés en bas de la page.
  | { kind: "signatures"; labels: string[] };

// `minHeightMm` : une page entière même si le texte est plus court. `zoom` : des caractères plus grands sur une grande page.
export type Doc = { fileName: string; widthMm: number; blocks: Block[]; minHeightMm?: number; zoom?: number };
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
  // 0 tant que le prix n'est pas fixé.
  total: number;
  underWarranty: boolean;
};

// Le client paie le jour où il récupère son appareil, jamais avant.
function agreedPrice(repair: Deposit): string {
  if (repair.underWarranty) return "Sous garantie d'achat : rien à payer.";
  return `Prix convenu : ${repair.total > 0 ? formatPrice(repair.total) : "................ DA"}, à payer à la récupération.`;
}

const depositRows = (repair: Deposit): [string, string][] => [
  ["Appareil", repair.deviceName],
  ["Couleur", repair.deviceColor ?? "Non précisée"],
  ["État à l'arrivée", repair.deviceState ?? "Non précisé"],
  ["Panne décrite", repair.issue],
  ["Accessoires laissés", repair.accessories ?? "Aucun"],
];

// Les conditions que le client signe. Elles informent et protègent le magasin ; elles ne remplacent pas un avis juridique.
const CONDITIONS = [
  "Le client certifie être le propriétaire de l'appareil, ou être autorisé à le faire réparer.",
  "Le client est invité à sauvegarder ses données avant le dépôt. Le magasin n'est pas responsable d'une perte de données.",
  "Le client retire sa carte SIM et sa carte mémoire. Le magasin n'en est pas responsable si elles restent dans l'appareil.",
  "Les rayures, chocs et défauts présents à l'arrivée ne peuvent pas être reprochés au magasin.",
  "Un appareil tombé dans l'eau, déjà ouvert ou réparé ailleurs peut présenter d'autres pannes, ou ne plus s'allumer, pendant le diagnostic ou la réparation.",
  "Une réparation payante n'est faite qu'après l'accord du client sur le prix, payé le jour de la récupération. Si le prix change, le magasin redemande son accord.",
  "La réparation n'est pas garantie par le magasin.",
  "Seuls les accessoires notés sur ce bon sont rendus.",
  "L'appareil est remis contre le ticket de dépôt. Sans ticket, une pièce d'identité est demandée.",
  "Le client récupère son appareil dans les 3 mois après avoir été prévenu. Passé ce délai, le magasin ne répond plus de sa conservation.",
];

// La page A4 que le magasin garde, signée par le client.
export function depositSheetDoc(repair: Deposit, shop: Shop): Doc {
  return {
    fileName: `bon-de-depot-${repair.reference}`,
    widthMm: 210,
    minHeightMm: 297,
    zoom: 1.55,
    blocks: [
      ...header(shop, "BON DE DÉPÔT", { reference: repair.reference, createdAt: repair.received }),
      line("big", repair.fullName),
      line("bold", repair.phone),
      rule,
      ...depositRows(repair).map(([label, value]) => line("text", `${label} : ${value}`)),
      line("text", `Garantie d'achat de l'appareil : ${repair.warranty}`),
      line("big", agreedPrice(repair)),
      rule,
      line("bold", "Conditions du dépôt"),
      ...CONDITIONS.map((text, index) => line("text", `${index + 1}. ${text}`)),
      rule,
      line("text", "Lu et approuvé, bon pour accord sur la réparation et son prix, le ........../........../.............."),
      { kind: "signatures", labels: ["Signature du client", "Signature et cachet du magasin"] },
    ],
  };
}

// Le ticket remis au client : c'est lui qu'il présente pour récupérer son appareil.
export function depositTicketDoc(repair: Deposit, shop: Shop): Doc {
  return {
    fileName: `ticket-depot-${repair.reference}`,
    widthMm: 80,
    blocks: [
      ...header(shop, "TICKET DE DÉPÔT", { reference: repair.reference, createdAt: repair.received }),
      line("center", "Votre numéro de suivi"),
      line("title", repair.reference),
      line("center", "Votre téléphone"),
      line("title", repair.phone),
      rule,
      line("bold", repair.deviceName),
      line("text", repair.issue),
      line("text", `Accessoires laissés : ${repair.accessories ?? "Aucun"}`),
      line("bold", agreedPrice(repair)),
      rule,
      line("bold", "Présentez ce ticket pour récupérer votre appareil."),
      line("text", "Suivez la réparation sur la page « Suivi » de notre site, avec ces deux numéros."),
      ...(shop.phones ? [line("text", `Nous appeler : ${shop.phones}`)] : []),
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
