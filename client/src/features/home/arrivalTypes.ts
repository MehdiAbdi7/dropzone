import type { ProductCard, ProductKind } from "@/types/api";

export type ArrivalType = {
  slug: string;
  kind: ProductKind;
  label: string;
  // Le nom sur téléphone, où les quatre onglets tiennent sur une ligne.
  shortLabel?: string;
  allLabel: string;
  // La lecture de l'API qui remplit l'onglet.
  path: string;
  // Les trois derniers de chaque sous-catégorie, au lieu des derniers tout court.
  bySubcategory?: boolean;
};

export const ARRIVALS_SHOWN = 12;
const SHOWN_PER_SUBCATEGORY = 3;
// Combien d'articles on demande à l'API, son maximum : un seul par modèle est gardé, et un lot en compte un par couleur (30/12).
export const ARRIVALS_ASKED = 50;

// Où la bande défile (25/12). Elle tourne en boucle : avec trop peu d'appareils, le même se verrait deux fois à l'écran. Un téléphone
// en montre deux et un bout du troisième, un ordinateur quatre. Là où elle ne défile pas : la grille.
export const stripOn = (count: number): "everywhere" | "phone" | "nowhere" => (count >= 4 ? "everywhere" : count === 3 ? "phone" : "nowhere");

// Les articles en stock, du dernier arrivé au plus ancien (12/11) ; arrivalsShown en garde un par modèle.
const devicePath = (slug: string) =>
  `/products?sort=arrivages&appareils=1&enstock=1&limit=${ARRIVALS_ASKED}&category=${slug}`;

// Les onglets de « Nos derniers arrivages », dans l'ordre du sélecteur (LatestTabs, 22/12).
export const ARRIVAL_TYPES: ArrivalType[] = [
  { slug: "smartphones", kind: "phone", label: "Smartphones", allLabel: "Voir tous les smartphones", path: devicePath("smartphones") },
  {
    slug: "ordinateurs-portables",
    kind: "laptop",
    label: "PC portables",
    shortLabel: "PC",
    allLabel: "Voir tous les PC portables",
    path: devicePath("ordinateurs-portables"),
  },
  { slug: "tablettes", kind: "tablet", label: "Tablettes", allLabel: "Voir toutes les tablettes", path: devicePath("tablettes") },
  {
    slug: "accessoires",
    kind: "accessory",
    label: "Accessoires",
    allLabel: "Voir tous les accessoires",
    // Un accessoire : une carte par PRODUIT, le dernier arrivé en stock d'abord (30/12). Par article, un verre remplissait la bande avec ses
    // treize tailles d'écran. On en demande beaucoup : arrivalsShown choisit ensuite dans chaque sous-catégorie.
    path: "/products?sort=nouveautes&reassort=1&enstock=1&limit=48&category=accessoires",
    bySubcategory: true,
  },
];

// Les cartes montrées dans un onglet : en stock, et sans les copies de marque, que la page d'accueil ne met pas en avant
// (22/12). Un seul article par modèle, le dernier arrivé (30/12, demande de Mehdi : cinq iPhone 15 d'un même lot se suivaient) ; ses
// autres couleurs sont sur sa fiche. Le catalogue n'a pas de case pour elles : c'est leur nom qui le dit (« Air Pods 5 ( Copie ) »).
export function arrivalsShown(products: ProductCard[], bySubcategory = false): ProductCard[] {
  const seen = new Set<string>();
  const kept = products.filter(({ slug, name, inStock }) => inStock && !/\bcopies?\b/i.test(name) && !seen.has(slug) && seen.add(slug));
  return (bySubcategory ? lastOfEach(kept) : kept).slice(0, ARRIVALS_SHOWN);
}

// Trois par trois (demande de Mehdi) : les derniers de chaque sous-catégorie à la suite, celle du produit le plus récent
// d'abord. Pour un accessoire, `brand` est sa sous-catégorie (« Coques », « Chargeurs »).
function lastOfEach(products: ProductCard[]): ProductCard[] {
  const groups = new Map<string | null, ProductCard[]>();
  for (const product of products) {
    const group = groups.get(product.brand) ?? [];
    groups.set(product.brand, [...group, product]);
  }
  return [...groups.values()].flatMap((group) => group.slice(0, SHOWN_PER_SUBCATEGORY));
}
