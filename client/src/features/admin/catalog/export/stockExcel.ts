// Le fichier Excel du stock (refait le 17/12), sans la bibliothèque qui l'écrit. Un onglet « Résumé », puis un onglet par
// paquet (catégorie, marque ou série, choisi tout seul : voir `arrange`). Chaque onglet commence par son titre et la date,
// puis les choix faits ; dans un paquet, une bande de couleur annonce chaque partie (« Apple · iPhone 15 · Neufs »), et
// un sous-total la ferme. Les nombres restent des nombres : on peut les additionner et les trier dans Excel.
import { arrange, brandOf, conditionText, exportLines, exportTitle, filtersText, LEVEL_LABELS, optionsText, seriesOf, stateDetails, totalsOf, warrantyText, type Filters, type Line, type SortBy, type Totals } from "./stockExport";
import type { SheetProduct } from "@/features/admin/api/catalogSheetApi";

type Style = {
  fontWeight?: "bold";
  fontStyle?: "italic";
  fontSize?: number;
  textColor?: string;
  backgroundColor?: string;
  format?: string;
  wrap?: boolean;
  alignVertical?: "top";
  columnSpan?: number;
  indent?: number;
};
// Un texte ou un nombre ; une cellule vide est `{}`, une cellule couverte par sa voisine fusionnée est `null`.
export type ExcelCell = (Style & { value?: string; type?: StringConstructor }) | (Style & { value?: number; type?: NumberConstructor }) | null;
export type ExcelSheet = { sheet: string; data: ExcelCell[][]; columns: { width: number }[]; stickyRowsCount: number };
export type ExcelInput = { products: SheetProduct[]; filters: Filters; sortBy: SortBy; withPurchase: boolean; day: string };

const BAND = "#DCE3FF";
const HEAD = "#1F2A44";
const text = (value: string, style: Style = {}): ExcelCell => ({ value, type: String, alignVertical: "top", ...style });
const amount = (value: number | null, style: Style = {}): ExcelCell => (value === null ? {} : { value, type: Number, format: "# ##0", alignVertical: "top", ...style });
const count = (value: number | null, style: Style = {}): ExcelCell => (value === null ? {} : { value, type: Number, alignVertical: "top", ...style });
const head = (value: string): ExcelCell => text(value, { fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: HEAD, wrap: true });
// Une ligne d'une seule cellule étalée sur toute la largeur (le titre, les choix faits, la bande d'une partie).
const wide = (cell: ExcelCell, width: number): ExcelCell[] => [cell && { ...cell, columnSpan: width }, ...Array<ExcelCell>(width - 1).fill(null)];

// Excel refuse \ / ? * : [ ] dans un nom d'onglet, plus de 31 caractères, et deux fois le même nom.
export function sheetName(name: string, taken: Set<string>): string {
  const clean = name.replace(/[\\/?*:[\]]/g, " ").replace(/\s+/g, " ").trim() || "Feuille";
  let result = clean.slice(0, 31).trim();
  for (let index = 2; taken.has(result.toLowerCase()); index += 1) result = `${clean.slice(0, 28).trim()} ${index}`;
  taken.add(result.toLowerCase());
  return result;
}

type Column = { head: string; width: number; cell: (line: Line) => ExcelCell };
const COLUMNS: Column[] = [
  { head: "Marque", width: 14, cell: ({ product }) => text(brandOf(product)) },
  { head: "Série", width: 16, cell: ({ product }) => text(seriesOf(product)) },
  { head: "Produit", width: 26, cell: ({ product }) => text(product.name, { wrap: true }) },
  { head: "Caractéristiques", width: 24, cell: ({ variant }) => text(optionsText(variant), { wrap: true }) },
  { head: "État", width: 10, cell: ({ variant }) => text(conditionText(variant)) },
  { head: "Détail de l'état", width: 36, cell: ({ variant }) => text(stateDetails(variant).join("\n") || "—", { wrap: true }) },
  { head: "Garantie", width: 14, cell: ({ variant }) => text(warrantyText(variant), { wrap: true }) },
  { head: "Référence", width: 14, cell: ({ variant }) => text(variant.reference) },
  { head: "Prix (DA)", width: 12, cell: ({ variant }) => amount(variant.price) },
  { head: "Stock", width: 8, cell: ({ variant }) => count(variant.stock) },
  { head: "Valeur (DA)", width: 14, cell: ({ variant }) => amount(variant.price * variant.stock) },
];
const PURCHASE: Column[] = [
  { head: "Prix d'achat (DA)", width: 15, cell: ({ variant }) => amount(variant.purchasePrice ?? null) },
  { head: "Marge du stock (DA)", width: 16, cell: ({ variant }) => amount(variant.purchasePrice == null ? null : (variant.price - variant.purchasePrice) * variant.stock) },
];
const STATUS: Column = {
  head: "En ligne",
  width: 10,
  cell: ({ product, variant }) => text(product.status === "published" && variant.status === "published" ? "Oui" : "Brouillon"),
};

const plural = (value: number, word: string) => `${value} ${word}${value > 1 ? "s" : ""}`;
const missingNote = (totals: Totals) =>
  `${plural(totals.unknown, "variante")} sans prix d'achat : leur achat et leur marge ne sont pas comptés.`;

export function stockWorkbook({ products, filters, sortBy, withPurchase, day }: ExcelInput): ExcelSheet[] {
  const lines = exportLines(products, filters);
  const { level, groups } = arrange(lines, sortBy);
  const columns = [...COLUMNS, ...(withPurchase ? PURCHASE : []), STATUS];
  const choices = filtersText(products, filters, sortBy);
  const titleRows = (title: string, width: number): ExcelCell[][] => [
    wide(text(title, { fontWeight: "bold", fontSize: 14 }), width),
    wide(text(choices, { fontStyle: "italic", textColor: "#555555", wrap: true }), width),
  ];
  // Les chiffres d'un ensemble de lignes, pour le résumé : variantes, appareils, valeur (et achat, marge).
  const figures = (part: Line[], style: Style = {}): ExcelCell[] => {
    const totals = totalsOf(part);
    return [
      count(totals.variants, style),
      count(totals.units, style),
      amount(totals.sale, style),
      // Aucun prix d'achat connu : des cases vides, pas un « 0 » qui ferait croire à un achat gratuit.
      ...(withPurchase ? (totals.unknown === totals.variants ? [text("", style), text("", style)] : [amount(totals.cost, style), amount(totals.margin, style)]) : []),
    ];
  };

  const summaryHead = [LEVEL_LABELS[level], "Variantes", "Appareils", "Valeur à la vente (DA)", ...(withPurchase ? ["Valeur d'achat (DA)", "Marge (DA)"] : [])];
  const all = totalsOf(lines);
  const bold = { fontWeight: "bold" as const };
  const summary: ExcelSheet = {
    sheet: "Résumé",
    stickyRowsCount: 3,
    columns: [{ width: 40 }, { width: 11 }, { width: 11 }, { width: 22 }, ...(withPurchase ? [{ width: 20 }, { width: 16 }] : [])],
    data: [
      ...titleRows(exportTitle(lines, filters, day), summaryHead.length),
      summaryHead.map(head),
      // Chaque paquet en gras, puis ses parties en retrait : on voit le détail sans ouvrir les onglets.
      ...groups.flatMap((group) => [
        [text(group.title, { ...bold, backgroundColor: BAND }), ...figures(group.parts.flatMap((part) => part.lines), { ...bold, backgroundColor: BAND })],
        ...group.parts.map((part) => [text(part.title, { indent: 1 }), ...figures(part.lines)]),
      ]),
      [text("Total", bold), ...figures(lines, bold)],
      ...(lines.length === 0 ? [wide(text("Aucun produit ne correspond aux choix."), summaryHead.length)] : []),
      ...(withPurchase && all.unknown > 0 ? [wide(text(missingNote(all), { fontStyle: "italic" }), summaryHead.length)] : []),
    ],
  };

  const taken = new Set(["résumé"]);
  const width = columns.length;
  const valueAt = columns.findIndex((column) => column.head === "Valeur (DA)");
  // La ligne de sous-total : le nom à gauche, le stock et la valeur sous leurs colonnes (et la marge si elle est là).
  const totalRow = (label: string, part: Line[], style: Style): ExcelCell[] => {
    const totals = totalsOf(part);
    return columns.map((column, index) => {
      if (index === 0) return text(label, style);
      if (column.head === "Stock") return count(totals.units, style);
      if (index === valueAt) return amount(totals.sale, style);
      if (column.head === "Marge du stock (DA)" && totals.unknown < totals.variants) return amount(totals.margin, style);
      return text("", style);
    });
  };
  return [
    summary,
    ...groups.map((group) => {
      const inGroup = group.parts.flatMap((part) => part.lines);
      return {
        sheet: sheetName(group.title, taken),
        stickyRowsCount: 3,
        columns: columns.map((column) => ({ width: column.width })),
        data: [
          ...titleRows(exportTitle(inGroup, filters, day), width),
          columns.map((column) => head(column.head)),
          ...group.parts.flatMap((part) => [
            wide(text(part.title, { ...bold, backgroundColor: BAND }), width),
            ...part.lines.map((line) => columns.map((column) => column.cell(line))),
            totalRow(`Sous-total ${part.title}`, part.lines, { fontWeight: "bold" }),
          ]),
          totalRow(`Total ${group.title}`, inGroup, { ...bold, backgroundColor: BAND }),
        ],
      };
    }),
  ];
}
