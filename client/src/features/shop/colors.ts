import type { ProductDetail, ProductKind, Variant } from "@/types/api";

// La couleur dans l'adresse et les variantes d'une
// couleur. Les colonnes de l'affiche sont dans choiceColumns.ts.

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

// Le lien d'une couleur. Avec un état (29/11 : plus de pages Neuf et Occasion pour un appareil à couleurs), la visionneuse de
// la page des couleurs, ouverte sur les offres de cette couleur dans cet état ; sans état, la fiche du produit.
export function colorHref(slug: string, color: string, step?: "neuf" | "occasion"): string {
  const name = encodeURIComponent(color);
  return step ? `/produits/${slug}/couleurs?etat=${step}&couleur=${name}` : `/produits/${slug}?couleur=${name}`;
}

// L'icône de la catégorie, quand une couleur n'a pas encore sa photo (décision de Mehdi).
export function kindIcon(kind: ProductKind): string {
  return `/products/${kind}.svg`;
}
