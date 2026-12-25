import { CONDITION_LABELS } from "@/config/catalog";
import type { HistoryOrder, HistoryRepair } from "@/features/admin/api/historyApi";
import type { SoldItem } from "@/features/admin/api/statisticsApi";
import { brandOf, keysIn, optionKeys, seriesOf } from "@/features/admin/catalog/export/stockExport";
import { STATE_FIELDS } from "@/features/admin/catalog/export/stockTables";
import type { Accent } from "@/features/admin/export/excelTheme";
import { CHANNEL_LABELS } from "@/features/admin/history/HistoryChannels";
import { channelText, paymentText } from "@/features/admin/history/historySheet";
import { formatPrice } from "@/lib/format";
import { tradeInLine } from "@/lib/tradeIn";

// Le CONTENU de l'Excel des ventes (25/12, demande de Mehdi), sans dessin ni fichier : un bilan, une ligne par article vendu avec
// le client, la date, la fiche de l'appareil et les prix, les occasions et les neufs chacun dans leur page ; les réparations
// rendues ; puis la fiche technique de chaque produit vendu. salesExcel.ts lui donne ses couleurs. Le bénéfice n'y est que si on
// l'a demandé.

export type SalesInput = {
  // « Décembre 2026 », puis ce que l'écran montrait : « Livraisons · recherche « Karim » ».
  period: string;
  choices: string;
  orders: HistoryOrder[];
  items: SoldItem[];
  repairs: HistoryRepair[];
  withProfit: boolean;
};

// Un texte, une date, un nombre d'articles ou un montant en dinars.
export type Kind = "text" | "date" | "count" | "money";
export type Value = string | number | Date | null;
// `alert` : à signaler en rouge (un défaut), sauf « Aucun » ; `badge` : une pastille de la couleur de la page ; `gain` : un
// bénéfice, vert ou rouge ; `strong` : en gras.
export type Tone = "alert" | "badge" | "gain" | "strong";
export type SalesColumn = { group: string; head: string; width: number; kind: Kind; tone?: Tone };
export type SalesPage = { name: string; accent: Accent; headline: string; columns: SalesColumn[]; rows: Value[][]; total: Value[] | null; notes: string[] };

// Une ligne du bilan : un type de vente, un canal ou un produit.
export type Share = { label: string; units: number; revenue: number; profit: number | null };
export type Overview = { sales: number; units: number; revenue: number; profit: number | null; kinds: Share[]; channels: Share[]; best: Share[]; notes: string[] };
export type SalesDocument = { period: string; choices: string; overview: Overview; pages: SalesPage[] };

export const NONE = ["Aucun", "Aucune"];

// `keep` : la colonne reste même quand personne ne la remplit ; `total` : elle s'additionne en bas.
type Field<T> = Omit<SalesColumn, "group"> & { value: (line: T) => Value; total?: boolean; keep?: boolean };
type Extra<T> = Partial<Pick<Field<T>, "kind" | "tone" | "total" | "keep">>;
const field = <T>(head: string, width: number, value: Field<T>["value"], extra: Extra<T> = {}): Field<T> => ({ head, width, value, kind: "text", ...extra });
const day = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);
const sumOf = <T>(lines: T[], value: (line: T) => number) => lines.reduce((sum, line) => sum + value(line), 0);
const plural = (value: number, word: string) => `${value} ${word}${value > 1 ? "s" : ""}`;

// Une page : les colonnes rangées par groupe (« Client », « Appareil »…), celles que personne ne remplit retirées.
function page<T>(base: Pick<SalesPage, "name" | "accent" | "headline"> & { notes?: string[] }, groups: [string, Field<T>[]][], lines: T[]): SalesPage {
  const kept = groups.flatMap(([group, fields]) =>
    fields.filter((one) => one.keep || one.total || lines.some((line) => one.value(line) !== null)).map((one) => ({ ...one, group })),
  );
  return {
    ...base,
    notes: base.notes ?? [],
    columns: kept.map(({ group, head, width, kind, tone }) => ({ group, head, width, kind, tone })),
    rows: lines.map((line) => kept.map((one) => one.value(line))),
    total: kept.some((one) => one.total) ? kept.map((one, index) => (index === 0 ? "TOTAL" : one.total ? sumOf(lines, (line) => Number(one.value(line) ?? 0)) : null)) : null,
  };
}

// `basket` : tous les articles de la vente, ceux de l'autre tableau compris.
type Sold = { order: HistoryOrder; item: SoldItem; first: boolean; basket: SoldItem[] };

// Une occasion sans défaut ni pièce changée le dit : une case vide laisserait croire à un oubli.
const NOTHING: Record<string, string> = { "Pièces changées": "Aucune", "Défauts visibles": "Aucun", Limitations: "Aucune" };

const costOf = (item: SoldItem) => (item.unitCost === null ? null : item.unitCost * item.quantity);
const revenueOf = (item: SoldItem) => item.unitPrice * item.quantity;
const gainOf = (item: SoldItem) => (item.unitCost === null ? null : (item.unitPrice - item.unitCost) * item.quantity);
const modelName = (item: SoldItem) => (item.isGift ? `${item.name} (offert)` : item.name);

// Le client paie toute la vente d'un coup : « Espèces 155 000 DA » à côté d'un iPhone à 150 000 DA paraissait faux quand les
// câbles étaient dans l'autre tableau (25/12, retour de Mehdi). Le paiement dit donc ce qu'il couvre…
function paidText({ order, basket }: Sold): string {
  const units = sumOf(basket, (item) => item.quantity);
  return order.payments.length > 0 && units > 1 ? `${paymentText(order)}\n(toute la vente, ${plural(units, "article")})` : paymentText(order);
}

// … et l'addition s'écrit en entier dès qu'il y a autre chose que l'article de la ligne.
function sumText({ order, basket }: Sold): string | null {
  const tradeIns = sumOf(order.tradeIns ?? [], (device) => device.price);
  const shipping = order.shippingFee ?? 0;
  if (basket.length === 1 && !tradeIns && !shipping) return null;
  return [
    ...basket.map((item, index) => `${index > 0 ? "+ " : ""}${item.quantity > 1 ? `${item.quantity} × ` : ""}${modelName(item)} : ${formatPrice(revenueOf(item))}`),
    ...(shipping ? [`+ Livraison : ${formatPrice(shipping)}`] : []),
    ...(tradeIns ? [`− Reprise : ${formatPrice(tradeIns)}`] : []),
    `= ${formatPrice(sumOf(basket, revenueOf) + shipping - tradeIns)}`,
  ].join("\n");
}

function salesPage(name: string, accent: Accent, lines: Sold[], withProfit: boolean): SalesPage {
  const used = accent === "refurbished";
  const unknown = lines.filter(({ item }) => item.unitCost === null).length;
  // La première ligne de chaque vente DANS cette page : le paiement s'y écrit, même si la vente a aussi des articles dans l'autre.
  const heads = new Set(lines.filter((line, index) => lines[index - 1]?.order.id !== line.order.id));
  const money = { kind: "money" as const };
  return page<Sold>(
    {
      name,
      accent,
      headline: `${plural(sumOf(lines, ({ item }) => item.quantity), "article")} · ${formatPrice(sumOf(lines, ({ item }) => revenueOf(item)))}`,
      notes: [
        ...(lines.length === 0 ? ["Aucune vente sur cette période."] : []),
        ...(withProfit && unknown > 0 ? [`${plural(unknown, "ligne")} sans prix d'achat : leur bénéfice n'est pas compté.`] : []),
      ],
    },
    [
      [
        "Vente et client",
        [
          field("Date", 12, ({ order }) => day(order.saleDate ?? order.businessDate), { kind: "date" }),
          field("Client", 23, ({ order }) => order.fullName || null, { tone: "strong" }),
          field("Téléphone", 16, ({ order }) => order.phone || null),
          field("N° de vente", 13, ({ order }) => order.reference || String(order.number)),
          field("Canal", 14, ({ order }) => channelText(order)),
          field("Wilaya", 15, ({ order }) => order.wilaya ?? null),
          field("Commune", 15, ({ order }) => order.commune ?? null),
        ],
      ],
      [
        "Produit",
        [
          field("Produit", 30, ({ item }) => modelName(item), { tone: "strong" }),
          field("État", 13, ({ item }) => CONDITION_LABELS[item.condition], { tone: "badge" }),
          ...optionKeys(lines.map(({ item }) => ({ variant: { options: item.options ?? {} } }))).map((key) => field<Sold>(key, Math.max(12, key.length + 3), ({ item }) => item.options?.[key] ?? null)),
          field("Catégorie", 15, ({ item }) => item.product?.category.name ?? null),
          field("Marque", 13, ({ item }) => (item.product?.brand ? brandOf({ ...item.product, variants: [] }) : null)),
          field("Série", 15, ({ item }) => (item.product?.series || item.product?.maker ? seriesOf({ ...item.product, variants: [] }) : null)),
          field("Référence", 16, ({ item }) => item.reference),
          field("Pays d'origine", 13, ({ item }) => item.variant?.origin ?? null),
          field("Garantie", 11, ({ item }) => (item.warrantyMonths === null ? null : `${item.warrantyMonths} mois`)),
        ],
      ],
      [
        used ? "Fiche de l'occasion" : "Appareil",
        [
          ...STATE_FIELDS.map((one) =>
            field<Sold>(one.head, Math.max(one.width + 3, one.head in NOTHING ? 25 : 0), ({ item }) => (item.variant ? (one.value(item.variant) ?? (used ? (NOTHING[one.head] ?? null) : null)) : null), {
              keep: used,
              tone: one.head in NOTHING ? "alert" : one.head === "Note" ? "strong" : undefined,
            }),
          ),
          // Ce que la vente a recopié, quand la fiche a été supprimée depuis.
          field("État à la vente", 28, ({ item }) => (item.variant ? null : item.conditionReport)),
        ],
      ],
      [
        "Prix",
        [
          field("Quantité", 11, ({ item }) => item.quantity, { kind: "count", total: true }),
          // Seulement après une remise : ailleurs, il répétait le prix de vente.
          field("Prix avant remise", 18, ({ item }) => (item.listPrice !== null && item.listPrice > item.unitPrice ? item.listPrice : null), money),
          field("Prix de vente", 15, ({ item }) => item.unitPrice, { ...money, tone: "strong" }),
          field("Total", 16, ({ item }) => revenueOf(item), { ...money, tone: "strong", total: true }),
          ...(withProfit
            ? [field<Sold>("Prix d'achat", 16, ({ item }) => costOf(item), { ...money, total: true }), field<Sold>("Bénéfice", 16, ({ item }) => gainOf(item), { ...money, tone: "gain", total: true })]
            : []),
          // Les frais valent pour toute la vente : une seule fois, sur son premier article, sinon le total les compterait deux fois.
          ...(lines.some(({ order, first }) => first && order.shippingFee) ? [field<Sold>("Frais de livraison", 15, ({ order, first }) => (first && order.shippingFee ? order.shippingFee : null), { ...money, total: true })] : []),
        ],
      ],
      [
        "Règlement",
        [
          field("Paiement", 30, (line) => (heads.has(line) ? paidText(line) : null)),
          field("Détail de la vente", 44, (line) => (heads.has(line) ? sumText(line) : null)),
          field("Repris au client", 44, (line) => (heads.has(line) && line.order.tradeIns?.length ? line.order.tradeIns.map((device) => tradeInLine(device).replace(/^Repris : /, "")).join("\n") : null)),
        ],
      ],
    ],
    lines,
  );
}

const repairsPage = (repairs: HistoryRepair[], withProfit: boolean): SalesPage =>
  page<HistoryRepair>(
    { name: "Réparations", accent: "neutral", headline: `${plural(repairs.length, "réparation")} · ${formatPrice(sumOf(repairs, (repair) => repair.paidAmount))}` },
    [
      [
        "Réparation et client",
        [
          field("Date", 12, (repair) => day(repair.returnedOn), { kind: "date" }),
          field("Client", 21, (repair) => repair.fullName || null, { tone: "strong" }),
          field("Téléphone", 15, (repair) => repair.phone || null),
          field("N° de réparation", 17, (repair) => repair.reference || String(repair.number)),
          field("Appareil", 30, (repair) => repair.deviceName, { tone: "strong" }),
          field("Garantie", 16, (repair) => (repair.underWarranty ? "Sous garantie" : null)),
        ],
      ],
      [
        "Prix",
        [
          field("Payé", 16, (repair) => repair.paidAmount, { kind: "money", tone: "strong", total: true }),
          ...(withProfit
            ? [
                field<HistoryRepair>("Coût des pièces", 16, (repair) => repair.partsCost, { kind: "money", total: true }),
                field<HistoryRepair>("Bénéfice", 16, (repair) => repair.profit, { kind: "money", tone: "gain", total: true }),
              ]
            : []),
        ],
      ],
    ],
    repairs,
  );

// La fiche technique (écran, processeur, appareil photo…) : une ligne par produit, pas par vente, sinon elle se répéterait.
function specsPages(items: SoldItem[]): SalesPage[] {
  const products = [...new Map(items.flatMap(({ product }) => (product && Object.keys(product.specs ?? {}).length > 0 ? [[product.id, product] as const] : []))).values()];
  if (products.length === 0) return [];
  type Product = (typeof products)[number];
  return [
    page<Product>(
      { name: "Fiches techniques", accent: "neutral", headline: plural(products.length, "produit") },
      [
        [
          "Produit",
          [
            field("Produit", 30, (product) => product.name, { tone: "strong" }),
            field("Catégorie", 15, (product) => product.category.name),
            field("Marque", 13, (product) => product.brand?.name ?? null),
          ],
        ],
        ["Caractéristiques", keysIn(products.map((product) => product.specs ?? {}), []).map((key) => field<Product>(key, 26, (product) => product.specs?.[key] ?? null))],
      ],
      products,
    ),
  ];
}

const BEST = 10;

// Le bilan : les chiffres clés, puis où et quoi on a vendu. Sans la case, `profit` reste null partout.
function overviewOf(lines: Sold[], repairs: HistoryRepair[], withProfit: boolean): Overview {
  const share = (label: string, part: Sold[]): Share => ({
    label,
    units: sumOf(part, ({ item }) => item.quantity),
    revenue: sumOf(part, ({ item }) => revenueOf(item)),
    profit: withProfit ? sumOf(part, ({ item }) => gainOf(item) ?? 0) : null,
  });
  const grouped = (key: (line: Sold) => string) =>
    [...new Set(lines.map(key))].map((label) => share(label, lines.filter((line) => key(line) === label))).toSorted((a, b) => b.revenue - a.revenue);
  const repaired: Share[] =
    repairs.length > 0
      ? [{ label: "Réparations", units: repairs.length, revenue: sumOf(repairs, (repair) => repair.paidAmount), profit: withProfit ? sumOf(repairs, (repair) => repair.profit) : null }]
      : [];
  const kinds = [...([["Occasions", "refurbished"], ["Neufs", "new"]] as const).map(([label, condition]) => share(label, lines.filter(({ item }) => item.condition === condition))).filter(({ units }) => units > 0), ...repaired];
  const unknown = lines.filter(({ item }) => item.unitCost === null).length;
  return {
    sales: new Set(lines.map(({ order }) => order.id)).size,
    units: sumOf(lines, ({ item }) => item.quantity),
    revenue: sumOf(kinds, ({ revenue }) => revenue),
    profit: withProfit ? sumOf(kinds, ({ profit }) => profit ?? 0) : null,
    kinds,
    channels: [...grouped(({ order }) => CHANNEL_LABELS[order.type]), ...repaired],
    best: grouped(({ item }) => item.name).slice(0, BEST),
    notes: [
      ...(kinds.length === 0 ? ["Aucune vente sur cette période."] : []),
      ...(withProfit ? ["Bénéfice : prix de vente moins prix d'achat. Les frais des colis retournés et les reprises démontées n'y sont pas."] : []),
      ...(withProfit && unknown > 0 ? [`${plural(unknown, "ligne")} sans prix d'achat : leur bénéfice n'est pas compté.`] : []),
    ],
  };
}

// Les articles des ventes montrées à l'écran, dans leur ordre.
export function soldLines(orders: HistoryOrder[], items: SoldItem[]): Sold[] {
  const byOrder = new Map<number, SoldItem[]>();
  for (const item of items) byOrder.set(item.orderId, [...(byOrder.get(item.orderId) ?? []), item]);
  return orders.flatMap((order) => (byOrder.get(order.id) ?? []).map((item, index, basket) => ({ order, item, first: index === 0, basket })));
}

export function salesDocument({ period, choices, orders, items, repairs, withProfit }: SalesInput): SalesDocument {
  const lines = soldLines(orders, items);
  const of = (condition: SoldItem["condition"]) => lines.filter(({ item }) => item.condition === condition);
  return {
    period,
    choices,
    overview: overviewOf(lines, repairs, withProfit),
    pages: [
      ...(of("refurbished").length > 0 ? [salesPage("Occasions", "refurbished", of("refurbished"), withProfit)] : []),
      ...(of("new").length > 0 ? [salesPage("Neufs", "new", of("new"), withProfit)] : []),
      ...(repairs.length > 0 ? [repairsPage(repairs, withProfit)] : []),
      ...specsPages(lines.map(({ item }) => item)),
    ],
  };
}
