import type { Condition, ProductKind } from "../../generated/prisma/client.js";

// Les durées fixes de DropZone (confirmées par Mehdi le 01/01), proposées par le back-office et mises par l'import quand la liste
// n'en dit rien : 12 mois sur un téléphone neuf scellé et 6 mois en affaire, 6 mois sur un PC ou une tablette neufs et 3 mois en affaire.
// Un accessoire (souvent offert avec un appareil) n'en a pas.
export function defaultWarrantyMonths(kind: ProductKind, condition: Condition): number | null {
  switch (kind) {
    case "laptop":
    case "tablet":
      return condition === "new" ? 6 : 3;
    case "phone":
    case "watch":
      return condition === "new" ? 12 : 6;
    default:
      return null;
  }
}
