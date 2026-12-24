import { arrivalChips, NEEDED } from "@/features/products/arrivalChips";
import type { DeviceOffer, ProductKind } from "@/types/api";
import type { Choice } from "./cardColors";

// Plusieurs appareils de la même couleur, dans le même état (24/12, demande de Mehdi) : le nom de chacun sur sa puce, dans la carte d'un
// résultat comme sur la page du produit. Leur stockage quand il les distingue (« 256 Go », « 512 Go »), sinon « Variante 1,
// Variante 2 » : la batterie ou le prix ne nomment pas une variante, ils se lisent dessous.
export function nameUnits(units: { options: Record<string, string> }[]): { byStorage: boolean; labels: string[] } {
  const storages = units.flatMap(({ options }) => options.Stockage || []);
  const byStorage = new Set(storages).size === units.length;
  return { byStorage, labels: byStorage ? storages : units.map((_, index) => `Variante ${index + 1}`) };
}

const several = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

// Ce qui décrit un appareil, puis ce qui explique qu'une occasion soit moins chère. Ce qu'on ne sait pas n'est pas écrit : « Aucun
// défaut » demande un appareil noté, sans défaut ni pièce changée (« trompeur » sinon, remarque de Mehdi).
const stateOf = ({ battery, grade, defects = 0, parts = 0, withBox }: DeviceOffer): string[] => [
  ...(battery ? [`Batterie ${battery} %`] : []),
  ...(grade === undefined ? [] : [`État ${grade}/10`]),
  ...(grade !== undefined && defects + parts === 0 ? ["Aucun défaut"] : []),
  ...(withBox ? ["Avec sa boîte"] : []),
];
const factsOf = (offer: DeviceOffer, kind: ProductKind): string[] => [...arrivalChips({ arrivalOptions: offer.options }, kind), ...stateOf(offer)];
const alertsOf = ({ defects = 0, parts = 0, limitations = [] }: DeviceOffer): string[] => [
  ...(parts > 0 ? [`${several(parts, "pièce")} ${parts > 1 ? "changées" : "changée"}`] : []),
  ...(defects > 0 ? [several(defects, "défaut")] : []),
  ...limitations,
];

// Ce que la carte écrit de l'appareil choisi (24/12, demande de Mehdi). Seul : sa description. Parmi plusieurs : seulement ce qui le
// distingue des autres, et que sa puce ne dit pas déjà ; la RAM n'apparaît que là, quand elle diffère. Un défaut, une pièce changée ou
// une limitation se lit toujours, même quand les autres l'ont aussi.
export function unitChips(chosen: Choice, choices: Choice[], kind: ProductKind): string[] {
  const { offer, label } = chosen;
  if (choices.length < 2) return [...factsOf(offer, kind), ...alertsOf(offer)];
  const ram = choices.every(({ offer: { options } }) => options.RAM);
  const facts = (one: DeviceOffer) => [...factsOf(one, kind), ...(ram ? [`RAM ${one.options.RAM}`] : [])];
  const own = facts(offer).filter((fact) => fact !== label && !choices.every((other) => facts(other.offer).includes(fact)));
  return [...own, ...alertsOf(offer)];
}

// Un PC ou une tablette (24/12, demandes de Mehdi) : on choisit sa configuration, pas sa couleur. Elle s'écrit en entier sous la photo ; les puces ne
// disent plus que l'état d'une occasion. Le neuf et l'occasion ont les mêmes lignes, celles d'un des appareils du modèle (`stock`) : on
// les compare d'un coup d'œil, et ce que le Catalogue ne dit pas se voit (`null`). Le clavier, en dernier, ne s'écrit que s'il est connu.
const CONFIG = ["Processeur", "Carte graphique", "RAM", "Stockage", "Connectivité", "Couleur"];
// Ce qu'on compare tient sur la ligne : « NVIDIA GeForce RTX 4060 » sans la marque, « 32Go DDR5 5600 MT/s » et « 512 Go SSD » réduits à
// leur taille. La fiche garde le détail.
const shorter = (value: string) =>
  value
    .replace(/^(?:NVIDIA (?:GeForce )?|Qualcomm )/, "")
    .replace(/ (?:SSD|HDD)\b/g, "")
    .replace(/ DDR\d.*$/, "")
    .replace(/(\d)(?=[GT]o\b)/g, "$1 ");
// Une tablette dit son réseau sous « Connectivité » ou sous « SIM » : une seule ligne pour les deux.
const networked = ({ options }: DeviceOffer): Record<string, string> => (options.SIM && !options.Connectivité ? { ...options, Connectivité: options.SIM } : options);
export function configOf(offer: DeviceOffer, stock: DeviceOffer[], kind: ProductKind = "laptop"): [string, string | null][] {
  const options = networked(offer);
  const shown = CONFIG.filter((key) => NEEDED[kind]?.includes(key) || stock.some((one) => networked(one)[key]));
  return [...shown.map((key): [string, string | null] => [key, options[key] ? shorter(options[key]) : null]), ...(options.Clavier ? [["Clavier", options.Clavier] satisfies [string, string]] : [])];
}
export const stateChips = (offer: DeviceOffer): string[] => [...stateOf(offer), ...alertsOf(offer)];
