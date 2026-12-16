// Le contenu du fichier Excel du stock (16/12, demande du patron), sans la bibliothèque qui l'écrit : une feuille
// « Résumé », puis le stock rangé en feuilles (catégorie, marque, série ou tout ensemble) et trié au choix.
// Les nombres restent des nombres : on peut les additionner et les trier dans Excel.
import type { SheetProduct, SheetVariant } from "@/features/admin/api/catalogSheetApi";
import { secondLevel, thirdLevel } from "../print/catalogPrint";

type Style = { fontWeight?: "bold"; format?: string };
// Un texte ou un nombre ; une cellule vide est `{}`.
export type ExcelCell = (Style & { value?: string; type?: StringConstructor }) | (Style & { value?: number; type?: NumberConstructor });
export type ExcelSheet = { sheet: string; data: ExcelCell[][]; columns: { width: number }[]; stickyRowsCount: number };
export type GroupBy = "category" | "brand" | "series" | "none";
export type SortBy = "name" | "priceUp" | "priceDown" | "stock";
export type StockOptions = { withEmpty: boolean; withPurchase: boolean; groupBy: GroupBy; sortBy: SortBy; condition: "all" | "new" | "refurbished" };

export const GROUPS: { key: GroupBy; short: string; head: string }[] = [
  { key: "category", short: "Catégorie", head: "Catégorie" },
  { key: "brand", short: "Marque", head: "Marque" },
  { key: "series", short: "Série", head: "Série" },
  { key: "none", short: "Une seule", head: "Feuille" },
];

export const SORTS: { key: SortBy; label: string }[] = [
  { key: "name", label: "Marque, série, modèle" },
  { key: "priceUp", label: "Prix croissant" },
  { key: "priceDown", label: "Prix décroissant" },
  { key: "stock", label: "Plus gros stock d'abord" },
];

const text = (value: string): ExcelCell => ({ value, type: String });
const amount = (value: number | null): ExcelCell => (value === null ? {} : { value, type: Number, format: "# ##0" });
const count = (value: number | null): ExcelCell => (value === null ? {} : { value, type: Number });
const title = (value: string): ExcelCell => ({ value, type: String, fontWeight: "bold" });

const byText = (a: string, b: string) => a.localeCompare(b, "fr", { numeric: true });

// Excel refuse \ / ? * : [ ] dans un nom de feuille, plus de 31 caractères, et deux fois le même nom.
export function sheetName(name: string, taken: Set<string>): string {
  const clean = name.replace(/[\\/?*:[\]]/g, " ").replace(/\s+/g, " ").trim() || "Feuille";
  let result = clean.slice(0, 31).trim();
  for (let index = 2; taken.has(result.toLowerCase()); index += 1) result = `${clean.slice(0, 28).trim()} ${index}`;
  taken.add(result.toLowerCase());
  return result;
}

type Line = { product: SheetProduct; variant: SheetVariant };

const COLUMNS: { head: string; width: number; cell: (line: Line) => ExcelCell }[] = [
  { head: "Marque", width: 16, cell: ({ product }) => text(secondLevel(product)) },
  { head: "Série", width: 18, cell: ({ product }) => text(thirdLevel(product)) },
  { head: "Modèle", width: 24, cell: ({ product }) => text(product.model?.name ?? product.name) },
  { head: "Produit", width: 28, cell: ({ product }) => text(product.name) },
  { head: "Caractéristiques", width: 26, cell: ({ variant }) => text(Object.values(variant.options).join(", ")) },
  { head: "État", width: 11, cell: ({ variant }) => text(variant.condition === "new" ? "Neuf" : "Occasion") },
  { head: "Note /10", width: 9, cell: ({ variant }) => count(variant.grade) },
  { head: "Batterie (%)", width: 12, cell: ({ variant }) => count(variant.batteryHealth) },
  { head: "Référence", width: 16, cell: ({ variant }) => text(variant.reference) },
  { head: "Prix (DA)", width: 13, cell: ({ variant }) => amount(variant.price) },
  { head: "Stock", width: 8, cell: ({ variant }) => count(variant.stock) },
  {
    head: "Statut",
    width: 11,
    cell: ({ product, variant }) => text(product.status === "published" && variant.status === "published" ? "En ligne" : "Brouillon"),
  },
];

const PURCHASE = { head: "Prix d'achat (DA)", width: 17, cell: ({ variant }: Line) => amount(variant.purchasePrice ?? null) };

const byName = (a: Line, b: Line) =>
  byText(secondLevel(a.product), secondLevel(b.product)) ||
  byText(thirdLevel(a.product), thirdLevel(b.product)) ||
  byText(a.product.name, b.product.name) ||
  // « new » avant « refurbished ».
  byText(a.variant.condition, b.variant.condition) ||
  a.variant.price - b.variant.price;

// À égalité de prix ou de stock, l'ordre des noms départage.
const COMPARE: Record<SortBy, (a: Line, b: Line) => number> = {
  name: byName,
  priceUp: (a, b) => a.variant.price - b.variant.price || byName(a, b),
  priceDown: (a, b) => b.variant.price - a.variant.price || byName(a, b),
  stock: (a, b) => b.variant.stock - a.variant.stock || byName(a, b),
};

const GROUP_NAME: Record<GroupBy, (product: SheetProduct) => string> = {
  category: (product) => product.category.name,
  brand: secondLevel,
  series: (product) => `${secondLevel(product)} · ${thirdLevel(product)}`,
  none: () => "Stock",
};

export function stockSheets(products: SheetProduct[], { withEmpty, withPurchase, groupBy, sortBy, condition }: StockOptions): ExcelSheet[] {
  const lines = products
    .flatMap((product) => product.variants.map((variant) => ({ product, variant })))
    .filter((line) => (withEmpty || line.variant.stock > 0) && (condition === "all" || line.variant.condition === condition))
    .sort(COMPARE[sortBy]);
  const columns = withPurchase ? [...COLUMNS, PURCHASE] : COLUMNS;
  const groupName = GROUP_NAME[groupBy];
  const groups = [...new Set(lines.map((line) => groupName(line.product)))].sort(byText);
  const stockOf = (list: Line[]) => list.reduce((sum, line) => sum + line.variant.stock, 0);
  const valueOf = (list: Line[]) => list.reduce((sum, line) => sum + line.variant.stock * line.variant.price, 0);
  const inGroup = (group: string) => lines.filter((line) => groupName(line.product) === group);

  const summary: ExcelSheet = {
    sheet: "Résumé",
    stickyRowsCount: 1,
    columns: [{ width: 34 }, { width: 12 }, { width: 22 }],
    data: [
      [title(GROUPS.find((group) => group.key === groupBy)!.head), title("Appareils"), title("Valeur à la vente (DA)")],
      ...groups.map((group) => [text(group), count(stockOf(inGroup(group))), amount(valueOf(inGroup(group)))]),
      [title("Total"), { ...count(stockOf(lines)), fontWeight: "bold" as const }, { ...amount(valueOf(lines)), fontWeight: "bold" as const }],
    ],
  };

  const taken = new Set(["résumé"]);
  return [
    summary,
    ...groups.map((group) => ({
      sheet: sheetName(group, taken),
      stickyRowsCount: 1,
      columns: columns.map(({ width }) => ({ width })),
      data: [columns.map((column) => title(column.head)), ...inGroup(group).map((line) => columns.map((column) => column.cell(line)))],
    })),
  ];
}
