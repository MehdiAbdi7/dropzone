import type { Crumb } from "@/features/shop/Breadcrumb";
import type { ProductKind } from "@/types/api";

// Le chemin d'un produit sous le titre de sa fiche (24/11, demande de Mehdi). La fiche vit dans l'onglet Vitrine depuis
// le 20/12 : chaque morceau ramène dans la Vitrine, jamais dans le Stock (Mehdi : « ça envoie vers Stock »).
// Vitrine › Smartphones › iPhone › iPhone 18 › iPhone 18 Pro : la catégorie filtre les fiches, la marque et la série
// les cherchent par leur nom (elles sont dans le nom du produit). Un accessoire : son type et sa marque ne sont pas
// dans son nom (« Chargeur USB-C 20 W »), ils se lisent sans lien. Le dernier morceau est la page en cours.

type TrailProduct = {
  category: { id: number; name: string; slug?: string; kind: ProductKind };
  // Un appareil : la marque de la Boutique (« iPhone »). Un accessoire : son type (« Chargeurs »).
  brand?: { id: number; name: string } | null;
  // La marque d'un accessoire (« Anker »), dans son type.
  maker?: { id: number; name: string } | null;
  deviceModel: { name: string; series?: { id: number; name: string } | null } | null;
};

const VITRINE = "/admin/vitrine";

function vitrine(params: Record<string, string | undefined>): string {
  const query = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => Boolean(entry[1]))).toString();
  return query ? `${VITRINE}?${query}` : VITRINE;
}

export function productTrail(product: TrailProduct): Crumb[] {
  const categorie = product.category.slug;
  const trail: Crumb[] = [{ label: "Vitrine", href: VITRINE }, { label: product.category.name, href: vitrine({ categorie }) }];
  if (product.deviceModel) {
    if (product.brand) trail.push({ label: product.brand.name, href: vitrine({ categorie, q: product.brand.name }) });
    // Une série qui porte le nom du modèle (« iPhone 13 » seul dans sa série) : un seul morceau, pas « iPhone 13 › iPhone 13 ».
    const series = product.deviceModel.series;
    if (series && series.name !== product.deviceModel.name) trail.push({ label: series.name, href: vitrine({ categorie, q: series.name }) });
    trail.push({ label: product.deviceModel.name });
    return trail;
  }
  if (product.brand) trail.push({ label: product.brand.name });
  if (product.maker) trail.push({ label: product.maker.name });
  return trail;
}

// À la création, le choix en cours : des noms sans lien (rien n'existe encore sur lequel renvoyer), seulement les
// morceaux déjà choisis. La création vit dans l'onglet Stock : la racine y ramène.
export function selectionTrail({ category, brand, last }: { category: string | null; brand: string | null; last: string | null }): Crumb[] {
  return [{ label: "Stock", href: "/admin/produits" }, ...[category, brand, last].flatMap((label) => (label ? [{ label }] : []))];
}

