"use client";

import Link from "next/link";
import type { Palette } from "@/config/colors";
import EdgeHint from "@/components/ui/EdgeHint";
import { COPIES, copyAccess } from "@/features/carousel/copies";
import { useInfiniteCarousel } from "@/features/carousel/useInfiniteCarousel";
import ProductCard from "@/features/products/ProductCard";
import { arrivalChips } from "@/features/products/arrivalChips";
import type { ProductCard as ProductCardData, ProductKind } from "@/types/api";
import { ArrowRightIcon, ChevronRightIcon } from "@/components/ui/icons";

// « Voir tous les… », dans le bloc et sous ses cartes (30/12, demande de Mehdi). `relative` : au-dessus de la zone du carrousel, qui dépasse
// de 16 px sous les cartes.
export function ShelfLink({ href, label }: { href: string; label: string }) {
  return (
    <div className="shelf-link relative mt-4 text-center sm:mt-5">
      <Link href={href} className="btn btn-primary max-sm:min-h-12 max-sm:px-8">
        {label}
        <ArrowRightIcon size={18} />
      </Link>
    </div>
  );
}

// Les derniers arrivages de l'accueil (12/11, demande de Mehdi) : les variantes d'appareils que
// le magasin vient d'ajouter à son stock, dans un carrousel qui défile seul en boucle, comme celui
// des catégories. Il se saisit au doigt ou à la molette.
// Sert aussi sous une fiche, pour les appareils proposés (27/12).
export default function ArrivalsCarousel({
  products,
  kind,
  palette = {},
  label = "Derniers arrivages",
  moreHref,
  moreLabel,
}: {
  products: ProductCardData[];
  kind: ProductKind;
  palette?: Palette;
  label?: string;
  // Le bouton sous les cartes, dans le bloc. Deux textes et non un élément : LatestTabs garde la bande en mémoire (`memo`).
  moreHref?: string;
  moreLabel?: string;
}) {
  const { scrollerRef, trackRef, handleScroll, scrollerHandlers, scrollManually } =
    useInfiniteCarousel(products.length, 40);

  return (
    // dir="ltr" même en arabe : la boucle calcule ses positions avec scrollLeft (voir CategoryCarousel).
    // Largeur (25/11, demande de Mehdi) : sur téléphone, aucune marge autour du carrousel, comme celui des catégories
    // (la piste va jusqu'aux bords de l'écran, les flèches se posent par-dessus). Sur ordinateur, les flèches ont leur
    // couloir, et dès `xl` la sélection déborde de 40 px de chaque côté du conteneur : elle reste plus large que les
    // catégories (voir CategoryCarousel, plafonnées à 1100 px).
    <div dir="ltr" className="relative sm:px-3 lg:px-11 xl:-mx-10">
      {/* Sur téléphone (05/12, demande de Mehdi), les mêmes flèches que sur les affiches d'une série : on voit qu'on peut
          glisser à gauche ou à droite. Les deux sont toujours là, la sélection tourne en boucle. Au milieu de la hauteur
          des cartes et collées aux bords de l'écran : -14 px rattrapent la marge de 16 px de la page, il en reste 2. La zone
          du doigt (::after) s'arrête au bord, sinon la page défilait de quelques pixels sur le côté. */}
      <EdgeHint side="left" onClick={() => scrollManually(-1)} label="Produits précédents" className="-left-1 after:left-0 sm:hidden" />
      <EdgeHint side="right" onClick={() => scrollManually(1)} label="Produits suivants" className="-right-1 after:right-0 sm:hidden" />
      {/* Dès `sm`, les flèches plus grandes ; sur ordinateur, à cheval sur le bord du bloc. */}
      <div
        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-between max-sm:hidden"
        role="group"
        aria-label={`Commandes : ${label}`}
      >
        <button
          type="button"
          aria-label="Produits précédents"
          aria-controls="latest-arrivals-carousel"
          className="icon-btn pointer-events-auto max-sm:size-9 border border-line bg-surface/95 shadow-sm backdrop-blur transition-[transform,border-color,background-color,color] hover:scale-105 hover:border-blue-ink hover:bg-surface-2 hover:text-blue-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-ink sm:shadow-lg"
          onClick={() => scrollManually(-1)}
        >
          <ChevronRightIcon size={32} className="rotate-180" />
        </button>
        <button
          type="button"
          aria-label="Produits suivants"
          aria-controls="latest-arrivals-carousel"
          className="icon-btn pointer-events-auto max-sm:size-9 border border-line bg-surface/95 shadow-sm backdrop-blur transition-[transform,border-color,background-color,color] hover:scale-105 hover:border-blue-ink hover:bg-surface-2 hover:text-blue-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-ink sm:shadow-lg"
          onClick={() => scrollManually(1)}
        >
          <ChevronRightIcon size={32} />
        </button>
      </div>
      <div className="card cards-shelf lg:-mx-6">
        <div
          id="latest-arrivals-carousel"
          ref={scrollerRef}
          onScroll={handleScroll}
          {...scrollerHandlers}
          role="region"
          aria-label={label}
          // Ni scroll-snap ni scroll-smooth : voir l'avertissement en tête de useInfiniteCarousel.
          // `py-4 -my-4` : overflow-x force overflow-y à « auto », ce qui rognerait l'ombre des
          // cartes au survol ; on rend l'espace sans décaler la page.
          // `overflow-y-hidden` (25/11) : voir CategoryCarousel, un geste vertical doit aller à la page.
          className="arrival-cards scrollbar-hide -mx-4 -my-4 max-sm:-mx-1 max-sm:px-1 overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 py-4 sm:mx-0 sm:px-1 sm:[mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
        >
          {/* La piste : le conteneur défile sous le doigt, elle glisse toute seule (useInfiniteCarousel). */}
          <div ref={trackRef} className="flex w-full gap-3 sm:gap-4">
            {/* Trois copies : c'est ce qui donne la boucle. Les deux latérales sont cachées aux
                lecteurs d'écran et hors parcours clavier, mais restent cliquables (voir copies.ts). */}
            {COPIES.map((copy) => {
              const { hidden, tabIndex } = copyAccess(copy);
              return products.map((product) => (
                <div
                  key={`${copy}-${product.id}-${product.arrivalVariantId ?? "product"}`}
                  aria-hidden={hidden}
                  className="flex min-w-[150px] shrink-0 basis-[46vw] sm:min-w-0 sm:basis-[270px]"
                >
                  {/* eager : les trois copies partagent les mêmes images (un seul téléchargement chacune) ; « à la demande », celles
                    des copies latérales arrivaient après un grand coup de doigt et laissaient des cartes blanches. */}
                  <ProductCard product={product} sizes="(min-width: 640px) 270px, 46vw" tabIndex={tabIndex} eager deco even palette={palette} chips={arrivalChips(product, kind)} />
                </div>
              ));
            })}
          </div>
        </div>
        {moreHref && moreLabel ? <ShelfLink href={moreHref} label={moreLabel} /> : null}
      </div>
    </div>
  );
}
