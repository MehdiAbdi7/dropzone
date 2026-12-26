// Les filtres de la page Accessoires (refonte du 12/11, le même système que les appareils le 24/12), sans React : le type
// (Chargeurs, Coques…), la marque (Anker…), le budget et l'ordre, lus et écrits dans l'adresse pour qu'un lien copié rouvre la
// même liste. Tout vient du catalogue de l'API : rien n'est écrit pour un type précis.
import { findLibraryLogo } from "@/config/brandLogos";
import { type Budget, budgetFrom, budgetSearch, budgetShort, inBudget, nearestOutside } from "@/features/shop/budget";
import type { PickerOption } from "@/features/shop/filterOptions";
import { type Applied, inOrder, isStartOrder, type Order, orderFrom, orderOf } from "@/features/shop/results";
import type { AccessoryCatalog, AccessoryItem } from "@/types/api";

// `null` : pas choisi. Le type l'est toujours (readFilters), sauf si la catégorie est vide.
export type AccessoryFilters = { type: string | null; maker: string | null; budget: Budget | null; order: Order | null; available?: boolean };
export const NO_FILTER: AccessoryFilters = { type: null, maker: null, budget: null, order: null, available: true };

// Les accessoires qui répondent. Le budget et l'ordre jugent le prix écrit sur la carte ; une rupture passe après tout le reste.
export function findAccessories(catalog: AccessoryCatalog, { type, maker, budget, order, available }: AccessoryFilters): AccessoryItem[] {
  const found = catalog.products.filter((item) => (!type || item.type === type) && (!maker || item.maker?.slug === maker) && (!budget || inBudget(item.minPrice, budget)) && (!available || item.inStock));
  return inOrder(found, order, (item) => item.minPrice).toSorted((a, b) => Number(b.inStock) - Number(a.inStock));
}

// La marque affine en dernier : sans aucun résultat, elle laisse la place à « Toutes les marques ».
export const keptMaker = (catalog: AccessoryCatalog, filters: AccessoryFilters): AccessoryFilters =>
  filters.maker && findAccessories(catalog, filters).length === 0 ? { ...filters, maker: null } : filters;

const shownTypes = ({ types, products }: AccessoryCatalog) => types.filter(({ slug }) => products.some((item) => item.type === slug));

// Les filtres de l'adresse (`?type=coques&marque=samsung`). Il n'y a pas de « Tous les types » (25/12, demande de Mehdi) : à l'arrivée le
// premier est ouvert, et les puces au-dessus disent qu'il y en a d'autres.
export function readFilters(address: URLSearchParams, catalog: AccessoryCatalog): AccessoryFilters {
  const types = shownTypes(catalog);
  const type = (types.find(({ slug }) => slug === address.get("type")) ?? types[0])?.slug ?? null;
  return keptMaker(catalog, { type, maker: address.get("marque"), budget: budgetFrom(address), order: orderFrom(address.get("tri")), available: address.get("dispo") !== "0" });
}

export function filtersHref(categorySlug: string, { type, maker, budget = null, order, available }: Partial<AccessoryFilters>, page = 1): string {
  const query = new URLSearchParams({
    ...(type ? { type } : {}),
    ...(maker ? { marque: maker } : {}),
    ...(order ? { tri: orderOf(order).step } : {}),
    ...(available === false ? { dispo: "0" } : {}),
    ...(page > 1 ? { page: String(page) } : {}),
  });
  const filters = budgetSearch(query.toString(), budget);
  return `/boutique/${categorySlug}${filters ? `?${filters}` : ""}`;
}

const makersOf = (catalog: AccessoryCatalog) => [...new Map(catalog.types.flatMap(({ makers }) => makers).map((maker) => [maker.slug, maker])).values()];

// Les filtres en cours, chacun avec ce qu'il faut changer pour l'enlever. L'ordre de départ ne filtre rien ; le type a son propre
// champ, toujours visible.
export function appliedFilters(catalog: AccessoryCatalog, { maker, budget, order }: AccessoryFilters): Applied<AccessoryFilters>[] {
  return [
    ...(maker ? [{ label: makersOf(catalog).find(({ slug }) => slug === maker)?.name ?? maker, without: { maker: null } }] : []),
    ...(budget ? [{ label: budgetShort(budget), without: { budget: null } }] : []),
    ...(isStartOrder(order) ? [] : [{ label: orderOf(order).label, without: { order: null } }]),
  ];
}

// Une puce par type, avec son nombre d'articles. Elles ne bougent jamais : un budget change seulement les nombres. Le type passe avant la
// marque, qui n'y change rien.
export const typeChips = (catalog: AccessoryCatalog, filters: AccessoryFilters) =>
  shownTypes(catalog).map(({ slug, name }) => ({ value: slug, label: name, count: findAccessories(catalog, { ...filters, type: slug, maker: null }).length }));

// Seulement les marques qui ont un résultat, avec leur nombre. Vide quand aucun accessoire n'a de marque (les verres incassables) : le champ ne s'affiche pas.
export function makerOptions(catalog: AccessoryCatalog, filters: AccessoryFilters): PickerOption[] {
  const count = (maker: string | null) => String(findAccessories(catalog, { ...filters, maker }).length);
  const makers = makersOf(catalog)
    // Sans logo choisi dans le back-office, celui de la bibliothèque s'il existe.
    .map(({ slug, name, logoUrl }) => ({ value: slug, label: name, detail: count(slug), logoUrl: logoUrl ?? findLibraryLogo(name) }))
    .filter((option) => option.detail !== "0");
  return makers.length === 0 ? [] : [{ value: null, label: "Toutes les marques", detail: count(null), logoUrl: null }, ...makers];
}

// Rien ne rentre dans le budget : le prix le plus proche.
export function nearestPrice(catalog: AccessoryCatalog, { budget, ...filters }: AccessoryFilters): number | null {
  if (!budget) return null;
  return nearestOutside(findAccessories(catalog, { ...filters, budget: null, maker: null }).map((item) => item.minPrice), budget);
}

// « 25 W » et « 45 W » donnent « 25 ou 45 W » ; sans unité commune, les valeurs entières.
function joinValues(values: string[], word: (first: string, last: string) => string): string {
  const [first, last] = [values[0], values[values.length - 1]];
  const unit = (value: string) => value.match(/^[\d,.]+ (.+)$/)?.[1];
  if (unit(first) && unit(first) === unit(last)) {
    return `${word(first.split(" ")[0], last.split(" ")[0])} ${unit(first)}`;
  }
  return word(first, last);
}

// La petite ligne de la carte, sous le nom : ce qu'on choisira dans la fenêtre.
export function accessoryHint(item: AccessoryItem): string {
  const sizes = item.options["Taille de l'écran"];
  if (sizes) {
    return `${sizes.length} tailles d'écran`;
  }
  const models = item.options["Modèle"];
  if (models) {
    return `${models.length} modèle${models.length > 1 ? "s" : ""}`;
  }
  const keys = Object.keys(item.options);
  if (keys.length > 1) {
    return `${new Intl.ListFormat("fr").format(keys.map((key, index) => (index === 0 ? key : key.toLowerCase())))} au choix`;
  }
  const values = keys.length ? item.options[keys[0]] : [];
  if (values.length === 0) return "";
  if (values.length === 1) return values[0];
  if (values.length === 2) return joinValues(values, (a, b) => `${a} ou ${b}`);
  return joinValues(values, (a, b) => `De ${a} à ${b}`);
}

// Les affiches des types, au Comptoir et dans la Vitrine du back-office. Un
// type sans article n'a pas de tuile. Son affiche, ou à défaut ses photos sur le socle. À défaut encore, la photo d'un pack (bloc + câble, demande de Mehdi), qui montre mieux le type,
// sinon la première de ses articles qui en a une.
export function typeTiles(catalog: AccessoryCatalog) {
  return catalog.types.flatMap(({ slug, name, coverUrl = null, photos }) => {
    const list = catalog.products.filter((product) => product.type === slug);
    if (list.length === 0) return [];
    const shown = list.filter((product) => product.image);
    const image = (shown.find((product) => product.name.startsWith("Pack")) ?? shown[0])?.image ?? null;
    return [{ slug, name, count: list.length, minPrice: Math.min(...list.map((product) => product.minPrice)), image, coverUrl, photos }];
  });
}
