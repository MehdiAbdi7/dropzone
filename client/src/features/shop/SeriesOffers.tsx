import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";
import { arrivalChips } from "@/features/products/arrivalChips";
import ProductCard from "@/features/products/ProductCard";
import ArrivalsCarousel from "@/features/home/ArrivalsCarousel";
import { stripOn } from "@/features/home/arrivalTypes";
import { getPalette } from "@/lib/palette";
import type { Category, ProductDetail } from "@/types/api";
import { seriesHref } from "./links";
import { allDevices } from "./deviceSearch";
import { readShelf } from "./readShelf";
import { relatedDevices } from "./related";

// Sous la fiche d'un appareil (29/11, puis 27/12 : « il faut proposer d'autres PC, adaptés ») : les autres de sa série, complétés
// par les plus proches de celui qu'on regarde (related.ts). Rien quand le rayon n'a pas d'autre appareil en stock, ni quand l'API
// ne répond pas : la page ne dit rien plutôt que d'afficher un titre vide.
export default async function SeriesOffers({ product, shelf }: { product: ProductDetail; shelf: Category }) {
  const { series, brand, category } = product;
  const [read, palette] = await Promise.all([readShelf(shelf), getPalette()]);
  if (!read) {
    return null;
  }
  const { devices, sameSeries } = relatedDevices(allDevices(read.groups, read.others, shelf.kind), product.slug);
  if (devices.length === 0) {
    return null;
  }
  const fromSeries = sameSeries && series && brand;
  // Chaque proposition montre son exemplaire le moins cher, comme une carte d'arrivage : couleur, caractéristiques, prix. La carte
  // ouvre sa fiche dans cet état et cette couleur.
  const cards = devices.map((device, index) => {
    const cheapest = device.offers[0];
    return {
      id: index,
      arrivalVariantId: index + 1,
      arrivalColor: cheapest.options.Couleur ?? null,
      arrivalOptions: cheapest.options,
      arrivalBattery: cheapest.battery ?? null,
      name: device.name,
      slug: device.slug,
      image: device.image,
      brand: device.maker,
      category,
      minPrice: cheapest.price,
      inStock: true,
      hasNew: cheapest.condition === "new",
      hasRefurbished: cheapest.condition === "refurbished",
      newFrom: null,
      refurbishedFrom: null,
      newStock: 0,
      refurbishedCount: 0,
    };
  });
  const strip = stripOn(cards.length);

  return (
    // Le même dessin que « Nos derniers arrivages » de l'accueil (27/12, demande de Mehdi) : le titre entre ses deux traits.
    <section aria-labelledby="series-offers" className="mx-auto mt-10 w-full max-w-[1168px] space-y-6 text-center sm:space-y-8">
      <div>
        <div className="flex items-center justify-center gap-3 sm:gap-4">
          <span className="rule-gradient w-6 sm:w-10" aria-hidden="true" />
          <h2 id="series-offers" className="text-[clamp(1.125rem,5.6vw,1.5rem)] max-sm:max-w-[12em] text-balance sm:text-3xl">
            {fromSeries ? `Autres offres de la série ${series.name}` : "Vous aimerez aussi"}
          </h2>
          <span className="rule-gradient w-6 sm:w-10" aria-hidden="true" />
        </div>
        <p className="mt-1 text-ink-muted">{fromSeries ? "Les autres modèles de la série en vente." : "Des appareils proches de celui-ci."}</p>
      </div>
      {/* Les cartes et le carrousel de « Nos derniers arrivages » (27/12, demande de Mehdi : les mêmes, qui défilent seuls). Trop
          peu pour défiler : les mêmes cartes, posées au milieu, comme sur l'accueil (stripOn). */}
      {strip === "nowhere" ? null : (
        <div className={strip === "phone" ? "sm:hidden" : undefined}>
          <ArrivalsCarousel products={cards} kind={shelf.kind} palette={palette} label="Appareils proposés" />
        </div>
      )}
      {strip === "everywhere" ? null : (
        <ul className={`flex flex-wrap justify-center gap-3 sm:gap-4 ${strip === "phone" ? "max-sm:hidden" : ""}`}>
          {cards.map((card) => (
            <li key={card.slug} className="flex min-w-[150px] basis-[46vw] sm:basis-[270px]">
              <ProductCard product={card} sizes="(min-width: 640px) 270px, 46vw" deco even palette={palette} chips={arrivalChips(card, shelf.kind)} />
            </li>
          ))}
        </ul>
      )}
      {/* Le même bouton que sur l'accueil, entre les deux traits du titre. */}
      <div className="flex items-center justify-center gap-5 pt-2">
        <span className="rule-gradient hidden max-w-40 flex-1 [mask-image:linear-gradient(to_left,black_75%,transparent)] sm:block" aria-hidden="true" />
        <Link href={fromSeries ? seriesHref(category.slug, brand.slug, series.slug) : `/boutique/${category.slug}`} className="btn btn-primary max-sm:min-h-12 max-sm:px-8">
          {fromSeries ? "Toute la série" : "Voir la boutique"}
          <ArrowRightIcon size={18} />
        </Link>
        <span className="rule-gradient hidden max-w-40 flex-1 [mask-image:linear-gradient(to_right,black_75%,transparent)] sm:block" aria-hidden="true" />
      </div>
    </section>
  );
}
