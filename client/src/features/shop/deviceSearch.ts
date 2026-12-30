// La recherche par besoin (24/12, demande de Mehdi : « hors budget » et « pas de gaming » étaient moches) : la page d'une catégorie
// montre les APPAREILS qui répondent, toutes marques ensemble.
// Tout se juge appareil par appareil : avant, une série avec un PC gaming cher et un PC de bureau pas cher répondait à
// « gaming pas cher ». Ce qui ne répond pas n'est montré nulle part. Sans React.
import { findLibraryLogo } from "@/config/brandLogos";
import { CONDITION_LABELS } from "@/config/catalog";
import type { BrandSeries, DeviceOffer, ProductCard, SeriesDevice, ProductKind } from "@/types/api";
import { type Budget, budgetFrom, budgetSearch, budgetShort, inBudget, nearestOutside } from "./budget";
import { sideStart } from "./cardColors";
import { byVariant } from "./variantViewerRules";
import { OTHERS, type PickerOption } from "./filterOptions";
import type { JourneyCondition } from "./journey";
import { STATE_STEPS } from "./links";
import { tierOf } from "./modelTier";
import { type Applied, inOrder, isStartOrder, type Order, orderFrom, orderOf, ORDERS, type Orders, RANGE_ORDERS, RANGE_SECOND } from "./results";
import { matchesUsage, pickedUsages, USAGE_TIERS, usageFrom, type UsageGroup, usageGroups, usageSlug, usageText, variantUsage } from "./usage";

// Partout, `null` : le client n'a rien choisi. Sans état choisi, on voit le neuf et l'occasion ensemble.
export type Search = { condition: JourneyCondition | null; usage: string | null; budget: Budget | null; brand: string | null; series: string | null; order: Order | null; available?: boolean };
// Sans la marque : elle est dans le chemin de l'adresse.
export type Need = Omit<Search, "brand">;
export const NO_NEED: Need = { condition: null, usage: null, budget: null, series: null, order: null, available: true };
// `allColors` : sa carte n'a pas de ronds, elle montre toutes ses couleurs ensemble (PC et tablettes).
// `seriesRank` : la place de sa série dans le tri par gamme.
export type FoundDevice = SeriesDevice & { brand: string; series: string | null; allColors?: boolean; seriesRank?: number };
// Le tri proposé, le premier étant celui de départ (27/12, demandes de Mehdi). Sans usage ni marque : le prix décroissant, sans tri par
// gamme. Un usage sans gamme : le prix décroissant aussi, le tri par gamme à côté. Un usage avec sa gamme, ou une marque seule : par
// gamme d'office.
export function ordersOf(devices: Pick<FoundDevice, "brand" | "seriesRank">[], brand: string | null, usage: string | null): Orders {
  if (usage) return usage.includes(".") ? RANGE_ORDERS : RANGE_SECOND;
  return devices.some((device) => device.brand === brand && device.seriesRank !== undefined) ? RANGE_ORDERS : ORDERS;
}
// L'usage, l'état et le prix le plus proche se jugent toutes marques ensemble : la marque et sa série affinent, elles passent après.
const EVERY_BRAND = { brand: null, series: null };
// Un appareil qui répond : `offers` n'a plus que ses offres dans cet état et ce budget, `stock` les a toutes ; `budget` dit lesquelles
// y rentrent (cardColors.ts).
// `wanted` : l'usage cherché, pour que la carte montre la configuration qui y répond.
export type Match = FoundDevice & { stock: DeviceOffer[]; budget: Budget | null; wanted?: string | null };

// Un usage seul se lit sur le PC ; avec sa gamme, sur chacune de ses configurations.
export const offerFits = (device: Pick<FoundDevice, "usage">, offer: DeviceOffer, wanted: string | null): boolean => matchesUsage(variantUsage(device.usage, offer.usage), wanted);
const answers = (device: FoundDevice, wanted: string): boolean => (wanted.includes(".") ? device.offers.some((offer) => offerFits(device, offer, wanted)) : matchesUsage(device.usage, wanted));

// On n'en a plus : la Boutique le montre quand même, « Pas disponible » (25/12, demande de Mehdi : on y vient aussi pour regarder).
export const isSoldOut = ({ stock }: Pick<Match, "stock">) => stock.length === 0;

// Où on l'a, écrit sur la photo du modèle (25/12, demande de Mehdi) ; `null` : épuisé.
export function availableIn({ stock }: Pick<Match, "stock">): string | null {
  const states = [stock.some(({ condition }) => condition === "new") ? "en neuf" : null, stock.some(({ condition }) => condition === "refurbished") ? "en occasion" : null].filter(Boolean);
  return states.length > 0 ? `Disponible ${states.join(" et ")}` : null;
}

export const conditionFrom = (step: string | null): JourneyCondition | null => (["new", "refurbished"] as const).find((state) => STATE_STEPS[state] === step) ?? null;

// Un choix change. Une série appartient à sa marque : changer de marque l'enlève. Changer de marque ou d'usage remet le tri de
// départ (ordersOf).
export const changeSearch = (search: Search, part: Partial<Search>): Search => ({ ...search, ...("brand" in part ? { series: null, order: null } : {}), ...("usage" in part ? { order: null } : {}), ...part });

// Tout vit dans l'adresse (`?etat=neuf&usage=gaming&min=…`) : un lien copié rouvre la recherche, « précédent » la défait, et une
// autre catégorie repart de zéro.
export const needFrom = (address: URLSearchParams): Need => ({
  condition: conditionFrom(address.get("etat")),
  usage: usageFrom(address.get("usage")),
  budget: budgetFrom(address),
  series: address.get("serie") || null,
  order: orderFrom(address.get("tri")),
  // Le bouton « Dispo » (26/12, demande de Mehdi) : allumé d'office, `?dispo=0` l'éteint.
  available: address.get("dispo") !== "0",
});
export function searchQuery({ condition, usage, budget, series, order, available }: Need, page = 1): string {
  const query = new URLSearchParams({
    ...(condition ? { etat: STATE_STEPS[condition] } : {}),
    ...(usage ? { usage } : {}),
    ...(series ? { serie: series } : {}),
    ...(order ? { tri: orderOf(order, RANGE_ORDERS).step } : {}),
    ...(available === false ? { dispo: "0" } : {}),
    ...(page > 1 ? { page: String(page) } : {}),
  });
  return budgetSearch(query.toString(), budget);
}

// Tous les appareils d'une catégorie, épuisés compris, chacun avec sa marque et sa série. Un produit sans marque n'a que ses deux prix « dès ».
export function allDevices(groups: BrandSeries[], others: Pick<ProductCard, "name" | "slug" | "image" | "newFrom" | "refurbishedFrom">[], kind?: ProductKind): FoundDevice[] {
  const allColors = kind !== undefined && byVariant(kind);
  const offer = (condition: DeviceOffer["condition"], price: number | null) => (price === null ? [] : [{ condition, price, options: {} }]);
  return [
    // Les séries par gamme : les marques comme au Catalogue, puis la meilleure série (iPad Pro avant iPad), puis leur ordre (la plus
    // récente d'abord).
    ...groups.flatMap(({ brand, series }, brandAt) =>
      series.flatMap((one, seriesAt) => {
        const seriesRank = kind ? brandAt * 10_000 + (10 - tierOf(one.name)) * 100 + seriesAt : undefined;
        return (one.devices ?? []).map((device) => ({ ...device, brand: brand.slug, series: one.slug, allColors, seriesRank }));
      }),
    ),
    ...others.map(({ name, slug, image, newFrom, refurbishedFrom }) => ({ name, slug, image, brand: OTHERS, series: null, maker: null, offers: [...offer("new", newFrom), ...offer("refurbished", refurbishedFrom)] })),
  ];
}

export const hasUsages = (devices: FoundDevice[]) => devices.some((device) => device.usage);

// Les prix écrits sur la carte d'un appareil quand elle arrive, un par état : le moins cher de la couleur de départ de cet état, ou de
// toutes quand elle n'a pas de ronds.
const shownPrices = (device: Match): number[] =>
  (["new", "refurbished"] as const).flatMap((state) => {
    const color = device.allColors ? null : sideStart(device, state);
    return device.offers.find((offer) => offer.condition === state && (color === null || offer.options.Couleur === color))?.price ?? [];
  });

// La meilleure gamme de ses configurations dans l'usage cherché : 2 pour « haut », 0 pour « entrée », -1 sans gamme.
function gradeIn({ usage, offers }: Match, wanted: string): number {
  const [slug] = wanted.split(".");
  const grades = offers.flatMap((offer) =>
    pickedUsages(variantUsage(usage, offer.usage))
      .filter((picked) => usageSlug(picked.label) === slug)
      .map((picked) => USAGE_TIERS.findIndex((tier) => tier.slug === picked.tier)),
  );
  return Math.max(-1, ...grades);
}

// Les appareils qui répondent, avec leurs seules offres dans cet état et ce budget, de la moins chère à la plus chère. Le tri par prix
// suit ce qu'on lit (24/12, remarque de Mehdi) : du plus cher au moins cher, le plus haut des deux prix de la carte ; dans l'autre sens,
// le plus bas. Rangé sur le seul prix de l'occasion, le neuf d'à côté remontait d'un modèle à l'autre.
// Un modèle épuisé garde sa place par gamme (25/12, demande de Mehdi : le 17 Pro Max reste le premier de sa série) ; dans les autres
// ordres il passe après tout le reste. Il ne répond ni à un état ni à un budget.
export function findDevices(devices: FoundDevice[], { condition, usage, budget, brand, series, order, available }: Search): Match[] {
  const found = devices
    .filter((device) => (!usage || matchesUsage(device.usage, usage.split(".")[0])) && (brand === null || device.brand === brand) && (series === null || device.series === series))
    .map((device) => ({ ...device, budget, wanted: usage, stock: device.offers, offers: device.offers.filter((offer) => offerFits(device, offer, usage) && (condition === null || offer.condition === condition) && (budget === null || inBudget(offer.price, budget))).sort((a, b) => a.price - b.price) }))
    .filter((device) => device.offers.length > 0 || (!available && isSoldOut(device) && condition === null && budget === null && !usage?.includes(".")));
  const price = (device: Match) => (order === "price" ? Math.min : Math.max)(...shownPrices(device));
  const orders = ordersOf(devices, brand, usage);
  if (orderOf(order, orders).value !== "range") return inOrder(found, order, price).toSorted((a, b) => Number(isSoldOut(a)) - Number(isSoldOut(b)));
  // Série par série, du meilleur modèle au plus simple ; dans la même gamme, par le nom (M4 avant M3), jamais par le prix : un
  // modèle épuisé n'en a pas, il perdrait sa place.
  // Une puce Max passe avant une Pro, ce que l'alphabet ne sait pas.
  const byName = (a: Match, b: Match) => b.name.replace(/\bMax\b/, "zMax").localeCompare(a.name.replace(/\bMax\b/, "zMax"), "fr", { numeric: true });
  const rank = (device: Match) => device.seriesRank ?? Number.MAX_SAFE_INTEGER;
  // Un usage choisi (27/12, demandes de Mehdi) : or, puis argent, puis bronze pour cet usage, et dans chaque gamme le plus cher d'abord.
  // Les séries ne comptent alors plus, même avec une marque.
  if (usage) return found.toSorted((a, b) => gradeIn(b, usage) - gradeIn(a, usage) || price(b) - price(a) || byName(a, b));
  return found.toSorted((a, b) => rank(a) - rank(b) || tierOf(b.name) - tierOf(a.name) || byName(a, b));
}

// Les filtres en cours, chacun avec ce qu'il faut changer pour l'enlever. L'ordre de départ ne filtre rien. La marque a son propre champ, toujours visible ; la série s'ajoute avec son nom (DeviceFilters).
export function appliedFilters({ condition, usage, budget, order }: Need, orders: Orders = ORDERS, usages: UsageGroup[] = []): Applied<Need>[] {
  return [
    ...(condition ? [{ label: CONDITION_LABELS[condition], without: { condition: null } }] : []),
    ...(usage ? [{ label: usageText(usage, usages), without: { usage: null } }] : []),
    ...(budget ? [{ label: budgetShort(budget), without: { budget: null } }] : []),
    ...(isStartOrder(order, orders) ? [] : [{ label: orderOf(order, orders).label, without: { order: null } }]),
  ];
}

// Une série choisie reste, même sans résultat : la page dit qu'il n'y en a pas (24/12, demande de Mehdi). Sans série, la marque reste
// tant qu'elle a de quoi répondre. Une série sans sa marque (adresse recopiée) ou inconnue (`?serie=toutes`, un ancien lien) ne
// compte pas.
export function settle(devices: FoundDevice[], wanted: Search): Search {
  // Un usage qu'aucun PC ne porte (un ancien lien, une valeur renommée) ne filtre pas.
  const search = wanted.usage && !devices.some((device) => answers(device, wanted.usage as string)) ? { ...wanted, usage: null } : wanted;
  if (search.series && devices.some((device) => device.brand === search.brand && device.series === search.series)) return search;
  const brandOnly = { ...search, series: null };
  return search.brand && findDevices(devices, brandOnly).length > 0 ? brandOnly : { ...search, ...EVERY_BRAND };
}

// Le client change un filtre. Une marque choisie montre toutes ses séries (26/12, demande de Mehdi : rien n'est choisi d'office) ; le tri
// par gamme commence déjà par son meilleur modèle. Un usage se compte toutes marques ensemble : si la série choisie n'en a pas, on montre
// tous les appareils qui y répondent.
export function nextSearch(devices: FoundDevice[], search: Search, part: Partial<Search>): Search {
  const next = changeSearch(search, part);
  return settle(devices, part.usage && findDevices(devices, next).length === 0 ? { ...next, series: null } : next);
}

// Rien dans la série choisie : ce qui manque, dit en clair. `accent` : la fin de la phrase, en rouge à l'écran.
export function emptySeriesTitle({ condition, budget }: Need, series: string) {
  const what = condition === "refurbished" ? "Pas d'occasion" : condition === "new" ? "Pas de neuf scellé" : "Rien de ce type";
  return { title: `${what} en ${series}`, accent: budget ? "à ce prix" : "pour le moment" };
}

// Combien d'appareils on verra avec ce budget, la marque et la série comprises : le nombre écrit sur le bouton de sa fenêtre.
export const countDevices = (devices: FoundDevice[], search: Search) => findDevices(devices, settle(devices, search)).length;

export function brandOptions(groups: BrandSeries[], devices: FoundDevice[], search: Search): PickerOption[] {
  const count = (brand: string | null) => findDevices(devices, { ...search, brand, series: null }).length;
  const brands = [...groups.map(({ brand }) => ({ value: brand.slug, label: brand.name, logoUrl: brand.logoUrl ?? findLibraryLogo(brand.name) })), { value: OTHERS, label: "Autres", logoUrl: null }];
  return [
    { value: null, label: "Toutes les marques", detail: String(count(null)), logoUrl: null },
    ...brands.map((brand) => ({ ...brand, detail: String(count(brand.value)) })).filter((brand) => brand.detail !== "0" || brand.value === search.brand),
  ];
}

// Les séries de la marque choisie (24/12, demande de Mehdi), celles qui ont un résultat. Vide sans marque, ou sans série (« Autres »).
export function seriesOptions(groups: BrandSeries[], devices: FoundDevice[], search: Search): PickerOption[] {
  const group = groups.find(({ brand }) => brand.slug === search.brand);
  if (!group) return [];
  const line = (value: string | null, label: string) => ({ value, label, detail: String(findDevices(devices, { ...search, series: value }).length), logoUrl: null });
  return [line(null, "Toutes les séries"), ...group.series.map(({ slug, name }) => line(slug, name)).filter((option) => option.detail !== "0" || option.value === search.series)];
}

// Chaque usage et combien d'appareils y répondent, toutes marques ensemble, même quand une marque est choisie : l'usage passe avant
// elle, son nombre ne bouge pas.
export const usageCounts = (devices: FoundDevice[], search: Search) => usageGroups(devices.map((device) => device.usage)).map((group) => ({ ...group, count: findDevices(devices, { ...search, ...EVERY_BRAND, usage: group.slug }).length }));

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
