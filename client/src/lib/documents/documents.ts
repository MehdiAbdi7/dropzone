import { CONDITION_LABELS, PAYMENT_METHOD_LABELS } from "@/config/catalog";
import { warrantyLabel } from "@/config/warranty";
import { formatDate, formatOptions, formatPrice } from "@/lib/format";
import { tradeInName, tradeInState, type ReturnedDevice } from "@/lib/tradeIn";
import type { Condition, Options, OrderStatus, OrderType, PaymentMethod } from "@/types/api";

// Ce que disent les documents du magasin (10/12) : ticket de caisse, fiche colis, bon de commande. Sans dessin : une suite
// de blocs, que draw.ts met en page. La facture A4 numérotée reste à part (features/admin/invoice).

export type Shop = { shopName: string; address: string; phones: string; instagram: string; footerNote: string; fiscalMention: string; warrantyTerms?: string };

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
  items: { name: string; options: Options; condition: Condition; quantity: number; unitPrice: number; isGift: boolean; warrantyMonths?: number | null; serialNumber?: string | null; reference?: string }[];
  shippingFee: number;
  total: number;
  paid?: number;
  // L'avance BaridiMob déjà reçue d'une réservation illimitée (12/12) : le bon la détaille et ne demande que le reste.
  advance?: number;
  method?: PaymentMethod | null;
  tradeIns?: ReturnedDevice[];
};

export type Block =
  | { kind: "title" | "center" | "text" | "bold" | "big"; text: string }
  // Le logo en haut du ticket ; `text` (le nom du magasin) est écrit à sa place si l'image manque.
  | { kind: "logo"; text: string }
  // Un code-barres (Code 128) que la douchette relit au comptoir.
  | { kind: "barcode"; text: string }
  | { kind: "row"; left: string; right: string; strong?: boolean }
  | { kind: "rule" }
  // Des cadres à signer, côte à côte, posés en bas de la page.
  | { kind: "signatures"; labels: string[] };

// `minHeightMm` : une page entière même si le texte est plus court. `zoom` : des caractères plus grands sur une grande page.
export type Doc = { fileName: string; widthMm: number; blocks: Block[]; minHeightMm?: number; zoom?: number };
export type DocKind = "ticket" | "parcel" | "orderForm" | "warranty";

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

// La mention du régime fiscal du magasin, telle qu'il l'a écrite dans les réglages. La TVA, elle, s'ajoute sur la facture.
const mention = (shop: Shop): Block[] => (shop.fiscalMention ? [line("center", shop.fiscalMention)] : []);

const client = (paper: Paper): Block[] => {
  const who = [paper.fullName, paper.phone].filter(Boolean).join(" · ");
  return who ? [line("text", `Client : ${who}`)] : [];
};

// Le ticket de caisse sur le modèle de celui du magasin (11/12) : logo, numéro et date, client, chaque article en
// quantité × prix unitaire, « Net à payer », puis le remerciement, l'adresse et Instagram. Les horaires s'écrivent dans le
// pied de page des réglages : le magasin en a de différents le vendredi.
export function ticketDoc(paper: Paper, shop: Shop): Doc {
  const taken = (paper.tradeIns ?? []).reduce((sum, tradeIn) => sum + tradeIn.price, 0);
  const method = paper.method ? PAYMENT_METHOD_LABELS[paper.method] : null;
  // Une livraison (14/12) : le ticket remplace le bon de commande. Il l'annonce, donne l'adresse, et tant que l'argent
  // n'est pas arrivé il dit ce qui reste à payer au lieu de « Net à payer ».
  const delivered = paper.type === "delivery";
  const unpaid = delivered && paper.status !== "collected";
  const place = [paper.address, paper.commune, paper.wilaya].filter(Boolean).join(", ");
  const paid = paper.paid ?? 0;
  const count = paper.items.reduce((sum, item) => sum + item.quantity, 0);
  // Ce que le client a rendu (14/12) : chaque appareil, son état, et le prix que le magasin lui en a donné.
  const returned = paper.tradeIns ?? [];
  const tradedIn: Block[] =
    returned.length === 0
      ? []
      : [
          line("bold", returned.length > 1 ? "PRODUITS REPRIS" : "PRODUIT REPRIS"),
          ...returned.flatMap((device) => [
            line("bold", tradeInName(device)),
            ...tradeInState(device.received).map((text) => line("text", text)),
            row("Prix donné au client", formatPrice(device.price)),
          ]),
          rule,
        ];
  const items = paper.items.flatMap((item) => {
    const details = [CONDITION_LABELS[item.condition], Object.keys(item.options).length ? formatOptions(item.options) : null].filter(Boolean).join(" · ");
    const warranty = warrantyLabel(item.warrantyMonths ?? null);
    return [
      line("bold", item.name),
      line("text", details),
      ...(warranty ? [line("text", warranty)] : []),
      row(`${item.quantity} × ${item.isGift ? "Offert" : formatPrice(item.unitPrice)}`, item.isGift ? "Offert" : formatPrice(item.unitPrice * item.quantity)),
      // Le code-barres de la variante (11/12), comme l'étiquette collée sur la boîte : le magasin le scanne pour retrouver
      // l'article vendu. Sa référence (« SMART0893 ») ; pas pour un cadeau.
      ...(!item.isGift && item.reference ? [{ kind: "barcode" as const, text: item.reference }, line("center", item.reference)] : []),
    ];
  });
  return {
    fileName: `ticket-${paper.reference}`,
    widthMm: 80,
    blocks: [
      { kind: "logo", text: shop.shopName },
      line("center", `Ticket N° ${paper.reference}`),
      line("center", formatDate(paper.createdAt)),
      ...(delivered ? [line("title", "LIVRAISON")] : []),
      ...client(paper),
      ...(delivered && place ? [line("text", place)] : []),
      rule,
      ...items,
      rule,
      ...tradedIn,
      line("text", `Nombre d'articles : ${count}`),
      ...shipping(paper),
      ...(unpaid
        ? [...(paid > 0 ? [row("Déjà payé", formatPrice(paid))] : []), row("À payer à la livraison", formatPrice(paper.total - paid), true)]
        : [row("Net à payer", formatPrice(paper.total), true)]),
      // Une réservation illimitée récupérée (12/12) : l'avance venue par BaridiMob, puis le reste payé ce jour-là au magasin.
      ...(paper.advance ? [row("Avance reçue par BaridiMob", formatPrice(paper.advance)), row("Reste payé au magasin", formatPrice(paper.total - paper.advance), true)] : []),
      ...(taken > 0 ? [row("Repris au client", formatPrice(taken)), row(paper.total >= taken ? "Différence payée" : "Rendu au client", formatPrice(Math.abs(paper.total - taken)), true)] : []),
      ...(method && !unpaid ? [line("text", paper.advance ? `Reste payé : ${method}` : `Payé : ${method}`)] : []),
      ...mention(shop),
      rule,
      line("center", shop.footerNote || "Merci de votre visite, à bientôt !"),
      ...[shop.shopName, shop.address, shop.phones, shop.instagram && `Instagram : ${shop.instagram}`].filter(Boolean).map((text) => line("center", text)),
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
      ...(paper.advance
        ? [row("Avance reçue par BaridiMob", formatPrice(paper.advance)), row("Reste à payer au magasin", formatPrice(paper.total - paper.advance), true)]
        : paid > 0 ? [row("Déjà payé", formatPrice(paid)), row("Reste à payer", formatPrice(paper.total - paid), true)] : [line("bold", `À payer ${place}`)]),
      ...mention(shop),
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

// L'étiquette à coller sur un article (11/12), comme celle du magasin : le nom, le prix, le code-barres de la référence
// (« SMART0893 »).
export function labelDoc(item: { name: string; details: string[]; price: number; reference: string }): Doc {
  const code = item.reference.trim();
  return {
    fileName: `etiquette-${code}`,
    widthMm: 50,
    minHeightMm: 30,
    zoom: 0.65,
    blocks: [
      line("center", [item.name, ...item.details].filter(Boolean).join(" ")),
      line("title", formatPrice(item.price)),
      { kind: "barcode", text: code },
      line("center", code),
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
      ...mention(shop),
      rule,
      line("text", `Arrêtée la présente facture à la somme de : ${invoice.totalInWords}.`),
      line("text", `Mode de paiement : ${invoice.payment}`),
      ...invoice.notes.map((text) => line("text", text)),
      ...(shop.footerNote ? [rule, line("center", shop.footerNote)] : []),
    ],
  };
}

// MODÈLE de feuille de garantie (11/12), à remplacer par celle du magasin quand on aura son texte exact : il montre qu'elle
// s'imprime à la vente, déjà remplie. Le texte des « Conditions de garantie » des réglages prend la place de l'exemple.
const WARRANTY_EXAMPLE = [
  "La garantie couvre les défauts de fabrication de l'appareil.",
  "Elle ne couvre pas les écrans (smartphones, ordinateurs portables, tablettes).",
  "La durée commence à la date d'achat écrite sur cette feuille.",
  "Pour en profiter : présenter le ticket et l'appareil, avec son numéro de série.",
].join("\n");

export function warrantyDoc(paper: Paper, shop: Shop): Doc {
  return {
    fileName: `garantie-${paper.reference}`,
    widthMm: 210,
    minHeightMm: 297,
    zoom: 1.55,
    blocks: [
      ...header(shop, "BON DE GARANTIE (modèle)", paper),
      ...client(paper),
      ...covered(paper).flatMap((item) => [
        line("bold", `${item.quantity} × ${item.name}`),
        line("text", [CONDITION_LABELS[item.condition], Object.keys(item.options).length ? formatOptions(item.options) : null, warrantyLabel(item.warrantyMonths ?? null)].filter(Boolean).join(" · ")),
        // Le numéro saisi dans la fiche de l'occasion (11/12) s'imprime tel quel ; sans lui, une ligne à remplir à la main.
        line("text", `N° de série / IMEI : ${item.serialNumber || "................................................"}`),
      ]),
      rule,
      line("bold", "Conditions de garantie"),
      line("text", shop.warrantyTerms || WARRANTY_EXAMPLE),
      rule,
      { kind: "signatures", labels: ["Signature du client", "Cachet du magasin"] },
    ],
  };
}

const covered = (paper: Pick<Paper, "items">) => paper.items.filter((item) => (item.warrantyMonths ?? 0) > 0);

export const BUILDERS = { ticket: ticketDoc, parcel: parcelDoc, orderForm: orderFormDoc, warranty: warrantyDoc } as const;

// Quel document remettre : le ticket une fois payé au magasin, et dès la commande pour une livraison (avec la fiche à poser
// sur le colis une fois confirmée avec le client). Le bon de commande reste celui d'une réservation pas encore récupérée.
// La feuille de garantie accompagne le ticket et le colis, dès qu'un article est garanti.
export function documentsFor(paper: Pick<Paper, "type" | "status"> & { items?: Paper["items"] }): DocKind[] {
  const kinds = salePapers(paper);
  // Pas avant que la livraison soit confirmée avec le client : rien n'est encore vendu.
  const handedOver = paper.status !== "pending" && (kinds.includes("ticket") || kinds.includes("parcel"));
  return handedOver && covered({ items: paper.items ?? [] }).length > 0 ? [...kinds, "warranty"] : kinds;
}

function salePapers({ type, status }: Pick<Paper, "type" | "status">): DocKind[] {
  if (type === "in_store" || type === "exchange") return status === "cancelled" || status === "returned" ? [] : ["ticket"];
  if (type === "pickup") return status === "picked_up" ? ["ticket"] : status === "reserved" ? ["orderForm"] : [];
  if (status === "pending" || status === "collected") return ["ticket"];
  return status === "confirmed" || status === "shipped" || status === "delivered" ? ["parcel", "ticket"] : [];
}
