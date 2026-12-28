// Ce que toutes les listes de résultats de la Boutique ont en commun (24/12) : l'ordre, les pages, le nom de ce qu'on compte. Les
// appareils (deviceSearch.ts) et les accessoires (features/accessories/filters.ts) s'en servent pareil. Sans React.
import type { ProductKind } from "@/types/api";

// L'ordre des résultats : son nom sur le bouton, sa phrase sous le titre, son mot dans l'adresse (`?tri=`). Le premier est celui de
// départ (24/12, demande de Mehdi) : du plus cher au moins cher.
export const ORDERS = [
  { value: "price-desc", label: "Prix décroissant", sentence: "Du plus cher au moins cher", step: "decroissant" },
  { value: "price", label: "Prix croissant", sentence: "Du moins cher au plus cher", step: "croissant" },
  { value: "name", label: "A à Z", sentence: "De A à Z", step: "a-z" },
  { value: "name-desc", label: "Z à A", sentence: "De Z à A", step: "z-a" },
] as const;
// Un usage ou une marque d'appareils choisis ajoutent le tri par gamme, et c'est alors celui de départ (27/12, demandes de Mehdi ;
// deviceSearch.ts, ordersOf).
export const RANGE_ORDERS = [{ value: "range", label: "Par gamme", sentence: "Du meilleur modèle au plus simple", step: "gamme" }, ...ORDERS] as const;
// Un usage sans gamme choisie (27/12, demande de Mehdi : « je voulais tout afficher ») : on part du prix décroissant, le tri par
// gamme reste proposé juste à côté.
export const RANGE_SECOND = [RANGE_ORDERS[1], RANGE_ORDERS[0], ...ORDERS.slice(1)] as const;
export type Order = (typeof RANGE_ORDERS)[number]["value"];
export type Orders = readonly (typeof RANGE_ORDERS)[number][];
export const orderOf = (value: Order | null, orders: Orders = ORDERS) => orders.find((order) => order.value === value) ?? orders[0];
export const orderFrom = (step: string | null): Order | null => RANGE_ORDERS.find((order) => order.step === step)?.value ?? null;

export function inOrder<T extends { name: string }>(items: T[], order: Order | null, priceOf: (item: T) => number): T[] {
  // `numeric` : iPhone 9 avant iPhone 10.
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, "fr", { numeric: true });
  // Le tri par gamme n'est pas ici : il lui faut la série de l'appareil (findDevices).
  const compare: Record<(typeof ORDERS)[number]["value"], (a: T, b: T) => number> = {
    "price-desc": (a, b) => priceOf(b) - priceOf(a) || byName(a, b),
    price: (a, b) => priceOf(a) - priceOf(b) || byName(a, b),
    name: byName,
    "name-desc": (a, b) => byName(b, a),
  };
  return items.toSorted(compare[orderOf(order).value as keyof typeof compare]);
}

// Le même ordre que sans rien choisir : rien à enlever.
export const isStartOrder = (order: Order | null, orders: Orders = ORDERS) => orderOf(order, orders) === orders[0];

// Un choix en cours : ce qu'il dit, et ce qu'il faut changer pour l'enlever.
export type Applied<Filters> = { label: string; without: Partial<Filters> };

// Jamais toute la liste d'un coup (24/12, demandes de Mehdi ; ProductSlides.tsx). Sur ordinateur, une rangée de 4 : tout tient à
// l'écran. Sur tablette, 6 (deux rangées de trois) ; sur téléphone, 8 (28/12, demande de Mehdi). Le choix se fait dans usePerPage.ts.
export const PER_PAGE = 4;
export const PER_PAGE_TOUCH = 6;
export const PER_PAGE_PHONE = 8;

// La page lue dans l'adresse (`?page=2`) ; la première pour une valeur absente ou fausse.
export const pageFrom = (text: string | null): number => Math.max(1, Math.floor(Number(text)) || 1);

// Où l'on en est dans une liste : la page (la dernière quand l'adresse en demande une de trop) et ce qu'elle montre. `size` :
// combien d'articles par page, un seul dans le défilé (ModelParade.tsx).
export function pagesOf(count: number, wanted: number, size = PER_PAGE) {
  const pages = Math.max(1, Math.ceil(count / size));
  const page = Math.min(wanted, pages);
  const first = (page - 1) * size + 1;
  const last = Math.min(page * size, count);
  return { page, pages, detail: `${first < last ? `${first} à ${last}` : last} sur ${count}` };
}

export const itemsOf = <T>(items: T[], page: number, size = PER_PAGE): T[] => items.slice((page - 1) * size, page * size);

// « 11 PC », « 1 tablette ».
const NOUNS: Partial<Record<ProductKind, [string, string]>> = {
  laptop: ["PC", "PC"],
  phone: ["smartphone", "smartphones"],
  tablet: ["tablette", "tablettes"],
  accessory: ["accessoire", "accessoires"],
};
export function countLabel(kind: ProductKind, count: number): string {
  const [one, many] = NOUNS[kind] ?? ["appareil", "appareils"];
  return `${count} ${count > 1 ? many : one}`;
}
