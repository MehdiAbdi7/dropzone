import type { SheetProduct, SheetVariant } from "@/features/admin/api/catalogSheetApi";
import type { Accent } from "@/features/admin/export/excelTheme";
import {
  arrange,
  brandOf,
  conditionText,
  exportLines,
  exportTitle,
  filtersText,
  LEVEL_LABELS,
  linesOfGroup,
  linesOfSection,
  optionKeys,
  seriesOf,
  totalsOf,
  type Filters,
  type Group,
  type Line,
  type SortBy,
} from "./stockExport";

// Les tableaux de l'export du stock (16/12), une seule fois pour les deux fichiers : l'Excel (stockExcel.ts) et le PDF
// (stockSheet.ts) dessinent CES tableaux, chacun à sa façon. Ils ont donc toujours les mêmes pages, les mêmes colonnes dans
// le même ordre, les mêmes lignes et les mêmes totaux ; seul le support change (l'Excel se modifie, le PDF non).
//
// Une page (un onglet de l'Excel, une partie du PDF) : le résumé, puis une page par paquet, les neufs avant les occasions.
// Dans la page d'un paquet, un seul tableau : la bande de chaque partie (« iPhone 15 »), ses lignes, son sous-total, et le
// total du paquet pour finir.

// Un montant en dinars, un nombre d'appareils, ou un texte (qui peut tenir sur plusieurs lignes avec « \n »).
export type Kind = "text" | "money" | "count";
export type Column = { head: string; width: number; kind: Kind };
export type Value = string | number | null;
// line : une variante ; band : le titre d'une partie, sur toute la largeur ; group : un paquet dans le résumé (gras) ;
// part : une partie dans le résumé (en retrait) ; subtotal : le sous-total d'une partie ; total : le total d'un tableau.
export type RowStyle = "line" | "band" | "group" | "part" | "subtotal" | "total";
export type Row = { style: RowStyle; cells: Value[] };
// `accent` : bleu pour les neufs, rouge pour les occasions.
export type Table = { title: string | null; accent: Accent; columns: Column[]; rows: Row[] };
export type Page = { name: string; title: string; tables: Table[]; notes: string[] };
export type StockDocument = { title: string; units: number; sale: number; choices: string; pages: Page[] };
export type StockInput = { products: SheetProduct[]; filters: Filters; sortBy: SortBy; withPurchase: boolean; day: string };

// Sur combien de colonnes s'étale la première case d'une ligne : toute la ligne pour la bande d'une partie, jusqu'au premier
// chiffre pour un sous-total ou un total (son nom se lit en entier), une seule colonne sinon. L'Excel et le PDF s'en servent.
export function labelSpan(row: Row): number {
  if (row.style === "band") return row.cells.length;
  if (row.style !== "subtotal" && row.style !== "total") return 1;
  const next = row.cells.findIndex((value, index) => index > 0 && value !== null);
  return next === -1 ? row.cells.length : next;
}

// Un paquet qui n'a rien en dessous de lui (un modèle : sa seule partie porte son nom). On ne l'écrit qu'une fois, sans
// partie ni sous-total : sinon « iPhone 17 » apparaissait deux fois de suite avec les mêmes chiffres.
const alone = (group: Group): boolean => group.parts.length === 1 && group.parts[0].title === group.title;

const plural = (value: number, word: string) => `${value} ${word}${value > 1 ? "s" : ""}`;
const joined = (values: string[]) => (values.length > 0 ? values.join(", ") : null);

// Une colonne possible du détail. `value` donne null quand la variante n'a rien à y mettre.
type Field = Column & { value: (line: Line) => Value };
const field = (head: string, width: number, value: Field["value"], kind: Kind = "text"): Field => ({ head, width, kind, value });

// La fiche d'état d'un appareil, une colonne par information : la même dans l'export du stock et dans celui des ventes.
type SheetField = Column & { value: (variant: SheetVariant) => Value };
const sheetField = (head: string, width: number, value: SheetField["value"]): SheetField => ({ head, width, kind: "text", value });
export const STATE_FIELDS: SheetField[] = [
  sheetField("Note", 7, (variant) => (variant.grade === null ? null : `${variant.grade}/10`)),
  sheetField("Batterie", 9, (variant) => (variant.batteryHealth === null ? null : `${variant.batteryHealth} %`)),
  sheetField("Boîte", 8, (variant) => (variant.withBox === null ? null : variant.withBox ? "Avec" : "Sans")),
  sheetField("Pièces changées", 20, (variant) =>
    joined(variant.replacedParts.map((part) => (variant.compatibleParts?.includes(part) ? `${part} (compatible)` : `${part} (d'origine)`))),
  ),
  sheetField("Défauts visibles", 20, (variant) => joined(variant.defects)),
  sheetField("Limitations", 16, (variant) => joined(variant.limitations)),
  sheetField("Remarque", 22, (variant) => variant.details || null),
  sheetField("IMEI / N° de série", 20, (variant) => variant.serialNumber ?? null),
];

// Ce qui se signale en rouge, dans l'Excel comme sur le papier.
export const ALERT_HEADS = ["Pièces changées", "Défauts visibles", "Limitations"];

// Toute la fiche d'une variante, une information par colonne, la référence d'abord : c'est le code de l'étiquette.
function fieldsOf(lines: Line[], withPurchase: boolean): Field[] {
  const severalOf = (key: (line: Line) => string) => new Set(lines.map(key)).size > 1;
  const fields: Field[] = [
    // Plusieurs appareils : toutes leurs références, l'une sous l'autre dans la case.
    field("Référence", 16, ({ variant }) => (variant.references?.length ? variant.references.join("\n") : variant.reference)),
    // La marque et la série seulement quand la page en a plusieurs : sinon son titre les dit déjà.
    ...(severalOf((line) => brandOf(line.product)) ? [field("Marque", 12, ({ product }) => brandOf(product))] : []),
    ...(severalOf((line) => seriesOf(line.product)) ? [field("Série", 13, ({ product }) => seriesOf(product))] : []),
    field("Produit", 20, ({ product }) => product.name),
    // Les caractéristiques de la variante (couleur, stockage, RAM, SIM…), une colonne chacune.
    ...optionKeys(lines).map((key) => field(key, Math.max(10, key.length + 2), ({ variant }) => variant.options[key] ?? null)),
    // Le pays d'origine (16/12 : la fiche technique du produit, écran ou appareil photo, n'a pas sa place ici).
    field("Pays d'origine", 12, ({ variant }) => variant.origin),
    field("État", 9, ({ variant }) => conditionText(variant)),
    ...STATE_FIELDS.map((one) => field(one.head, one.width, ({ variant }) => one.value(variant))),
    field("Garantie", 10, ({ variant }) => (variant.warrantyMonths === null ? null : `${variant.warrantyMonths} mois`)),
    field("Prix (DA)", 12, ({ variant }) => variant.price, "money"),
    field("Stock", 7, ({ variant }) => variant.stock, "count"),
    field("Valeur (DA)", 13, ({ variant }) => variant.price * variant.stock, "money"),
    ...(withPurchase
      ? [
          field("Prix d'achat (DA)", 13, ({ variant }) => variant.purchasePrice ?? null, "money"),
          field("Marge du stock (DA)", 14, ({ variant }) => (variant.purchasePrice == null ? null : (variant.price - variant.purchasePrice) * variant.stock), "money"),
        ]
      : []),
    field("En ligne", 9, ({ product, variant }) => (product.status === "published" && variant.status === "published" ? "Oui" : "Brouillon")),
  ];
  // Une colonne que personne ne remplit dans la page (la batterie d'un neuf) n'est pas montrée. Les colonnes de base restent.
  const always = new Set(["Référence", "Produit", "État", "Prix (DA)", "Stock", "Valeur (DA)", "Prix d'achat (DA)", "Marge du stock (DA)", "En ligne"]);
  return fields.filter((one) => always.has(one.head) || lines.some((line) => one.value(line) !== null));
}

export function stockDocument({ products, filters, sortBy, withPurchase, day }: StockInput): StockDocument {
  const lines = exportLines(products, filters);
  const { level, sections } = arrange(lines, sortBy);
  const all = totalsOf(lines);

  // Le résumé : ce qu'il y a en stock, sa valeur (et achat, marge). Un seul nombre : « Variantes » à côté d'« Appareils » se
  // confondaient (25/12, retour de Mehdi).
  const summaryColumns: Column[] = [
    { head: LEVEL_LABELS[level], width: 40, kind: "text" },
    { head: "En stock", width: 20, kind: "count" },
    { head: "Valeur à la vente (DA)", width: 32, kind: "money" },
    ...(withPurchase ? [{ head: "Valeur d'achat (DA)", width: 18, kind: "money" as const }, { head: "Marge (DA)", width: 16, kind: "money" as const }] : []),
  ];
  const figures = (part: Line[]): Value[] => {
    const totals = totalsOf(part);
    // Aucun prix d'achat connu : une case vide, pas un « 0 » qui ferait croire à un achat gratuit.
    const none = totals.unknown === totals.variants;
    return [totals.units, totals.sale, ...(withPurchase ? (none ? [null, null] : [totals.cost, totals.margin]) : [])];
  };
  const summary: Page = {
    name: "Résumé",
    title: exportTitle(lines, day),
    tables: [
      // Un tableau par état : chaque paquet en gras, ses parties en retrait, le total.
      ...sections.map((section): Table => ({
        title: section.label,
        accent: section.condition,
        columns: summaryColumns,
        rows: [
          ...section.groups.flatMap((group): Row[] =>
            alone(group)
              ? [{ style: "line", cells: [group.title, ...figures(linesOfGroup(group))] }]
              : [
                  { style: "group", cells: [group.title, ...figures(linesOfGroup(group))] },
                  ...group.parts.map((part): Row => ({ style: "part", cells: [part.title, ...figures(part.lines)] })),
                ],
          ),
          { style: "total" as const, cells: [`Total ${section.label.toLowerCase()}`, ...figures(linesOfSection(section))] },
        ],
      })),
      // Avec les deux états, le total de tout le stock pour finir.
      ...(sections.length > 1
        ? [
            {
              title: "Neufs et occasions",
              accent: "neutral" as const,
              columns: summaryColumns,
              rows: [
                ...sections.map((section): Row => ({ style: "part", cells: [section.label, ...figures(linesOfSection(section))] })),
                { style: "total" as const, cells: ["Total neufs et occasions", ...figures(lines)] },
              ],
            },
          ]
        : []),
    ],
    notes: [
      ...(lines.length === 0 ? ["Aucun produit ne correspond aux choix."] : []),
      ...(withPurchase && all.unknown > 0 ? [`${plural(all.unknown, "référence")} sans prix d'achat : leur achat et leur marge ne sont pas comptés.`] : []),
    ],
  };

  // La page d'un paquet : un tableau, avec la bande, les lignes et le sous-total de chaque partie, puis le total.
  const groupPages = sections.flatMap((section) =>
    section.groups.map((group): Page => {
      const inGroup = linesOfGroup(group);
      const fields = fieldsOf(inGroup, withPurchase);
      const totalRow = (style: RowStyle, label: string, part: Line[]): Row => {
        const totals = totalsOf(part);
        return {
          style,
          cells: fields.map((one, index) => {
            if (index === 0) return label;
            if (one.head === "Stock") return totals.units;
            if (one.head === "Valeur (DA)") return totals.sale;
            if (one.head === "Marge du stock (DA)" && totals.unknown < totals.variants) return totals.margin;
            return null;
          }),
        };
      };
      const label = section.label.toLowerCase();
      return {
        name: `${group.title} ${label}`,
        title: exportTitle(inGroup, day),
        tables: [
          {
            title: null,
            accent: section.condition,
            columns: fields.map(({ head, width, kind }) => ({ head, width, kind })),
            rows: [
              ...group.parts.flatMap((part): Row[] => {
                const lines = part.lines.map((line): Row => ({ style: "line", cells: fields.map((one) => one.value(line)) }));
                if (alone(group)) return lines;
                return [{ style: "band", cells: [part.title, ...fields.slice(1).map(() => null)] }, ...lines, totalRow("subtotal", `Sous-total ${part.title}`, part.lines)];
              }),
              totalRow("total", `Total ${group.title} ${label}`, inGroup),
            ],
          },
        ],
        notes: [],
      };
    }),
  );

  return { title: exportTitle(lines, day), units: all.units, sale: all.sale, choices: filtersText(products, filters, sortBy), pages: [summary, ...groupPages] };
}
