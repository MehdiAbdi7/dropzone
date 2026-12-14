import { PAYMENT_METHOD_LABELS } from "@/config/catalog";
import type { History, HistoryOrder } from "@/features/admin/api/historyApi";
import { formatDate, formatPrice } from "@/lib/format";
import { tradeInLine } from "@/lib/tradeIn";
import type { PaymentMethod } from "@/types/api";
import { CHANNEL_LABELS, CHANNEL_ORDER } from "./HistoryChannels";
import { discountText, profitText, TYPE_SHORT } from "./HistoryOrders";
import { netProfit } from "@/features/admin/expenses/expensesView";
import { averageBasket, evolution } from "./historyStats";
import { summaryWords, type HistoryView } from "./historyView";

// Le CONTENU de la feuille de l'Historique (06/12), sans aucune mise en forme : des titres, des tableaux de textes, des
// notes. Deux sorties le lisent : la feuille imprimée (HistoryPrintSheet, en HTML) et le PDF téléchargé (historyPdf, avec
// jsPDF). Les chiffres et les colonnes sont écrits UNE fois ici : la feuille et le PDF disent toujours la même chose.

// La date complète « 05/12/2026 » d'un jour ISO.
export const fullDate = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

// Ce qui a été vendu, une ligne par article : « iPhone 15, 128 Go, Noir ×1 » (« offert » pour un cadeau). Le nom du client
// n'y est jamais : la feuille est la liste de ce qui s'est vendu (demande de Mehdi, 06/12).
export function productsText(order: HistoryOrder): string {
  const sold = order.products.map((item) => {
    const options = item.options ? Object.values(item.options).join(", ") : "";
    return `${item.name}${options ? `, ${options}` : ""} ×${item.quantity}${item.gift ? " (offert)" : ""}`;
  });
  return [...sold, ...(order.tradeIns ?? []).map(tradeInLine)].join("\n") || "—";
}

// Le canal, avec pour une réservation sa durée : « Réservation illimitée » ou « Réservation 2 jours ».
export function channelText(order: HistoryOrder): string {
  if (order.type !== "pickup") return TYPE_SHORT[order.type];
  if (order.reservationMode === "unlimited") return "Réservation illimitée";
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
      const advance = unlimited && index === 0 && payment.method === "baridimob" ? "Avance " : "";
      return `${index > 0 ? "+ " : ""}${advance}${label} ${formatPrice(payment.amount)}`;
    })
    .join("\n");
}

// Ce que le patron peut choisir de mettre sur la feuille.
export type PrintSection = "summary" | "orders" | "days" | "changes";
export const PRINT_SECTIONS: { key: PrintSection; label: string }[] = [
  { key: "summary", label: "Bilan (chiffres, canaux, moyens de paiement)" },
  { key: "orders", label: "Liste des commandes" },
  { key: "days", label: "Jour par jour (caisses)" },
  { key: "changes", label: "Modifications et suppressions" },
];

// Un tableau : l'en-tête, les lignes, la ligne de total éventuelle. Une cellule peut tenir sur deux lignes (« \n »).
// `numeric` : les colonnes de chiffres, alignées à droite. `bold` : les colonnes en gras (la valeur d'un indicateur).
// `title` : une ligne en gras au-dessus du tableau (le catalogue : « iPhone · iPhone 15 »).
// `widths` : la largeur de chaque colonne en % de la page, pour que des tableaux qui se suivent (le catalogue) aient leurs
// colonnes pile au même endroit ; sans elle, chaque tableau se cale sur son contenu.
export type SheetTable = { title?: string; head: string[]; rows: string[][]; foot?: string[]; numeric: number[]; bold?: number[]; widths?: number[] };
// Une partie de la feuille : son titre, ses tableaux, ses notes, et la phrase à écrire quand elle est vide.
export type SheetBlock = { title: string; tables: SheetTable[]; notes: string[]; empty: string | null };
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
    // Le bénéfice net (06/12) : seulement sous Total, une dépense n'ayant pas de canal.
    ...(showProfit && tab === undefined && totals.expenses
      ? [
          { label: "Charges de fonctionnement", value: formatPrice(totals.expenses!.operating), pick: (t: History["totals"]) => t.expenses!.operating },
          { label: "Bénéfice net", value: formatPrice(netProfit(totals.profit, totals.expenses!.operating)), pick: (t: History["totals"]) => netProfit(t.profit, t.expenses!.operating) },
        ]
      : []),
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
        numeric: showProfit ? [3, 4] : [3],
      },
    ],
    notes: [],
    empty: data.repairs.length === 0 ? "Aucune réparation rendue sur cette période." : null,
  };
}

function ordersBlock({ orders, showProfit }: SheetInput): SheetBlock {
  const sum = (pick: (order: HistoryOrder) => number) => orders.reduce((total, order) => total + pick(order), 0);
  // Une commande au bénéfice inconnu rendrait la somme fausse : on écrit alors « incomplet ».
  const knownProfit = orders.every((order) => order.saleDate === null || order.profit !== null);
  const head = ["Date", "Commande", "Produit vendu", "Canal", "Paiement", "Total", ...(showProfit ? ["Bénéfice"] : []), "Réduction"];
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
          formatPrice(order.total),
          ...(showProfit ? [profitText(order)] : []),
          discountText(order.discount),
        ]),
        foot: [
          "Total",
          "",
          "",
          "",
          "",
          formatPrice(sum((order) => order.total)),
          ...(showProfit ? [knownProfit ? formatPrice(sum((order) => order.profit ?? 0)) : "incomplet"] : []),
          discountText(sum((order) => order.discount)),
        ],
        numeric: head.map((_, index) => index).slice(5),
      },
    ],
    notes: [],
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

function changesBlock({ data }: SheetInput): SheetBlock {
  return {
    title: "Modifications et suppressions",
    tables: [
      {
        head: ["Quand", "Qui", "Quoi"],
        rows: data.changes.map((change) => [
          formatDate(change.createdAt),
          change.userName ?? "—",
          `${change.kind === "deleted" ? "Supprimée" : "Modifiée"} ${change.repairNumber !== null ? `réparation ${change.reference ?? `R-${change.repairNumber}`}` : `commande ${change.reference ?? `n° ${change.orderNumber}`}`} : ${change.summary}`,
        ]),
        numeric: [],
      },
    ],
    notes: [],
    empty: data.changes.length === 0 ? "Aucune modification sur cette période." : null,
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
  if (has("orders")) blocks.push(input.tab === "repair" ? repairsBlock(input) : ordersBlock(input));
  if (has("days")) blocks.push(daysBlock(input));
  if (has("changes")) blocks.push(changesBlock(input));
  return {
    title: input.title,
    subtitle: input.subtitle,
    filters: input.filters,
    printedAt: formatDate(new Date().toISOString()),
    notes: input.showProfit ? [] : ["Bénéfice non imprimé : le code des prix d'achat n'a pas été saisi."],
    blocks,
  };
}
