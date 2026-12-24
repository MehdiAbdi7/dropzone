import { arrivalChips } from "@/features/products/arrivalChips";
import type { DeviceOffer } from "@/types/api";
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
const factsOf = ({ options, battery, grade, defects = 0, parts = 0, withBox }: DeviceOffer): string[] => [
  ...arrivalChips({ arrivalOptions: options }),
  ...(battery ? [`Batterie ${battery} %`] : []),
  ...(grade === undefined ? [] : [`État ${grade}/10`]),
  ...(grade !== undefined && defects + parts === 0 ? ["Aucun défaut"] : []),
  ...(withBox ? ["Avec sa boîte"] : []),
];
const alertsOf = ({ defects = 0, parts = 0, limitations = [] }: DeviceOffer): string[] => [
  ...(parts > 0 ? [`${several(parts, "pièce")} ${parts > 1 ? "changées" : "changée"}`] : []),
  ...(defects > 0 ? [several(defects, "défaut")] : []),
  ...limitations,
];

// Ce que la carte écrit de l'appareil choisi (24/12, demande de Mehdi). Seul : sa description. Parmi plusieurs : seulement ce qui le
// distingue des autres, et que sa puce ne dit pas déjà ; la RAM n'apparaît que là, quand elle diffère. Un défaut, une pièce changée ou
// une limitation se lit toujours, même quand les autres l'ont aussi.
export function unitChips(chosen: Choice, choices: Choice[]): string[] {
  const { offer, label } = chosen;
  if (choices.length < 2) return [...factsOf(offer), ...alertsOf(offer)];
  const ram = choices.every(({ offer: { options } }) => options.RAM);
  const facts = (one: DeviceOffer) => [...factsOf(one), ...(ram ? [`RAM ${one.options.RAM}`] : [])];
  const own = facts(offer).filter((fact) => fact !== label && !choices.every((other) => facts(other.offer).includes(fact)));
  return [...own, ...alertsOf(offer)];
}
