import { CONDITION_LABELS, PAYMENT_METHOD_LABELS } from "@/config/catalog";
import type { History, HistoryOrder, HistoryRepair } from "@/features/admin/api/historyApi";
import type { Accent } from "@/features/admin/export/excelTheme";
import { formatDate, formatPrice } from "@/lib/format";
import { tradeInLine } from "@/lib/tradeIn";
import type { PaymentMethod } from "@/types/api";
import { CHANNEL_LABELS, CHANNEL_ORDER } from "./HistoryChannels";
import { discountText, productCodes, profitText, TYPE_SHORT } from "./HistoryOrders";
import { averageBasket, evolution, unfinishedSales } from "./historyStats";
import { summaryWords, type HistoryView } from "./historyView";

// Le CONTENU de la feuille de l'Historique (06/12), sans aucune mise en forme : des titres, des tableaux de textes, des
// notes. Deux sorties le lisent : la feuille imprimée (HistoryPrintSheet, en HTML) et le PDF téléchargé (historyPdf, avec
// jsPDF). Les chiffres et les colonnes sont écrits UNE fois ici : la feuille et le PDF disent toujours la même chose.

// La date complète « 05/12/2026 » d'un jour ISO.
export const fullDate = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

// Ce qui a été vendu, une ligne par article : « iPhone 15, 128 Go, Noir, Neuf scellé ×1 » (« offert » pour un cadeau). L'état
// (23/12) manque seulement dans une réponse gardée hors ligne d'avant : la ligne s'écrit alors sans lui. Le nom du client
// n'y est jamais, la référence et l'IMEI sont juste dessous : la feuille est la liste de ce qui s'est vendu (demande de Mehdi, 06/12).
export function productsText(order: HistoryOrder): string {
  const sold = order.products.map((item) => {
    const details = [item.name, ...Object.values(item.options ?? {}), ...(item.condition ? [CONDITION_LABELS[item.condition]] : [])];
    return [`${details.join(", ")} ×${item.quantity}${item.gift ? " (offert)" : ""}`, productCodes(item)].filter(Boolean).join("\n");
  });
  return [...sold, ...(order.tradeIns ?? []).map(tradeInLine)].join("\n") || "—";
}

// Le canal, avec pour une réservation sa durée : « Réservation avec avance » ou « Réservation 2 jours ».
export function channelText(order: HistoryOrder): string {
  if (order.type !== "pickup") return TYPE_SHORT[order.type];
  if (order.reservationMode === "unlimited") return "Réservation avec avance";
  return order.reservationMode === "two_days" ? "Réservation 2 jours" : "Réservation";
}

// Ce que le client a payé, moyen par moyen : « Avance BaridiMob 5 000 DA, puis + Espèces 95 000 DA » (l'avance d'une réservation
// illimitée se dit « Avance »). « Rien payé » tant qu'aucun argent n'est entré.
export function paymentText(order: HistoryOrder): string {
  if (order.payments.length === 0) return "Rien payé";
  const unlimited = order.reservationMode === "unlimited";
  return order.payments
    .map((payment, index) => {
      const label = PAYMENT_METHOD_LABELS[payment.method];
      const advance = unlimited && index === 0 && (payment.method === "baridimob" || payment.method === "ccp") ? "Avance " : "";
      return `${index > 0 ? "+ " : ""}${advance}${label} ${formatPrice(payment.amount)}`;
    })
    .join("\n");
}

// Ce que le patron peut choisir de mettre sur la feuille.
export type PrintSection = "summary" | "orders" | "days";
export const PRINT_SECTIONS: { key: PrintSection; label: string }[] = [
  { key: "summary", label: "Bilan (chiffres, canaux, moyens de paiement)" },
  { key: "orders", label: "Liste des ventes" },
  { key: "days", label: "Jour par jour (caisses)" },
];

// Un tableau : l'en-tête, les lignes, la ligne de total éventuelle. Une cellule peut tenir sur deux lignes (« \n »).
// `numeric` : les colonnes de chiffres, alignées à droite. `bold` : les colonnes en gras (la valeur d'un indicateur).
// `title` : une ligne en gras au-dessus du tableau (le catalogue : « iPhone · iPhone 15 »).
// `widths` : la largeur de chaque colonne en % de la page, pour que des tableaux qui se suivent (le catalogue) aient leurs
// colonnes pile au même endroit ; sans elle, chaque tableau se cale sur son contenu.
// `bold` : des COLONNES en gras ; `boldRows` et `shadedRows` : des LIGNES en gras ou sur fond clair (bandes et totaux du stock).
// `spans` : pour chaque ligne, sur combien de colonnes s'étale sa première case (1 par défaut ; le titre d'une partie prend
// toute la ligne, comme dans l'Excel). `dense` : un tableau à beaucoup de colonnes, écrit plus petit.
// `totalRows` : les totaux, sur fond bleu nuit. `alertColumns` : ce qu'il faut signaler (les défauts), en rouge. `accent` : bleu pour les neufs, rouge pour les occasions.
export type SheetTable = {
  title?: string;
  head: string[];
  rows: string[][];
  foot?: string[];
  numeric: number[];
  bold?: number[];
  widths?: number[];
  boldRows?: number[];
  shadedRows?: number[];
  totalRows?: number[];
  alertColumns?: number[];
  accent?: Accent;
  spans?: number[];
  dense?: boolean;
};
// Une partie de la feuille : son titre, ses tableaux, ses notes, et la phrase à écrire quand elle est vide.
export type SheetBlock = { title: string; accent?: Accent; tables: SheetTable[]; notes: string[]; empty: string | null };
export type Sheet = { title: string; subtitle: string; filters: string | null; printedAt: string; notes: string[]; blocks: SheetBlock[] };

export type SheetInput = {
  sections: PrintSection[];
  title: string;
  subtitle: string;
  filters: string | null;
  data: History;
  previous: History["totals"] | undefined;
  versus: string;
  tab: HistoryView["type"];
  // TOUTES les commandes de la période et des filtres (la liste complète demandée à l'API).
  orders: HistoryOrder[];
  // Le bénéfice seulement si le code des prix d'achat a été saisi : sinon la colonne n'existe pas.
  showProfit: boolean;
};

const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

const evolutionText = (current: number, previous: number | undefined) => {
  if (previous === undefined) return "";
  const value = evolution(current, previous);
  return value === null ? "—" : `${value > 0 ? "+" : ""}${value} %`;
};

// Les colonnes de 1 à n sont des chiffres (la première est un libellé) : le cas de presque tous les tableaux.
const numbersAfterFirst = (head: string[]) => head.map((_, index) => index).slice(1);

function summaryBlock({ data, previous, versus, tab, showProfit }: SheetInput): SheetBlock {
  const totals = data.totals;
  const words = summaryWords(tab);
  const kpis: { label: string; value: string; pick: (t: History["totals"]) => number }[] = [
    { label: "Chiffre d'affaires", value: formatPrice(totals.revenue), pick: (t) => t.revenue },
    { label: "Encaissé", value: formatPrice(totals.collected), pick: (t) => t.collected },
    ...(showProfit ? [{ label: "Bénéfice", value: formatPrice(totals.profit), pick: (t: History["totals"]) => t.profit }] : []),
    { label: words.salesTitle, value: String(totals.salesCount), pick: (t) => t.salesCount },
    { label: "Panier moyen", value: formatPrice(averageBasket(totals.revenue, totals.salesCount)), pick: (t) => averageBasket(t.revenue, t.salesCount) },
    { label: "Réductions accordées", value: formatPrice(totals.discount), pick: (t) => t.discount },
  ];
  const kpiHead = ["Indicateur", "Période", versus.replace(/^vs /, "Écart vs ")];
  const tables: SheetTable[] = [
    {
      head: kpiHead,
      rows: kpis.map((kpi) => [kpi.label, kpi.value, evolutionText(kpi.pick(totals), previous && kpi.pick(previous))]),
      numeric: [1, 2],
      bold: [1],
    },
  ];
  // Les canaux, seulement sous « Total » : sous un canal, ce tableau n'aurait qu'une ligne utile.
  if (tab === undefined) {
    const head = ["Canal", "Ventes", "Encaissé", ...(showProfit ? ["Bénéfice"] : [])];
    tables.push({
      head,
      rows: CHANNEL_ORDER.map((type) => {
        const channel = data.channels[type];
        return [CHANNEL_LABELS[type], String(channel.salesCount), formatPrice(channel.collected), ...(showProfit ? [formatPrice(channel.profit)] : [])];
      }),
      numeric: numbersAfterFirst(head),
    });
  }
  tables.push({
    head: ["Moyen de paiement", "Encaissé"],
    rows: METHODS.filter((method) => totals.byMethod[method] !== 0).map((method) => [PAYMENT_METHOD_LABELS[method], formatPrice(totals.byMethod[method])]),
    foot: ["Total", formatPrice(totals.collected)],
    numeric: [1],
  });
  const notes =
    showProfit && totals.unknownCostSales > 0 ? [`${totals.unknownCostSales} vente(s) sans prix d'achat ne sont pas comptées dans le bénéfice.`] : [];
  return { title: "Bilan", tables, notes, empty: null };
}

function repairsBlock({ data, showProfit }: SheetInput): SheetBlock {
  const sum = (pick: (repair: HistoryRepair) => number) => data.repairs.reduce((total, repair) => total + pick(repair), 0);
  const head = ["N°", "Rendue le", "Appareil", "Payé", ...(showProfit ? ["Bénéfice"] : [])];
  return {
    title: `Réparations rendues (${data.repairs.length})`,
    tables: [
      {
        head,
        rows: data.repairs.map((repair) => [
          repair.reference,
          fullDate(repair.returnedOn),
          repair.deviceName,
          formatPrice(repair.paidAmount),
          ...(showProfit ? [formatPrice(repair.profit)] : []),
        ]),
        foot: ["Total", "", "", formatPrice(sum((repair) => repair.paidAmount)), ...(showProfit ? [formatPrice(sum((repair) => repair.profit))] : [])],
        numeric: showProfit ? [3, 4] : [3],
      },
    ],
    notes: [],
    empty: data.repairs.length === 0 ? "Aucune réparation rendue sur cette période." : null,
  };
}

// Ce qui relie la liste au chiffre d'affaires du bilan (23/12), écrit seulement quand les deux totaux diffèrent.
function reconciliation({ data, tab }: SheetInput, shipping: number): string[] {
  const unfinished = unfinishedSales(data);
  const missing = unfinished.reduce((total, order) => total + articlesTotal(order), 0);
  return [
    ...(shipping > 0 ? ["Les frais de livraison ne comptent pas dans le chiffre d'affaires : comparer la colonne « Articles »."] : []),
    ...(tab === undefined && data.repairs.length > 0 ? ["Les réparations, comptées dans le chiffre d'affaires, ont leur propre liste."] : []),
    ...(unfinished.length > 0
      ? [`Le bilan compte aussi ${unfinished.length} vente(s) pas terminée(s) (avance payée, colis retourné) pour ${formatPrice(missing)} : absentes de cette liste.`]
      : []),
  ];
}

// Ce qu'une vente apporte au chiffre d'affaires : son total sans la livraison.
const articlesTotal = (order: HistoryOrder) => order.total - (order.shippingFee ?? 0);

function ordersBlock(input: SheetInput): SheetBlock {
  const { orders, showProfit } = input;
  const sum = (pick: (order: HistoryOrder) => number) => orders.reduce((total, order) => total + pick(order), 0);
  // Une commande au bénéfice inconnu rendrait la somme fausse : on écrit alors « incomplet ».
  const knownProfit = orders.every((order) => order.saleDate === null || order.profit !== null);
  const shipping = sum((order) => order.shippingFee ?? 0);
  // Sans aucune livraison payante, « Articles » et « Total » diraient la même chose : une seule colonne.
  const amounts = (articles: number, fee: number) => (shipping > 0 ? [formatPrice(articles), formatPrice(fee), formatPrice(articles + fee)] : [formatPrice(articles)]);
  const head = ["Date", "Commande", "Produit vendu", "Canal", "Paiement", ...(shipping > 0 ? ["Articles", "Livraison"] : []), "Total", ...(showProfit ? ["Bénéfice"] : []), "Réduction"];
  return {
    title: `Ventes (${orders.length})`,
    tables: [
      {
        head,
        rows: orders.map((order) => [
          fullDate(order.saleDate ?? order.businessDate),
          order.reference,
          productsText(order),
          channelText(order),
          paymentText(order),
          ...amounts(articlesTotal(order), order.shippingFee ?? 0),
          ...(showProfit ? [profitText(order)] : []),
          discountText(order.discount),
        ]),
        foot: [
          "Total",
          "",
          "",
          "",
          "",
          ...amounts(sum(articlesTotal), shipping),
          ...(showProfit ? [knownProfit ? formatPrice(sum((order) => order.profit ?? 0)) : "incomplet"] : []),
          discountText(sum((order) => order.discount)),
        ],
        numeric: head.map((_, index) => index).slice(5),
      },
    ],
    notes: reconciliation(input, shipping),
    empty: orders.length === 0 ? "Aucune vente ne correspond." : null,
  };
}

function daysBlock({ data, tab }: SheetInput): SheetBlock {
  // Les livraisons n'ont pas de caisse : seulement l'argent arrivé chaque jour.
  const delivery = tab === "delivery";
  const head = delivery ? ["Jour", "Encaissé"] : ["Jour", "Encaissé", "Fond", "Compté", "Écart"];
  return {
    title: delivery ? "Argent arrivé, jour par jour" : "Jour par jour",
    tables: [
      {
        head,
        rows: data.days.map((day) => {
          const row = [fullDate(day.date), formatPrice(day.collected)];
          if (delivery) return row;
          const cash = day.cashDay;
          return [
            ...row,
            cash ? formatPrice(cash.openingFloat) : "—",
            cash ? (cash.countedCash !== null ? formatPrice(cash.countedCash) : "pas fermée") : "—",
            cash?.gap == null ? "—" : cash.gap === 0 ? "aucun" : `${cash.gap > 0 ? "+" : ""}${formatPrice(cash.gap)}`,
          ];
        }),
        numeric: numbersAfterFirst(head),
      },
    ],
    notes: [],
    empty: data.days.length === 0 ? "Aucun mouvement sur cette période." : null,
  };
}

// Le nom du fichier PDF : « historique-decembre-2026-livraisons.pdf ». Sans accents ni espaces, pour qu'il s'ouvre et
// se range partout (téléphone, WhatsApp, ordinateur). `prefix` : « depenses » pour la feuille des Dépenses.
export function pdfFileName(parts: string[], prefix = "historique"): string {
  const words = parts
    .join(" ")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${prefix}-${words}.pdf`;
}

// La feuille entière, dans l'ordre fixe des parties (quel que soit l'ordre des cases cochées).
export function historySheet(input: SheetInput): Sheet {
  const has = (section: PrintSection) => input.sections.includes(section);
  const blocks: SheetBlock[] = [];
  if (has("summary")) blocks.push(summaryBlock(input));
  if (has("orders") && input.tab !== "repair") blocks.push(ordersBlock(input));
  // Sous le Total, les réparations suivent les ventes, s'il y en a : leur argent est dans le bilan.
  if (has("orders") && (input.tab === "repair" || (input.tab === undefined && input.data.repairs.length > 0))) blocks.push(repairsBlock(input));
  if (has("days")) blocks.push(daysBlock(input));
  return {
    title: input.title,
    subtitle: input.subtitle,
    filters: input.filters,
    printedAt: formatDate(new Date().toISOString()),
    notes: input.showProfit ? [] : ["Bénéfice non imprimé : le code des prix d'achat n'a pas été saisi."],
    blocks,
  };
}
