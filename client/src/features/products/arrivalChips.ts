import type { ProductCard } from "@/types/api";

// Les caractéristiques qui distinguent un exemplaire d'un autre, dans l'ordre de lecture. La couleur a sa propre ligne ; la RAM
// reste à la fiche (demande de Mehdi).
const KEYS = ["Processeur", "Carte graphique", "Stockage"];

// Les pastilles du bas d'une carte (03/12).
export function arrivalChips({ arrivalOptions = {}, arrivalBattery }: Pick<ProductCard, "arrivalOptions" | "arrivalBattery">): string[] {
  const chips = KEYS.flatMap((key) => arrivalOptions[key] || []);
  return arrivalBattery ? [...chips, `Batterie ${arrivalBattery} %`] : chips;
}
