import type { ProductDetail, Variant } from "@/types/api";

// Une fiche d'état qui dit vraiment la note, la batterie et la boîte : la seule qu'on
// montre en vitrine, à côté de « vous voyez la note, la batterie et tout ce qui a été
// changé ». Une annonce importée n'en dit souvent rien.
const isComplete = (unit: Variant) =>
  typeof unit.grade === "number" && typeof unit.batteryHealth === "number" && typeof unit.withBox === "boolean";

// L'affaire montrée sur l'accueil : d'abord une fiche complète, puis l'exemple le plus
// rassurant (un article offert, aucune limitation). Null s'il n'y a aucune affaire.
export function showcaseUnit(variants: Variant[]): Variant | null {
  const units = variants.filter((variant) => variant.condition === "refurbished");
  const free = (unit: Variant) => unit.limitations.length === 0;
  const gifted = (unit: Variant) => unit.gifts.length > 0;
  const preferences = [
    (unit: Variant) => isComplete(unit) && gifted(unit) && free(unit),
    (unit: Variant) => isComplete(unit) && free(unit),
    (unit: Variant) => isComplete(unit),
    (unit: Variant) => gifted(unit) && free(unit),
    free,
  ];
  for (const preference of preferences) {
    const found = units.find(preference);
    if (found) {
      return found;
    }
  }
  return units[0] ?? null;
}

// Le carrousel d'occasions de l'accueil (30/11, demande de Mehdi) : une occasion à la fois, avec sa photo et sa fiche. Une diapositive
// par APPAREIL (le meilleur exemplaire de chaque modèle, choisi comme la vitrine : fiche complète, article offert, sans limitation),
// pour ne pas montrer deux fois le même modèle de suite. Les produits sans occasion en stock sont sautés. `max` : le nombre de diapositives.
export type AffairSlide = { product: ProductDetail; unit: Variant };

export function carouselSlides(products: ProductDetail[], max = 6): AffairSlide[] {
  const slides: AffairSlide[] = [];
  for (const product of products) {
    const unit = showcaseUnit(product.variants.filter((variant) => variant.stock > 0));
    if (unit) slides.push({ product, unit });
    if (slides.length === max) break;
  }
  return slides;
}

// La photo d'une diapositive : celle de CET exemplaire (26/11) si le gérant en a mis une, sinon la photo de sa couleur, sinon la
// première photo du produit. Null si le produit n'a aucune image (la diapositive montre alors un cadre vide, sans lien cassé).
export function slidePhoto(product: Pick<ProductDetail, "images" | "colors">, unit: Pick<Variant, "options" | "media">): string | null {
  const own = unit.media?.find((media) => media.kind === "photo");
  if (own) return own.url;
  const color = unit.options.Couleur;
  const ofColor = color ? product.colors.find((candidate) => candidate.name === color)?.photoUrl : null;
  return ofColor ?? product.images[0]?.url ?? null;
}
