// La recherche par besoin (24/12, demande de Mehdi : « hors budget » et « pas de gaming » étaient moches) : la page d'une catégorie
// montre les APPAREILS qui répondent, toutes marques ensemble.
// Tout se juge appareil par appareil : avant, une série avec un PC gaming cher et un PC de bureau pas cher répondait à
// « gaming pas cher ». Ce qui ne répond pas n'est montré nulle part. Sans React.
import { CONDITION_LABELS } from "@/config/catalog";
import type { BrandSeries, DeviceOffer, ProductCard, SeriesDevice, ProductKind } from "@/types/api";
import { type Budget, budgetFrom, budgetSearch, budgetShort, inBudget, nearestOutside } from "./budget";
import { startColor } from "./cardColors";
import { byVariant } from "./variantViewerRules";
import { OTHERS, type PickerOption } from "./filterOptions";
import type { JourneyCondition } from "./journey";
import { STATE_STEPS } from "./links";
import { type Applied, inOrder, isStartOrder, type Order, orderFrom, orderOf } from "./results";
import { matchesUsage, USAGE_GROUPS, usageFrom } from "./usage";

// Partout, `null` : le client n'a rien choisi. Sans état choisi, on voit le neuf et l'occasion ensemble.
export type Search = { condition: JourneyCondition | null; usage: string | null; budget: Budget | null; brand: string | null; series: string | null; order: Order | null };
// Sans la marque : elle est dans le chemin de l'adresse.
export type Need = Omit<Search, "brand">;
export const NO_NEED: Need = { condition: null, usage: null, budget: null, series: null, order: null };
// `allColors` : sa carte n'a pas de ronds, elle montre toutes ses couleurs ensemble (PC et tablettes).
export type FoundDevice = SeriesDevice & { brand: string; series: string | null; allColors?: boolean };
// L'usage, l'état et le prix le plus proche se jugent toutes marques ensemble : la marque et sa série affinent, elles passent après.
const EVERY_BRAND = { brand: null, series: null };
// Un appareil qui répond : `offers` n'a plus que ses offres dans cet état et ce budget, `stock` les a toutes ; `budget` dit lesquelles
// y rentrent (cardColors.ts).
export type Match = FoundDevice & { stock: DeviceOffer[]; budget: Budget | null };

export const conditionFrom = (step: string | null): JourneyCondition | null => (["new", "refurbished"] as const).find((state) => STATE_STEPS[state] === step) ?? null;

// Un choix change. Une série appartient à sa marque : changer de marque l'enlève.
export const changeSearch = (search: Search, part: Partial<Search>): Search => ({ ...search, ...("brand" in part ? { series: null } : {}), ...part });

// `?serie=toutes` : toutes les marques, écrit dans l'adresse pour ne pas retomber sur la série d'arrivée.
export const ALL_SERIES = "toutes";

// Ce que demande l'adresse. En arrivant sur les smartphones sans rien demander (`arrival`), la série la plus récente est choisie
// (24/12, demande de Mehdi : triés par prix, les iPhone 18 et 17 se mélangeaient sans qu'on comprenne) : la première de la première
// marque, comme elles sont rangées au Catalogue. La croix de la série, ou de la marque, montre le reste.
export function askedSearch(groups: BrandSeries[], need: Need, brand: string | null, arrival: boolean): Search {
  const bare = arrival && brand === null && Object.values(need).every((value) => value === null);
  const newest = bare ? groups.flatMap(({ brand, series }) => series.filter((one) => one.devices?.length).map((one) => ({ brand: brand.slug, series: one.slug })))[0] : undefined;
  return { ...need, brand, series: need.series === ALL_SERIES ? null : need.series, ...newest };
}

// Tout vit dans l'adresse (`?etat=neuf&usage=gaming&min=…`) : un lien copié rouvre la recherche, « précédent » la défait, et une
// autre catégorie repart de zéro.
export const needFrom = (address: URLSearchParams): Need => ({
  condition: conditionFrom(address.get("etat")),
  usage: usageFrom(address.get("usage")),
  budget: budgetFrom(address),
  series: address.get("serie") || null,
  order: orderFrom(address.get("tri")),
});
export function searchQuery({ condition, usage, budget, series, order }: Need, page = 1): string {
  const query = new URLSearchParams({
    ...(condition ? { etat: STATE_STEPS[condition] } : {}),
    ...(usage ? { usage } : {}),
    ...(series ? { serie: series } : {}),
    ...(order ? { tri: orderOf(order).step } : {}),
    ...(page > 1 ? { page: String(page) } : {}),
  });
  return budgetSearch(query.toString(), budget);
}

// Tous les appareils en stock d'une catégorie, chacun avec sa marque et sa série. Un produit sans marque n'a que ses deux prix « dès ».
export function allDevices(groups: BrandSeries[], others: Pick<ProductCard, "name" | "slug" | "image" | "newFrom" | "refurbishedFrom">[], kind?: ProductKind): FoundDevice[] {
  const allColors = kind !== undefined && byVariant(kind);
  const offer = (condition: DeviceOffer["condition"], price: number | null) => (price === null ? [] : [{ condition, price, options: {} }]);
  return [
    ...groups.flatMap(({ brand, series }) => series.flatMap((one) => (one.devices ?? []).map((device) => ({ ...device, brand: brand.slug, series: one.slug, allColors })))),
    ...others
      .map(({ name, slug, image, newFrom, refurbishedFrom }) => ({ name, slug, image, brand: OTHERS, series: null, maker: null, offers: [...offer("new", newFrom), ...offer("refurbished", refurbishedFrom)] }))
      .filter((device) => device.offers.length > 0),
  ];
}

export const hasUsages = (devices: FoundDevice[]) => devices.some((device) => device.usage);

// Les prix écrits sur la carte d'un appareil quand elle arrive, un par état : le moins cher de sa couleur de départ, ou de toutes
// quand elle n'a pas de ronds.
function shownPrices(device: Match): number[] {
  const color = device.allColors ? null : startColor(device);
  const own = device.offers.filter((offer) => color === null || offer.options.Couleur === color);
  return (["new", "refurbished"] as const).flatMap((state) => own.find((offer) => offer.condition === state)?.price ?? []);
}

// Les appareils qui répondent, avec leurs seules offres dans cet état et ce budget, de la moins chère à la plus chère. Le tri par prix
// suit ce qu'on lit (24/12, remarque de Mehdi) : du plus cher au moins cher, le plus haut des deux prix de la carte ; dans l'autre sens,
// le plus bas. Rangé sur le seul prix de l'occasion, le neuf d'à côté remontait d'un modèle à l'autre.
export function findDevices(devices: FoundDevice[], { condition, usage, budget, brand, series, order }: Search): Match[] {
  const found = devices
    .filter((device) => matchesUsage(device.usage, usage) && (brand === null || device.brand === brand) && (series === null || device.series === series))
    .map((device) => ({ ...device, budget, stock: device.offers, offers: device.offers.filter((offer) => (condition === null || offer.condition === condition) && (budget === null || inBudget(offer.price, budget))).sort((a, b) => a.price - b.price) }))
    .filter((device) => device.offers.length > 0);
  return inOrder(found, order, (device) => (order === "price" ? device.offers[0].price : Math.max(...shownPrices(device))));
}

// Les filtres en cours, chacun avec ce qu'il faut changer pour l'enlever. L'ordre de départ ne filtre rien. La marque a son propre champ, toujours visible ; la série s'ajoute avec son nom (DeviceFilters).
export function appliedFilters({ condition, usage, budget, order }: Need): Applied<Need>[] {
  return [
    ...(condition ? [{ label: CONDITION_LABELS[condition], without: { condition: null } }] : []),
    ...(usage ? [{ label: USAGE_GROUPS.find(({ slug }) => slug === usage)?.label ?? usage, without: { usage: null } }] : []),
    ...(budget ? [{ label: budgetShort(budget), without: { budget: null } }] : []),
    ...(isStartOrder(order) ? [] : [{ label: orderOf(order).label, without: { order: null } }]),
  ];
}

// La marque et la série restent choisies tant qu'elles ont de quoi répondre. Sinon la série s'efface la première, puis la marque : on
// montre toujours quelque chose quand il y a quelque chose à montrer. Une série sans sa marque (adresse recopiée) ne compte pas.
export function settle(devices: FoundDevice[], search: Search): Search {
  const brandOnly = { ...search, series: null };
  return (search.brand ? [search, brandOnly] : []).find((one) => findDevices(devices, one).length > 0) ?? { ...search, ...EVERY_BRAND };
}

// Combien d'appareils on verra avec ce budget, la marque et la série comprises : le nombre écrit sur le bouton de sa fenêtre.
export const countDevices = (devices: FoundDevice[], search: Search) => findDevices(devices, settle(devices, search)).length;

export function brandOptions(groups: BrandSeries[], devices: FoundDevice[], search: Search): PickerOption[] {
  const count = (brand: string | null) => findDevices(devices, { ...search, brand, series: null }).length;
  const brands = [...groups.map(({ brand }) => ({ value: brand.slug, label: brand.name, logoUrl: brand.logoUrl })), { value: OTHERS, label: "Autres", logoUrl: null }];
  return [
    { value: null, label: "Toutes les marques", detail: String(count(null)), logoUrl: null },
    ...brands.map((brand) => ({ ...brand, detail: String(count(brand.value)) })).filter((brand) => brand.detail !== "0"),
  ];
}

// Les séries de la marque choisie (24/12, demande de Mehdi), celles qui ont un résultat. Vide sans marque, ou sans série (« Autres »).
export function seriesOptions(groups: BrandSeries[], devices: FoundDevice[], search: Search): PickerOption[] {
  const group = groups.find(({ brand }) => brand.slug === search.brand);
  if (!group) return [];
  const line = (value: string | null, label: string) => ({ value, label, detail: String(findDevices(devices, { ...search, series: value }).length), logoUrl: null });
  return [line(null, "Toutes les séries"), ...group.series.map(({ slug, name }) => line(slug, name)).filter((option) => option.detail !== "0")];
}

// Chaque usage et combien d'appareils y répondent, toutes marques ensemble, même quand une marque est choisie : l'usage passe avant
// elle, son nombre ne bouge pas.
export const usageCounts = (devices: FoundDevice[], search: Search) => USAGE_GROUPS.map((group) => ({ ...group, count: findDevices(devices, { ...search, ...EVERY_BRAND, usage: group.slug }).length }));

// Un état se choisit seulement s'il a de quoi répondre à l'usage et au budget déjà choisis.
export const hasCondition = (devices: FoundDevice[], search: Search, condition: JourneyCondition) => findDevices(devices, { ...search, ...EVERY_BRAND, condition }).length > 0;

// Rien ne rentre dans le budget : le prix le plus proche parmi les appareils de cet état et de cet usage.
export function nearestPrice(devices: FoundDevice[], { budget, ...search }: Search): number | null {
  if (!budget) return null;
  return nearestOutside(findDevices(devices, { ...search, ...EVERY_BRAND, budget: null }).flatMap((device) => device.offers.map((offer) => offer.price)), budget);
}

// Le lien d'une offre : la fiche ouverte sur cet appareil, dans son état et sa couleur. Un produit sans marque n'a pas de référence.
export function offerHref(slug: string, { condition, reference, options }: DeviceOffer): string {
  const query = new URLSearchParams({ etat: STATE_STEPS[condition], ...(options.Couleur ? { couleur: options.Couleur } : {}), ...(reference ? { variante: reference } : {}) });
  return `/produits/${slug}/couleurs?${query}`;
}
