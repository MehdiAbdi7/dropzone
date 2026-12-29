import type { Condition, ProductKind } from "@/types/api";

// La garantie que DropZone annonce sur Instagram : 12 mois sur un téléphone ou une
// tablette neufs scellés, 6 mois en affaire, 6 mois sur un PC neuf et 3 mois en affaire, rien sur un accessoire.
// La même règle que l'API (server/src/modules/products/warranty.ts) : le formulaire
// du back-office la propose, le gérant peut la changer.
export function defaultWarrantyMonths(kind: ProductKind, condition: Condition): number | null {
  switch (kind) {
    case "laptop":
      return condition === "new" ? 6 : 3;
    case "phone":
    case "tablet":
    case "watch":
      return condition === "new" ? 12 : 6;
    default:
      return null;
  }
}

// « Garantie 6 mois ». Rien pour un accessoire sans garantie, ni pour une réponse de
// l'API mise en cache avant l'ajout de la garantie (le champ manque alors).
export function warrantyLabel(months: number | null | undefined): string | null {
  return typeof months === "number" ? `Garantie ${months} mois` : null;
}
