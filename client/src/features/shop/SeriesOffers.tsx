import Link from "next/link";
import { publicFetch } from "@/lib/publicFetch";
import type { ProductDetail, SeriesPoster } from "@/types/api";
import { seriesHref } from "./links";
import ModelCard from "./ModelCard";

// Le nombre de modèles montrés : une rangée ou deux, jamais un mur (le lien « Toute la série » mène au reste).
const MAX = 8;

// « Autres offres de la série » (29/11, demande de Mehdi), tout en bas de la fiche d'un appareil : les autres modèles de la même
// série qui sont en vente, chacun avec son prix neuf et son prix d'occasion, et un lien vers toute la série.
// Rien sans série, ni quand la série n'a pas d'autre modèle en vente, ni quand l'API ne répond pas : la page ne dit rien plutôt
// que d'afficher un titre vide.
export default async function SeriesOffers({ product }: { product: ProductDetail }) {
  const { series, brand, category } = product;
  if (!series || !brand) {
    return null;
  }
  const poster = await publicFetch<SeriesPoster>(`/series/${category.slug}/${brand.slug}/${series.slug}`);
  const others = (poster?.models ?? [])
    .filter((model) => model.onSale && !model.soldOut && model.productSlug && model.productSlug !== product.slug)
    .slice(0, MAX);
  if (others.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="series-offers" className="mt-10 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="series-offers" className="text-2xl">
          Autres offres de la série {series.name}
        </h2>
        <Link href={seriesHref(category.slug, brand.slug, series.slug)} className="text-sm font-semibold text-blue-ink underline">
          Toute la série
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {others.map((model) => (
          <li key={model.productSlug} className="flex">
            <ModelCard
              category={category.slug}
              product={{
                name: model.name,
                slug: model.productSlug as string,
                image: model.image,
                newFrom: model.newFrom,
                refurbishedFrom: model.dealFrom,
              }}
              sizes="(min-width: 1024px) 280px, (min-width: 768px) 33vw, 50vw"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
