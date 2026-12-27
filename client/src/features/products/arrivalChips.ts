import { batteryText } from "@/lib/battery";
import type { ProductCard, ProductKind } from "@/types/api";

// Les caractéristiques qui distinguent un exemplaire d'un autre, dans l'ordre de lecture. La couleur a sa propre ligne ; la RAM
// reste à la fiche (demande de Mehdi).
const KEYS = ["Processeur", "Carte graphique", "Stockage"];

// Ce qu'un client veut toujours savoir (24/12, remarque de Mehdi : une occasion sans rien d'écrit n'est pas propre). Absent du
// Catalogue, on le dit au lieu de laisser un vide.
export const NEEDED: Partial<Record<ProductKind, string[]>> = { laptop: ["Processeur", "RAM", "Stockage"], phone: ["Stockage"], tablet: ["Stockage"] };

// Les pastilles du bas d'une carte (03/12). `kind` : la sorte d'appareil, pour dire ce qui manque ; sans elle, on ne dit rien.
export function arrivalChips({ arrivalOptions, arrivalBattery, arrivalBatteryMax }: Pick<ProductCard, "arrivalOptions" | "arrivalBattery" | "arrivalBatteryMax">, kind?: ProductKind): string[] {
  const needed = (arrivalOptions && kind && NEEDED[kind]) || [];
  const chips = KEYS.flatMap((key) => arrivalOptions?.[key] || (needed.includes(key) ? `${key} non précisé` : []));
  return arrivalBattery ? [...chips, `Batterie ${batteryText(arrivalBattery, arrivalBatteryMax)}`] : chips;
}
