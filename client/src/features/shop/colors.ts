import type { ProductDetail, ProductKind, Variant } from "@/types/api";

// La couleur dans l'adresse et les variantes d'une couleur.

export function ofColor(variants: Variant[], color: string): Variant[] {
  return variants.filter((variant) => variant.options.Couleur === color);
}

// La couleur de l'adresse (`?couleur=`), si c'est une couleur du modèle ; sinon null.
export function pickColor(colors: ProductDetail["colors"], param: string | string[] | undefined): string | null {
  if (typeof param !== "string") {
    return null;
  }
  return colors.some((color) => color.name === param) ? param : null;
}

// L'icône de la catégorie, quand une couleur n'a pas encore sa photo (décision de Mehdi).
// Les sortes sans dessin à leur nom en empruntent un : sans cela, l'image de remplacement était cassée.
const BORROWED: Partial<Record<ProductKind, string>> = { accessory: "case", audiovisual: "camera" };

export function kindIcon(kind: ProductKind): string {
  return `/products/${BORROWED[kind] ?? kind}.svg`;
}
