// Les pièces d'une reprise (atelier, étape 6) : fonctions pures, sans écran ni réseau. Les bornes sont celles de l'API
// (server/src/modules/exchanges/exchange.schema.ts) ; l'API reste la référence.

const MAX_QUANTITY = 100;
const MAX_PRICE = 10_000_000;

// Une pièce récupérée au démontage, telle qu'on la tape. `isNew` : elle n'est pas dans la liste, son nom se saisit.
export type DismantleLine = {
  key: number;
  isNew: boolean;
  name: string;
  categoryId: number;
  compatible: boolean;
  health: string;
  salePrice: string;
  unitCost: string;
  quantity: number;
};

const clean = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();
const identity = (line: Pick<DismantleLine, "name" | "compatible" | "health">) => `${clean(line.name)}|${line.compatible}|${line.health}`;
const price = (text: string) => (/^\d+$/.test(text) && Number(text) <= MAX_PRICE ? Number(text) : null);

// Toucher deux fois la même pièce de la liste l'additionne.
export function addLine(lines: DismantleLine[], added: DismantleLine): DismantleLine[] {
  const same = added.isNew ? undefined : lines.find((line) => !line.isNew && identity(line) === identity(added));
  if (!same) return [...lines, added];
  return lines.map((line) => (line === same ? { ...line, quantity: Math.min(line.quantity + 1, MAX_QUANTITY) } : line));
}

// La valeur d'achat de tout ce qui est récupéré ; un prix pas encore saisi compte pour 0.
export const recoveredTotal = (lines: DismantleLine[]) => lines.reduce((sum, line) => sum + line.quantity * (price(line.unitCost) ?? 0), 0);

// Ce qui part vers l'API, ou pourquoi on ne peut pas encore valider.
export function dismantleBody(lines: DismantleLine[]) {
  const fail = (error: string) => ({ parts: [], error });
  if (lines.length === 0) return fail("Choisissez au moins une pièce récupérée.");
  for (const line of lines) {
    const name = line.name.trim();
    if (!name || name.length > 80) return fail("Chaque pièce a un nom, de 80 caractères au maximum.");
    if (price(line.salePrice) === null) return fail(`« ${name} » : le prix de vente, en dinars.`);
    if (price(line.unitCost) === null) return fail(`« ${name} » : le prix d'achat, en dinars.`);
    if (line.health !== "" && Number(line.health) > 100) return fail(`« ${name} » : la santé va de 0 à 100 %.`);
  }
  if (new Set(lines.map(identity)).size !== lines.length) return fail("La même pièce au même état figure deux fois : changez la quantité.");
  const parts = lines.map((line) => ({
    name: line.name.trim(),
    categoryId: line.categoryId,
    compatible: line.compatible,
    batteryHealth: line.health === "" ? null : Number(line.health),
    salePrice: Number(line.salePrice),
    unitCost: Number(line.unitCost),
    quantity: line.quantity,
  }));
  return { parts, error: null };
}

const simple = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
// Les mots du magasin qui ne sont pas ceux de la fiche.
const SHEET_WORDS: Record<string, string> = { ecran: "afficheur", "cache arriere": "vitre arriere", "connecteur de charge": "nappe de charge" };

// La « pièce remplacée » de la fiche qui correspond le mieux à la pièce choisie : son libellé (ou son synonyme) doit être
// dans le nom ou la catégorie de la pièce. Rien de sûr : rien n'est coché.
export function guessReplacedPart(labels: string[], partName: string, categoryName: string): string | null {
  const text = simple(`${categoryName} ${partName}`);
  return labels.find((label) => [simple(label), SHEET_WORDS[simple(label)]].some((word) => word && text.includes(word))) ?? null;
}
