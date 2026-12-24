// Les filtres de la page Accessoires (refonte du 12/11, le même système que les appareils le 24/12), sans React : le type
// (Chargeurs, Coques…), la marque (Anker…), le budget et l'ordre, lus et écrits dans l'adresse pour qu'un lien copié rouvre la
// même liste. Tout vient du catalogue de l'API : rien n'est écrit pour un type précis.
import { findLibraryLogo } from "@/config/brandLogos";
import { type Budget, budgetFrom, budgetSearch, budgetShort, inBudget, nearestOutside } from "@/features/shop/budget";
import type { PickerOption } from "@/features/shop/filterOptions";
import { type Applied, inOrder, isStartOrder, type Order, orderFrom, orderOf } from "@/features/shop/results";
import type { AccessoryCatalog, AccessoryItem } from "@/types/api";

// `null` : pas choisi. Sans aucun choix, la page montre la vitrine des types.
export type AccessoryFilters = { type: string | null; maker: string | null; budget: Budget | null; order: Order | null };
export const NO_FILTER: AccessoryFilters = { type: null, maker: null, budget: null, order: null };
// Tous les types ensemble : un choix comme un autre, il montre tout.
export const ALL_TYPES = "tous";

export const isSearching = (filters: AccessoryFilters) => Object.values(filters).some((choice) => choice !== null);

// Un choix change. Enlever le dernier filtre ne ramène pas à la vitrine (24/12, demande de Mehdi) : on voit tous les accessoires.
// Seul « Tout effacer » y ramène.
export function changeFilters(filters: AccessoryFilters, part: Partial<AccessoryFilters>): AccessoryFilters {
  const next = { ...filters, ...part };
  return isSearching(next) ? next : { ...next, type: ALL_TYPES };
}

// Les accessoires qui répondent. Le budget et l'ordre jugent le prix écrit sur la carte ; une rupture passe après tout le reste.
export function findAccessories(catalog: AccessoryCatalog, { type, maker, budget, order }: AccessoryFilters): AccessoryItem[] {
  const found = catalog.products.filter((item) => (!type || type === ALL_TYPES || item.type === type) && (!maker || item.maker?.slug === maker) && (!budget || inBudget(item.minPrice, budget)));
  return inOrder(found, order, (item) => item.minPrice).toSorted((a, b) => Number(b.inStock) - Number(a.inStock));
}

// La marque affine en dernier : sans aucun résultat, elle laisse la place à « Toutes les marques ».
export const keptMaker = (catalog: AccessoryCatalog, filters: AccessoryFilters): AccessoryFilters =>
  filters.maker && findAccessories(catalog, filters).length === 0 ? { ...filters, maker: null } : filters;

// Les filtres de l'adresse (`?type=coques&marque=samsung`). Un type inconnu du catalogue est ramené à « Tous ».
export function readFilters(address: URLSearchParams, catalog: AccessoryCatalog): AccessoryFilters {
  const type = [ALL_TYPES, ...catalog.types.map(({ slug }) => slug)].find((slug) => slug === address.get("type")) ?? null;
  return keptMaker(catalog, { type, maker: address.get("marque"), budget: budgetFrom(address), order: orderFrom(address.get("tri")) });
}

export function filtersHref(categorySlug: string, { type, maker, budget = null, order }: Partial<AccessoryFilters>, page = 1): string {
  const query = new URLSearchParams({
    ...(type ? { type } : {}),
    ...(maker ? { marque: maker } : {}),
    ...(order ? { tri: orderOf(order).step } : {}),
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

// Les listes ne proposent que ce qui a un résultat, avec son nombre. Le type passe avant la marque : elle ne change pas ses nombres.
export function typeOptions(catalog: AccessoryCatalog, filters: AccessoryFilters): PickerOption[] {
  const line = (value: string | null, label: string) => ({ value, label, detail: String(findAccessories(catalog, { ...filters, type: value, maker: null }).length), logoUrl: null });
  return [line(null, "Tous les types"), ...catalog.types.map(({ slug, name }) => line(slug, name)).filter((option) => option.detail !== "0" || option.value === filters.type)];
}

// Vide quand aucun accessoire n'a de marque (les verres incassables) : le champ ne s'affiche pas.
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
    return `${keys.map((key, index) => (index === 0 ? key : key.toLowerCase())).join(" et ")} au choix`;
  }
  const values = keys.length ? item.options[keys[0]] : [];
  if (values.length === 0) return "";
  if (values.length === 1) return values[0];
  if (values.length === 2) return joinValues(values, (a, b) => `${a} ou ${b}`);
  return joinValues(values, (a, b) => `De ${a} à ${b}`);
}

// Les tuiles de la page sans type choisi (18/12, demande de Mehdi : trop d'accessoires pour tout montrer d'un coup). Un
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
