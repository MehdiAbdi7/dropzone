// Ce que montre la carte d'un résultat (24/12, demandes de Mehdi) : toutes les couleurs du modèle en ronds, et ce qu'on a dans la couleur
// choisie. Avant, la carte montrait une seule couleur, comme s'il n'y en avait pas d'autre. Depuis le 25/12, chaque état a ses ronds et
// sa couleur : en changer pour le neuf ne change pas l'occasion. Sans React.
import type { DeviceOffer } from "@/types/api";
import { inBudget } from "./budget";
import { type Match, offerFits } from "./deviceSearch";
import type { JourneyCondition } from "./journey";
import { nameUnits } from "./variantNames";

// Les états montrés : un seul quand le client l'a choisi, sinon la carte double, neuf à gauche et occasion à droite.
export const statesOf = (condition: JourneyCondition | null): JourneyCondition[] => (condition ? [condition] : ["new", "refurbished"]);

export type CardColor = { name: string; count: number; off: boolean };

// Ce qu'on a d'une couleur dans un état, du moins cher au plus cher : ce qui rentre dans le budget, sinon tout (`fits` : faux). `null` :
// toutes les couleurs ensemble (un PC).
function unitsOf({ stock, budget, usage, wanted = null }: Match, color: string | null, condition: JourneyCondition): { units: DeviceOffer[]; fits: boolean } {
  const all = stock.filter((offer) => offer.condition === condition && (color === null || offer.options.Couleur === color)).toSorted((a, b) => a.price - b.price);
  // La gamme cherchée d'abord : la carte ne montre pas une configuration d'une autre gamme quand on a la bonne.
  const asked = all.filter((offer) => offerFits({ usage }, offer, wanted));
  const own = asked.length > 0 ? asked : all;
  const fitting = own.filter(({ price }) => budget === null || inBudget(price, budget));
  return fitting.length > 0 ? { units: fitting, fits: true } : { units: own, fits: false };
}

// Les ronds d'un état, dans l'ordre du Catalogue. `count` : les choix de la page du produit (un neuf par stockage, chaque occasion). `off` (barré) : on n'en a pas ;
// une couleur en stock mais plus chère que le budget n'est pas épuisée.
export const cardColors = (match: Match, condition: JourneyCondition): CardColor[] =>
  (match.colors ?? []).map(({ name }) => {
    const { units } = unitsOf(match, name, condition);
    const count = condition === "new" ? choicesOf(units).choices.length : units.length;
    return { name, count, off: count === 0 };
  });

// La couleur du modèle montrée d'abord : celle qu'on a dans le plus d'états ; à égalité, celle qui a le neuf, puis la moins chère, puis la
// première des ronds. La moins chère d'abord cachait le neuf d'un modèle derrière une occasion seule (24/12 : l'iPhone 15 passait
// avant le 15 Pro en prix décroissant). Un modèle épuisé : la première des ronds.
export function startColor({ colors = [], offers, stock }: Match): string | null {
  // `offers` est rangé du moins cher au plus cher.
  const of = (name: string) => offers.filter((offer) => offer.options.Couleur === name);
  const states = (name: string) => new Set(of(name).map((offer) => offer.condition)).size;
  const hasNew = (name: string) => Number(of(name).some((offer) => offer.condition === "new"));
  const [first] = colors
    .map(({ name }) => name)
    .filter((name) => of(name).length > 0)
    .toSorted((a, b) => states(b) - states(a) || hasNew(b) - hasNew(a) || of(a)[0].price - of(b)[0].price);
  return first ?? (stock.length === 0 ? colors[0]?.name : offers[0]?.options.Couleur) ?? null;
}

// La couleur montrée d'abord dans un état (25/12) : sa moins chère, pour que « Dès » soit le prix le plus bas du modèle et que le tri par
// prix suive ce qu'on lit ; à égalité, celle du modèle. Rien dans le budget : une couleur qu'il a quand même.
export function sideStart(match: Match, condition: JourneyCondition): string | null {
  const start = startColor(match);
  // `offers` est rangé du moins cher au plus cher.
  const own = match.offers.filter((offer) => offer.condition === condition);
  const lowest = own.filter(({ price }) => price === own[0].price).map(({ options }) => options.Couleur);
  if (lowest.length > 0) return lowest.includes(start ?? "") ? start : (lowest[0] ?? null);
  return sideOf(match, start, condition).elsewhere ?? start;
}

// « 256 Go », « 128 à 512 Go » : toujours une seule étiquette, pour que la photo d'à côté garde sa taille (25/12).
const gigas = (storage: string) => parseFloat(storage) * (storage.endsWith("To") ? 1000 : 1);
function storageRange(units: DeviceOffer[]): string {
  const all = units.flatMap(({ options }) => options.Stockage || []).toSorted((a, b) => gigas(a) - gigas(b));
  const [least, most] = [all[0], all[all.length - 1]];
  if (!least) return "Stockage ?";
  if (least === most) return least;
  return `${least.slice(-2) === most.slice(-2) ? parseFloat(least) : least} à ${most}`;
}

export type Side = {
  condition: JourneyCondition;
  // Ce qu'on a de cette couleur dans cet état : les neufs à choisir, du moins cher au plus cher ; pour une occasion, la moins chère
  // seulement (25/12, demande de Mehdi : la page du produit montre les autres). Vide : on n'en a pas.
  choices: Choice[];
  // Plusieurs occasions : le prix de la carte s'écrit « Dès ».
  from: boolean;
  // Leurs stockages en une étiquette, pour savoir ce que « Dès » résume (25/12, demande de Mehdi) ; un neuf dit le sien quand on le
  // choisit.
  storage: string | null;
  // Leur puce porte déjà leur stockage (nameUnits).
  byStorage: boolean;
  // Faux : en stock, mais pas dans le budget choisi.
  fits: boolean;
  // On n'en a pas dans cette couleur, mais dans celle-là oui. De préférence dans le budget.
  elsewhere: string | null;
};

// Une variante à choisir sur la carte : « 256 Go », « 512 Go ».
export type Choice = { label: string; offer: DeviceOffer };

// Deux neufs aux mêmes options (deux arrivages) ne font qu'un choix, comme sur la page du produit : le moins cher.
const sameAs = (offer: DeviceOffer) => JSON.stringify(Object.entries(offer.options).sort());

function choicesOf(offers: DeviceOffer[]): Pick<Side, "choices" | "byStorage"> {
  const list = offers.filter((offer, index) => offers.findIndex((other) => sameAs(other) === sameAs(offer)) === index);
  const { byStorage, labels } = nameUnits(list);
  return { byStorage: list.length > 1 && byStorage, choices: list.map((offer, index) => ({ offer, label: labels[index] })) };
}

// Ce qu'on a dans un état pour la couleur choisie, même un état que le filtre écarte.
export function sideOf(match: Match, color: string | null, condition: JourneyCondition): Side {
  const { units, fits } = unitsOf(match, color, condition);
  const used = condition === "refurbished";
  return {
    condition,
    ...choicesOf(used ? units.slice(0, 1) : units),
    from: used && units.length > 1,
    storage: used ? storageRange(units) : null,
    fits,
    elsewhere: (units.length === 0 && [...match.offers, ...match.stock].find((offer) => offer.condition === condition)?.options.Couleur) || null,
  };
}
