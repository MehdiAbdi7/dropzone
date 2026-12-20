import type { Crumb } from "@/features/shop/Breadcrumb";
import { vitrineHref } from "@/features/admin/vitrine/vitrineHref";
import type { ProductKind } from "@/types/api";

// Le chemin d'un produit sous le titre de sa fiche (24/11, demande de Mehdi). La fiche vit dans l'onglet Vitrine depuis
// le 20/12 : chaque morceau ramène à son étape de la Vitrine, jamais au Stock. Le dernier est la page en cours, sans lien.

type TrailProduct = {
  category: { id: number; name: string; slug?: string; kind: ProductKind };
  // Un appareil : la marque de la Boutique (« iPhone »). Un accessoire : son type (« Chargeurs »).
  brand?: { id: number; name: string } | null;
  // La marque d'un accessoire (« Anker »), dans son type.
  maker?: { id: number; name: string } | null;
  deviceModel: { name: string; series?: { id: number; name: string } | null } | null;
};

export function productTrail(product: TrailProduct): Crumb[] {
  const category = product.category.slug ?? "";
  const brand = product.brand?.id;
  const trail: Crumb[] = [
    { label: "Vitrine", href: vitrineHref({}) },
    { label: product.category.name, href: vitrineHref({ category }) },
  ];
  if (product.deviceModel) {
    if (product.brand) trail.push({ label: product.brand.name, href: vitrineHref({ category, brand }) });
    // Une série qui porte le nom du modèle (« iPhone 13 » seul dans sa série) : un seul morceau, pas « iPhone 13 › iPhone 13 ».
    const series = product.deviceModel.series;
    if (series && series.name !== product.deviceModel.name) trail.push({ label: series.name, href: vitrineHref({ category, brand, series: series.id }) });
    trail.push({ label: product.deviceModel.name });
    return trail;
  }
  if (product.brand) trail.push({ label: product.brand.name, href: vitrineHref({ category, brand }) });
  if (product.maker) trail.push({ label: product.maker.name, href: vitrineHref({ category, brand, maker: product.maker.id }) });
  return trail;
}

// À la création, le choix en cours : des noms sans lien (rien n'existe encore sur lequel renvoyer), seulement les
// morceaux déjà choisis. La création vit dans l'onglet Stock : la racine y ramène.
export function selectionTrail({ category, brand, last }: { category: string | null; brand: string | null; last: string | null }): Crumb[] {
  return [{ label: "Stock", href: "/admin/produits" }, ...[category, brand, last].flatMap((label) => (label ? [{ label }] : []))];
}

