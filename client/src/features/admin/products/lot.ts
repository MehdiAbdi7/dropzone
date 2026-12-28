import type { ProductKind } from "@/types/api";
import { splitTotal } from "./originSplit";
import { invalidWarranty, missingBox, missingPartOrigins, type VariantDraft } from "./productDraft";

// Un lot (27/12) : des appareils identiques à la couleur près. On remplit la fiche une fois, on compte chaque couleur, et
// chaque couleur comptée devient une variante. La clé "" : un appareil sans couleur.
export type ColorCounts = Record<string, number>;

export const lotTotal = (counts: ColorCounts) => Object.values(counts).reduce((sum, count) => sum + count, 0);

export function lotVariants(template: VariantDraft, counts: ColorCounts): VariantDraft[] {
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([color, count], index) => ({
      ...template,
      key: `${template.key}-${index}`,
      options: color ? { ...template.options, Couleur: color } : template.options,
      stock: String(count),
    }));
}

// `kind` : un PC portable doit dire sa carte graphique (27/12, demande de Mehdi : ce n'est pas un détail facultatif).
export function lotProblems(template: VariantDraft, counts: ColorCounts, kind?: ProductKind): string[] {
  const low = Number(template.batteryHealth);
  const high = Number(template.batteryHealthMax);
  const badRange = template.batteryHealthMax !== "" && !(low >= 1 && high > low && high <= 100);
  // Un lot de plusieurs pays se remplit une couleur à la fois : sinon on ne sait pas quel pays va à quelle couleur.
  const counted = Object.values(counts).filter((count) => count > 0);
  const mixed = template.origins.length > 1;
  return [
    lotTotal(counts) === 0 && "Mets un nombre sur une couleur",
    mixed && counted.length > 1 && "Plusieurs pays : ajoute une couleur à la fois",
    mixed && counted.length === 1 && splitTotal(template.origins) !== counted[0] && `Les pays font ${splitTotal(template.origins)} appareils, la couleur en compte ${counted[0]}`,
    !(Number(template.price) > 0) && "Il manque le prix de vente",
    kind === "laptop" && !template.options["Carte graphique"] && "Il manque la carte graphique",
    missingBox(template) && "Dis si les appareils ont leur boîte",
    missingPartOrigins(template).length > 0 && "Dis si chaque pièce changée est d'origine ou compatible",
    badRange && "La batterie va du plus petit au plus grand, entre 1 et 100 %",
    invalidWarranty(template) && "La garantie va de 1 à 36 mois",
  ].filter((problem): problem is string => Boolean(problem));
}
