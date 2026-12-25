// Ce que montre la carte d'un résultat (24/12, demandes de Mehdi) : toutes les couleurs du modèle en ronds, et pour la couleur
// choisie, ce qu'on a dans chaque état. Avant, la carte montrait une seule couleur, comme s'il n'y en avait pas d'autre. Sans React.
import type { DeviceOffer } from "@/types/api";
import { inBudget } from "./budget";
import type { Match } from "./deviceSearch";
import type { JourneyCondition } from "./journey";
import { nameUnits } from "./variantNames";

// Les états montrés : un seul quand le client l'a choisi, sinon la carte double, neuf à gauche et occasion à droite.
export const statesOf = (condition: JourneyCondition | null): JourneyCondition[] => (condition ? [condition] : ["new", "refurbished"]);

export type CardColor = { name: string; image: string | null; off: boolean };

// Les ronds, dans l'ordre du Catalogue. `off` (barré) : rien en stock dans les états montrés. Le budget ne barre rien : une couleur
// en stock mais plus chère n'est pas épuisée.
export const cardColors = ({ colors = [], stock }: Match, states: JourneyCondition[]): CardColor[] =>
  colors.map(({ name, image = null }) => ({ name, image, off: !stock.some((offer) => states.includes(offer.condition) && offer.options.Couleur === name) }));

// La couleur montrée d'abord : celle qu'on a dans le plus d'états ; à égalité, celle qui a le neuf, puis la moins chère, puis la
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

export type Side = {
  condition: JourneyCondition;
  // Ce qu'on a de cette couleur dans cet état, du moins cher au plus cher ; vide : on n'en a pas.
  choices: Choice[];
  // Leur puce porte déjà leur stockage (nameUnits).
  byStorage: boolean;
  // Faux : en stock, mais pas dans le budget choisi.
  fits: boolean;
  // On n'en a pas dans cette couleur, mais dans celle-là oui. De préférence dans le budget.
  elsewhere: string | null;
};

// Une variante à choisir sur la carte : « 256 Go », « 512 Go ».
export type Choice = { label: string; offer: DeviceOffer };

// Deux appareils que rien ne distingue ne font qu'un choix. Deux neufs pareils à deux prix (deux arrivages) non plus : le moins cher.
const sameAs = (offer: DeviceOffer) => JSON.stringify({ ...offer, options: Object.entries(offer.options).sort(), reference: null, price: offer.condition === "new" ? null : offer.price });

function choicesOf(offers: DeviceOffer[]): Pick<Side, "choices" | "byStorage"> {
  const list = offers.filter((offer, index) => offers.findIndex((other) => sameAs(other) === sameAs(offer)) === index);
  const { byStorage, labels } = nameUnits(list);
  return { byStorage: list.length > 1 && byStorage, choices: list.map((offer, index) => ({ offer, label: labels[index] })) };
}

// Ce qu'on a dans un état pour la couleur choisie, même un état que le filtre écarte. `null` : toutes les couleurs ensemble (un PC).
export function sideOf({ offers, stock, budget }: Match, color: string | null, condition: JourneyCondition): Side {
  const own = stock.filter((offer) => offer.condition === condition && (color === null || offer.options.Couleur === color)).toSorted((a, b) => a.price - b.price);
  const fitting = own.filter(({ price }) => budget === null || inBudget(price, budget));
  const shown = fitting.length > 0 ? fitting : own;
  return {
    condition,
    ...choicesOf(shown),
    fits: fitting.length > 0,
    elsewhere: (shown.length === 0 && [...offers, ...stock].find((offer) => offer.condition === condition)?.options.Couleur) || null,
  };
}
