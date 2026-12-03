import type { ProductCard } from "@/types/api";

// Les caractéristiques qui distinguent un exemplaire d'un autre, dans l'ordre de lecture. La couleur a sa propre ligne.
const KEYS = ["Processeur", "Carte graphique", "Stockage", "RAM"];

// Les pastilles du bas d'une carte (03/12). « RAM » est écrit : sans lui, on la confond avec le stockage.
export function arrivalChips({ arrivalOptions = {}, arrivalBattery }: Pick<ProductCard, "arrivalOptions" | "arrivalBattery">): string[] {
  const chips = KEYS.flatMap((key) => {
    const value = arrivalOptions[key];
    if (!value) return [];
    return [key === "RAM" ? `${value} RAM` : value];
  });
  return arrivalBattery ? [...chips, `Batterie ${arrivalBattery} %`] : chips;
}
