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

  // Un ou deux modèles : des cartes couchées qui prennent la largeur (24/12, « cette partie est trop vide »).
  const few = others.length <= 2;

  return (
    // Un bloc, le titre à gauche et les modèles à droite, comme les occasions de l'accueil.
    <section aria-labelledby="series-offers" className="card neon-deco mt-6 space-y-4 p-4 lg:grid lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:items-center lg:gap-8 lg:space-y-0 lg:p-6">
      <div className="space-y-3">
        <h2 id="series-offers" className="text-2xl">
          Autres offres de la série {series.name}
        </h2>
        <p className="text-sm text-ink-muted max-lg:hidden">Les autres modèles de la série en vente, avec leurs prix.</p>
        <Link href={seriesHref(category.slug, brand.slug, series.slug)} className="btn btn-secondary">
          Toute la série
        </Link>
      </div>
      <ul className={`grid gap-3 ${few ? (others.length === 2 ? "md:grid-cols-2" : "") : "grid-cols-2 md:grid-cols-3"}`}>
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
              sizes={few ? "200px" : "(min-width: 1024px) 280px, (min-width: 768px) 33vw, 50vw"}
              wide={few}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
