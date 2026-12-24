import { Suspense } from "react";
import { getPalette } from "@/lib/palette";
import { NO_NEED } from "@/features/shop/deviceSearch";
import type { CategoryOption } from "@/features/shop/categoryOptions";
import { publicFetch, publicFetchPage } from "@/lib/publicFetch";
import type { BrandSeries, Category, ProductCard } from "@/types/api";
import DeviceBrowser from "./DeviceBrowser";
import DeviceBrowserFromAddress from "./DeviceBrowserFromAddress";

// La page d'une catégorie d'appareils, la même pour `/boutique/smartphones` et `/boutique/smartphones/samsung` : toutes les marques et
// leurs séries d'un coup, plus les produits sans marque (« Autres ») s'il y en a. La marque et les filtres se lisent dans l'adresse,
// côté navigateur (DeviceBrowser).
export default async function DevicePage({ category, categories }: { category: Category; categories: CategoryOption[] }) {
  const [groups, others, palette] = await Promise.all([
    publicFetch<BrandSeries[]>(`/series?category=${category.slug}`),
    category.hasUnbranded
      ? publicFetchPage<ProductCard>(`/products?category=${category.slug}&brand=autres&sort=sortie&limit=50`)
      : Promise.resolve(null),
    getPalette(),
  ]);
  if (!groups) {
    return (
      <div className="container-page py-8">
        <p role="alert" className="card p-6">
          La boutique ne répond pas pour le moment. Rechargez la page dans quelques secondes.
        </p>
      </div>
    );
  }
  const props = { category, categories, groups, others: others?.data ?? [], palette };
  // Les filtres se lisent dans l'adresse, côté navigateur : la page sans filtre en attendant.
  return (
    <Suspense fallback={<DeviceBrowser {...props} need={NO_NEED} model={null} page={1} />}>
      <DeviceBrowserFromAddress {...props} />
    </Suspense>
  );
}
