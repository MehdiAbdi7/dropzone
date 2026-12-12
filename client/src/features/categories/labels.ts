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

// Les marques montrées sur une carte de la Boutique (12/12, refonte « Rayons ») : les plus fournies d'abord, `limit` au plus,
// et le nombre de celles qui restent (« +3 »). Une marque sans produit publié n'est jamais proposée : son lien mènerait à une page vide.
export function topBrands<T extends { productCount: number }>(brands: T[], limit: number): { shown: T[]; more: number } {
  const stocked = brands.filter((brand) => brand.productCount > 0).sort((a, b) => b.productCount - a.productCount);
  return { shown: stocked.slice(0, limit), more: Math.max(0, stocked.length - limit) };
}
