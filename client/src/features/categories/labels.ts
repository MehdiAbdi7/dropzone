import { DEVICE_KINDS } from "@/config/catalog";
import { formatPrice } from "@/lib/format";
import type { ProductKind } from "@/types/api";

// « 127 modèles » pour une catégorie d'appareils, « 12 produits » pour les accessoires.
export function countLabel(kind: ProductKind, count: number): string {
  const unit = DEVICE_KINDS.includes(kind) ? "modèle" : "produit";
  return `${count} ${unit}${count > 1 ? "s" : ""}`;
}

// La ligne sous le nom d'une carte de la Boutique (30/11, remarque de Mehdi : une carte ne disait rien) : le nombre (« 127 modèles »)
// et le prix de départ (« dès 38 000 DA »), en deux morceaux pour que l'écran les mette sur deux lignes sur téléphone. Sans prix de
// départ connu, seulement le nombre ; une catégorie vide n'a pas de ligne (sa carte est grisée).
export function categoryCaption(category: {
  kind: ProductKind;
  productCount: number;
  minPrice: number | null;
}): { count: string; from: string | null } | null {
  if (category.productCount === 0) return null;
  return {
    count: countLabel(category.kind, category.productCount),
    from: category.minPrice === null ? null : `dès ${formatPrice(category.minPrice)}`,
  };
}

// La largeur d'une étiquette de carte, en pixels, avec la place de son logo, et celle de « +3 ».
const tagWidth = (name: string) => 40 + 6 * name.length;
const MORE = 24;
// Ce qui tient sur la carte la plus étroite : un téléphone de 360 px pour les logos, un écran de 1024 px pour les accessoires, sans logo.
const ROW = 275;

// Les marques (ou sous-catégories) montrées sur une carte de la Boutique (12/12, refonte « Rayons ») : les plus fournies d'abord,
// `limit` au plus, et le nombre de celles qui restent (« +3 »). S'il n'en reste qu'une, elle est écrite : « +1 » prendrait sa place.
// Toujours une seule ligne, sans rien couper, quels que soient leur nombre et leurs noms (26/12, remarque de Mehdi : « le jour où on
// aura beaucoup de sous-catégories, la carte sera une cata »). Une marque sans produit publié n'est jamais proposée : son lien
// mènerait à une page vide.
export function topBrands<T extends { name: string; productCount: number }>(brands: T[], limit: number): { shown: T[]; more: number } {
  const stocked = brands.filter((brand) => brand.productCount > 0).sort((a, b) => b.productCount - a.productCount);
  const fits = (count: number) => stocked.slice(0, count).reduce((total, { name }) => total + tagWidth(name), count < stocked.length ? MORE : 0) <= ROW;
  let count = stocked.length <= limit + 1 ? stocked.length : limit;
  while (count > 1 && !fits(count)) count -= 1;
  return { shown: stocked.slice(0, count), more: stocked.length - count };
}
