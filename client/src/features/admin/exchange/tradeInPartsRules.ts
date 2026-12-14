// Les pièces d'une reprise (atelier, étape 6) : fonctions pures, sans écran ni réseau. Les bornes sont celles de l'API
// (server/src/modules/exchanges/exchange.schema.ts) ; l'API reste la référence.

const MAX_QUANTITY = 100;
const MAX_PRICE = 10_000_000;

// Une pièce récupérée au démontage : soit une pièce du stock, soit une nouvelle (catégorie, nom, prix de revente).
export type SalvageLine = { name: string; quantity: number } & ({ partId: number } | { categoryId: number; salePrice: number });

// Deux noms qui ne diffèrent que par la casse ou les espaces sont la même pièce (comme pour l'API).
const clean = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

export const salvageKey = (line: SalvageLine) => ("partId" in line ? String(line.partId) : clean(line.name));

// Toucher deux fois la même pièce l'additionne.
export function addSalvage(lines: SalvageLine[], added: SalvageLine): SalvageLine[] {
  const key = salvageKey(added);
  if (!lines.some((line) => salvageKey(line) === key)) return [...lines, added];
  return lines.map((line) => (salvageKey(line) === key ? { ...line, quantity: Math.min(line.quantity + added.quantity, MAX_QUANTITY) } : line));
}

// À 0, la ligne s'en va.
export function setSalvageQuantity(lines: SalvageLine[], index: number, quantity: number): SalvageLine[] {
  if (quantity < 1) return lines.filter((_, at) => at !== index);
  return lines.map((line, at) => (at === index ? { ...line, quantity: Math.min(quantity, MAX_QUANTITY) } : line));
}

// Ce qui part vers l'API : le nom d'une pièce du stock ne sert qu'à l'écran.
export function dismantleBody(lines: SalvageLine[]) {
  return lines.map((line) => ("partId" in line ? { partId: line.partId, quantity: line.quantity } : line));
}

// Une pièce à créer : un nom que la liste n'a pas déjà, et son prix de revente.
export function newPartProblem(name: string, salePrice: string, parts: { name: string }[]): string | null {
  const wanted = clean(name);
  if (wanted.length < 1 || wanted.length > 80) return "Le nom de la pièce : 1 à 80 caractères.";
  const same = parts.find((part) => clean(part.name) === wanted);
  if (same) return `« ${same.name} » existe déjà : choisis-la dans la liste.`;
  if (!/^\d+$/.test(salePrice) || Number(salePrice) > MAX_PRICE) return "Le prix de revente : un nombre entier de dinars.";
  return null;
}
