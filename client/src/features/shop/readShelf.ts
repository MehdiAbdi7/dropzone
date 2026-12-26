import { DEVICE_KINDS } from "@/config/catalog";
import { publicFetch, publicFetchPage } from "@/lib/publicFetch";
import type { BrandSeries, Category, ProductCard } from "@/types/api";
import { dealShelf } from "./deals";
import { allDevices } from "./deviceSearch";

// Les lectures d'un rayon d'appareils, côté serveur : toutes ses marques et leurs séries d'un coup, plus les produits sans marque
// (« Autres ») s'il y en a.
export async function readShelf(category: Category): Promise<{ groups: BrandSeries[]; others: ProductCard[] } | null> {
  const [groups, others] = await Promise.all([
    publicFetch<BrandSeries[]>(`/series?category=${category.slug}`),
    category.hasUnbranded ? publicFetchPage<ProductCard>(`/products?category=${category.slug}&brand=autres&sort=sortie&limit=50`) : null,
  ]);
  return groups && { groups, others: others?.data ?? [] };
}

// Les rayons qui ont au moins une occasion. Les accessoires n'en ont pas : leur page ne connaît pas l'état.
export async function readDeals(categories: Category[]): Promise<Category[]> {
  const shelves = await Promise.all(
    categories
      .filter(({ kind }) => DEVICE_KINDS.includes(kind))
      .map(async (category) => {
        const shelf = await readShelf(category);
        return shelf && dealShelf(category, allDevices(shelf.groups, shelf.others, category.kind));
      }),
  );
  return shelves.filter((shelf) => shelf !== null);
}
