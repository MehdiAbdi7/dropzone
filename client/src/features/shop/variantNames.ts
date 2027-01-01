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

// Ce que la carte écrit du neuf choisi (24/12, demande de Mehdi). Seul : sa description. Parmi plusieurs : seulement ce qui le distingue
// des autres, et que sa puce ne dit pas déjà ; la RAM n'apparaît que là, quand elle diffère. Une limitation se lit toujours.
export function unitChips({ offer, label }: Choice, choices: Choice[], kind: ProductKind): string[] {
  const ram = choices.length > 1 && choices.every(({ offer: { options } }) => options.RAM);
  const facts = ({ options }: DeviceOffer) => [...arrivalChips({ arrivalOptions: options }, kind), ...(ram ? [`RAM ${options.RAM}`] : [])];
  const own = facts(offer).filter((fact) => choices.length < 2 || (fact !== label && !choices.every((other) => facts(other.offer).includes(fact))));
  return [...own, ...(offer.limitations ?? [])];
}

// Un PC ou une tablette (24/12, demandes de Mehdi) : on choisit sa configuration, pas sa couleur (une puce, sur la carte). Elle s'écrit en entier sous la photo. Le neuf et l'occasion ont les mêmes lignes, celles d'un des appareils du modèle (`stock`) : on
// les compare d'un coup d'œil, et ce que le Catalogue ne dit pas se voit (`null`). Le clavier, en dernier, ne s'écrit que s'il est connu.
const CONFIG = ["Processeur", "Carte graphique", "RAM", "Stockage", "Connectivité"];
// Ce qu'on compare tient sur la ligne : « NVIDIA GeForce RTX 4060 » sans la marque, « 512 Go SSD » réduit à sa taille. La fiche garde
// le détail. La RAM reste entière, type et vitesse compris (01/01, demande de Mehdi).
const shorter = (value: string) =>
  value
    .replace(/^(?:NVIDIA (?:GeForce )?|Qualcomm )/, "")
    .replace(/ (?:SSD|HDD)\b/g, "")
    .replace(/(\d)(?=[GT]o\b)/g, "$1 ");
// Une tablette dit son réseau sous « Connectivité » ou sous « SIM » : une seule ligne pour les deux.
const networked = ({ options }: DeviceOffer): Record<string, string> => (options.SIM && !options.Connectivité ? { ...options, Connectivité: options.SIM } : options);
export function configOf(offer: DeviceOffer, stock: DeviceOffer[], kind: ProductKind = "laptop"): [string, string | null][] {
  const options = networked(offer);
  const shown = CONFIG.filter((key) => NEEDED[kind]?.includes(key) || stock.some((one) => networked(one)[key]));
  return [...shown.map((key): [string, string | null] => [key, options[key] ? shorter(options[key]) : null]), ...(options.Clavier ? [["Clavier", options.Clavier] satisfies [string, string]] : [])];
}
