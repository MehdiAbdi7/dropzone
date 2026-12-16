import type { SheetProduct, SheetVariant } from "@/features/admin/api/catalogSheetApi";
import { OPTION_ORDER, SPEC_ORDER } from "@/config/catalog";
import type { Condition, ProductStatus } from "@/types/api";

// L'export du stock (17/12, refonte demandée par Mehdi), sans écran ni fichier : quels produits garder (cases à cocher),
// comment les ranger (automatique), dans quel ordre, et ce qu'on écrit sur chaque ligne. Le fichier Excel (stockExcel.ts)
// et la feuille PDF (stockSheet.ts) lisent tout ici : ils disent toujours la même chose. Testé dans stockExport.test.ts.

export type Line = { product: SheetProduct; variant: SheetVariant };

// Ce que le patron coche, de haut en bas : catégories, marques, séries, modèles. Chaque niveau est repéré avec ceux du
// dessus (« Smartphones|Samsung ») : Samsung en téléphones n'est pas Samsung en tablettes. `hidden` : ce qui est DÉCOCHÉ
// (marques, séries, modèles), pour qu'une catégorie cochée arrive avec tout ce qu'elle contient déjà coché.
export type Filters = {
  categories: string[];
  hidden: string[];
  conditions: Condition[];
  stock: ("in" | "out")[];
  statuses: ProductStatus[];
};

export type SortBy = "name" | "priceUp" | "priceDown" | "stock";
export const SORTS: { key: SortBy; label: string }[] = [
  { key: "name", label: "Par nom (A à Z)" },
  { key: "priceDown", label: "Du plus cher au moins cher" },
  { key: "priceUp", label: "Du moins cher au plus cher" },
  { key: "stock", label: "Le plus gros stock d'abord" },
];

// Ce que la page qui ouvre l'export regardait : une catégorie, une marque ou une série (rien : tout le stock).
export type ExportScope = { categoryId?: number; brandId?: number; seriesId?: number };

const byText = (a: string, b: string) => a.localeCompare(b, "fr", { numeric: true });
const unique = (values: string[]) => [...new Set(values)].sort(byText);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export const categoryOf = (product: SheetProduct): string => product.category.name;
// La marque d'un appareil, ou le type d'un accessoire (Chargeurs).
export const brandOf = (product: SheetProduct): string => product.brand?.name ?? "Sans marque";
// La série d'un appareil, ou la marque d'un accessoire dans son type (Anker dans Chargeurs).
export const seriesOf = (product: SheetProduct): string => product.series?.name ?? product.maker ?? "Sans série";
export const modelOf = (product: SheetProduct): string => product.model?.name ?? product.name;
export const brandKey = (product: SheetProduct): string => `${categoryOf(product)}|${brandOf(product)}`;
export const seriesKey = (product: SheetProduct): string => `${brandKey(product)}|${seriesOf(product)}`;
export const modelKey = (product: SheetProduct): string => `${seriesKey(product)}|${modelOf(product)}`;
const isHidden = (product: SheetProduct, hidden: ReadonlySet<string>) => hidden.has(brandKey(product)) || hidden.has(seriesKey(product)) || hidden.has(modelKey(product));
const statusOf = ({ product, variant }: Line): ProductStatus => (product.status === "published" && variant.status === "published" ? "published" : "draft");

const linesOf = (products: SheetProduct[]): Line[] => products.flatMap((product) => product.variants.map((variant) => ({ product, variant })));

// Au départ : tout ce que la page regardait, neuf et occasion, en stock seulement, en ligne seulement. Depuis une marque ou
// une série, les autres marques et séries de la même catégorie sont décochées.
export function startFilters(products: SheetProduct[], scope: ExportScope): Filters {
  const inScope = products.filter(
    (product) =>
      (scope.categoryId === undefined || product.category.id === scope.categoryId) &&
      (scope.brandId === undefined || product.brand?.id === scope.brandId) &&
      (scope.seriesId === undefined || product.series?.id === scope.seriesId),
  );
  const categories = unique((inScope.length > 0 ? inScope : products).map(categoryOf));
  const around = products.filter((product) => categories.includes(categoryOf(product)));
  const brands = new Set(inScope.map(brandKey));
  const series = new Set(inScope.map(seriesKey));
  return {
    categories,
    hidden: [
      ...(scope.brandId !== undefined || scope.seriesId !== undefined ? unique(around.map(brandKey)).filter((key) => !brands.has(key)) : []),
      ...(scope.seriesId !== undefined ? unique(around.filter((product) => brands.has(brandKey(product))).map(seriesKey)).filter((key) => !series.has(key)) : []),
    ],
    conditions: ["new", "refurbished"],
    stock: ["in"],
    statuses: ["published"],
  };
}

export type Choice = { key: string; label: string; parent: string };
export type Choices = { categories: string[]; brands: Choice[]; series: Choice[]; models: Choice[] };

// Les cases à proposer, niveau par niveau : les marques des catégories cochées, les séries des marques cochées, les modèles
// des séries cochées. `parent` : sous quel titre la case se range dans la fenêtre.
export function choicesOf(products: SheetProduct[], filters: Filters): Choices {
  const hidden = new Set(filters.hidden);
  const level = (list: SheetProduct[], key: (product: SheetProduct) => string, label: (product: SheetProduct) => string, parent: (product: SheetProduct) => string) => {
    const seen = new Map<string, Choice>();
    for (const product of list) seen.set(key(product), { key: key(product), label: label(product), parent: parent(product) });
    return [...seen.values()].sort((a, b) => byText(a.parent, b.parent) || byText(a.label, b.label));
  };
  const inCategories = products.filter((product) => filters.categories.includes(categoryOf(product)));
  const inBrands = inCategories.filter((product) => !hidden.has(brandKey(product)));
  const inSeries = inBrands.filter((product) => !hidden.has(seriesKey(product)));
  return {
    categories: unique(products.map(categoryOf)),
    brands: level(inCategories, brandKey, brandOf, categoryOf),
    series: level(inBrands, seriesKey, seriesOf, (product) => `${categoryOf(product)} · ${brandOf(product)}`),
    models: level(inSeries, modelKey, modelOf, (product) => `${brandOf(product)} · ${seriesOf(product)}`),
  };
}

const PRICE: Record<SortBy, (a: Line, b: Line) => number> = {
  name: () => 0,
  priceDown: (a, b) => b.variant.price - a.variant.price,
  priceUp: (a, b) => a.variant.price - b.variant.price,
  stock: (a, b) => b.variant.stock - a.variant.stock,
};
const byName = (a: Line, b: Line) => byText(a.product.name, b.product.name) || byText(optionsText(a.variant), optionsText(b.variant)) || a.variant.price - b.variant.price;

// Les lignes gardées : une par variante.
export function exportLines(products: SheetProduct[], filters: Filters): Line[] {
  const hidden = new Set(filters.hidden);
  return linesOf(products).filter(
    (line) =>
      filters.categories.includes(categoryOf(line.product)) &&
      !isHidden(line.product, hidden) &&
      filters.conditions.includes(line.variant.condition) &&
      filters.stock.includes(line.variant.stock > 0 ? "in" : "out") &&
      filters.statuses.includes(statusOf(line)),
  );
}

export type Part = { title: string; lines: Line[] };
export type Group = { title: string; parts: Part[] };
// Les neufs d'un côté, les occasions de l'autre : deux tableaux qui ne se mélangent jamais (demande de Mehdi, 16/12).
export type Section = { condition: Condition; label: "Neufs" | "Occasions"; groups: Group[] };
export type Level = "category" | "brand" | "series" | "model";
export const LEVEL_LABELS: Record<Level, string> = { category: "Catégorie", brand: "Marque", series: "Série", model: "Modèle" };
export const CONDITION_LABELS: Record<Condition, Section["label"]> = { new: "Neufs", refurbished: "Occasions" };

// Le rangement, choisi tout seul. D'abord les neufs, puis les occasions, chacun à part. Ensuite, sur l'ensemble : plusieurs
// catégories, un paquet par catégorie ; une seule, un paquet par marque ; une seule marque, un paquet par série ; une
// seule série, un paquet par modèle. Dans chaque paquet, une partie par ce qui reste en dessous (marque et série, série ou
// modèle). Les lignes d'une partie suivent l'ordre choisi.
export function arrange(lines: Line[], sortBy: SortBy): { level: Level; sections: Section[] } {
  const count = (key: (product: SheetProduct) => string) => unique(lines.map((line) => key(line.product))).length;
  const level: Level = count(categoryOf) > 1 ? "category" : count(brandKey) > 1 ? "brand" : count(seriesKey) > 1 ? "series" : "model";
  const groupOf: Record<Level, (product: SheetProduct) => string> = { category: categoryOf, brand: brandOf, series: seriesOf, model: modelOf };
  const partOf: Record<Level, (product: SheetProduct) => string> = {
    category: (product) => `${brandOf(product)} · ${seriesOf(product)}`,
    brand: seriesOf,
    series: modelOf,
    model: modelOf,
  };
  const compare = (a: Line, b: Line) => PRICE[sortBy](a, b) || byName(a, b);
  const sections = (["new", "refurbished"] as const).flatMap((condition) => {
    const kept = lines.filter((line) => line.variant.condition === condition);
    const groups = unique(kept.map((line) => groupOf[level](line.product))).map((title) => {
      const inGroup = kept.filter((line) => groupOf[level](line.product) === title);
      const parts = unique(inGroup.map((line) => partOf[level](line.product))).map((name) => ({
        title: name,
        lines: inGroup.filter((line) => partOf[level](line.product) === name).sort(compare),
      }));
      return { title, parts };
    });
    return groups.length > 0 ? [{ condition, label: CONDITION_LABELS[condition], groups }] : [];
  });
  return { level, sections };
}

// Toutes les lignes d'un paquet ou d'une section.
export const linesOfGroup = (group: Group): Line[] => group.parts.flatMap((part) => part.lines);
export const linesOfSection = (section: Section): Line[] => section.groups.flatMap(linesOfGroup);

export type Totals = { variants: number; units: number; sale: number; cost: number; margin: number; unknown: number };

// Le stock, sa valeur à la vente, et pour les variantes dont le prix d'achat est connu, leur valeur d'achat et leur marge.
export function totalsOf(lines: Line[]): Totals {
  const known = lines.filter((line) => line.variant.purchasePrice != null);
  return {
    variants: lines.length,
    units: sum(lines.map((line) => line.variant.stock)),
    sale: sum(lines.map((line) => line.variant.price * line.variant.stock)),
    cost: sum(known.map((line) => (line.variant.purchasePrice as number) * line.variant.stock)),
    margin: sum(known.map((line) => (line.variant.price - (line.variant.purchasePrice as number)) * line.variant.stock)),
    unknown: lines.length - known.length,
  };
}

export const optionsText = (variant: SheetVariant): string => Object.values(variant.options).join(", ") || "—";

// Les noms de caractéristiques présents dans des lignes, dans l'ordre du catalogue (les inconnus à la fin, par nom).
const keysIn = (records: Record<string, unknown>[], order: string[]): string[] => {
  const keys = unique(records.flatMap((record) => Object.keys(record ?? {})));
  const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
  return keys.sort((a, b) => rank(a) - rank(b) || byText(a, b));
};
// Les caractéristiques des variantes (couleur, stockage, RAM, SIM…), une colonne chacune dans l'export.
export const optionKeys = (lines: Line[]): string[] => keysIn(lines.map((line) => line.variant.options), OPTION_ORDER);
// « Écran : 6,1 pouces », « Puce : A17 Pro »… : la fiche technique, chaque ligne avec son nom.
export const specsDetail = (product: SheetProduct): string[] =>
  keysIn([product.specs ?? {}], SPEC_ORDER).map((key) => `${key} : ${product.specs[key]}`);
export const conditionText = (variant: SheetVariant): string => (variant.condition === "new" ? "Neuf" : "Occasion");

const list = (values: string[]) => values.join(", ");

// Le titre du document : ce que la fiche contient exactement, en clair, et le jour (`day` : « AAAA-MM-JJ », heure d'Alger).
// « Neufs » ou « Occasions » quand toutes les lignes sont du même état.
export function exportTitle(lines: Line[], day: string): string {
  const only = (key: (line: Line) => string) => {
    const values = unique(lines.map(key));
    return values.length === 1 ? values[0] : null;
  };
  // Du plus large au plus précis, en s'arrêtant au premier niveau qui a plusieurs valeurs.
  const what: string[] = [];
  for (const key of [categoryOf, brandOf, seriesOf, modelOf]) {
    const value = only((line) => key(line.product));
    if (value === null) break;
    if (!what.includes(value)) what.push(value);
  }
  const condition = only((line) => line.variant.condition) as Condition | null;
  return [["Stock DropZone", ...what, ...(condition ? [CONDITION_LABELS[condition]] : [])].join(" · "), `au ${day.split("-").reverse().join("/")}`].join(" ");
}

// Les choix faits, en une ligne, sous le titre.
export function filtersText(products: SheetProduct[], filters: Filters, sortBy: SortBy): string {
  const choices = choicesOf(products, filters);
  const hidden = new Set(filters.hidden);
  // « toutes » quand rien n'est décoché à ce niveau, sinon la liste de ce qui reste coché.
  const level = (label: string, items: Choice[], plural: string) => {
    const kept = items.filter((item) => !hidden.has(item.key));
    return `${label} : ${kept.length === items.length ? plural : list(unique(kept.map((item) => item.label)))}`;
  };
  return [
    `Catégories : ${filters.categories.length === choices.categories.length ? "toutes" : list(filters.categories)}`,
    level("Marques", choices.brands, "toutes"),
    level("Séries", choices.series, "toutes"),
    level("Modèles", choices.models, "tous"),
    `État : ${list(filters.conditions.map((condition) => (condition === "new" ? "neuf" : "occasion")))}`,
    filters.stock.length === 2 ? "En stock et épuisés" : filters.stock[0] === "in" ? "En stock seulement" : "Épuisés seulement",
    filters.statuses.length === 2 ? "En ligne et brouillons" : filters.statuses[0] === "published" ? "En ligne seulement" : "Brouillons seulement",
    `Ordre : ${SORTS.find((sort) => sort.key === sortBy)?.label.toLowerCase()}`,
  ].join(" · ");
}
