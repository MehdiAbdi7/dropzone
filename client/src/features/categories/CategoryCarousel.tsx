"use client";

import Link from "next/link";
import { useInfiniteCarousel } from "@/features/carousel/useInfiniteCarousel";
import type { Category } from "@/types/api";
import CategoryArt from "./CategoryArt";

// Les catégories de l'accueil (refonte du 11/11 au soir) : des cartes toutes pareilles, la photo
// et le nom, rien d'autre, qui défilent seules en boucle. C'est ce qui enlève le côté statique de
// la page sans empiler d'effets. Sur téléphone (22/12), une grille, toutes visibles (carousel.css).
// Chaque carte mène à sa catégorie dans la Boutique.
//
// Sur ordinateur, la fenêtre du carrousel est étroite (600 px, deux cartes et demie) : avec trois
// ou quatre catégories seulement, une fenêtre plus large montrerait déjà la première de nouveau à
// côté de la dernière. Les bords s'effacent en fondu au lieu de s'arrêter net.
export default function CategoryCarousel({ categories }: { categories: Category[] }) {
  const { scrollerRef, trackRef, handleScroll, scrollerHandlers } = useInfiniteCarousel(categories.length, undefined, true);

  return (
    // dir="ltr" même en arabe : la boucle calcule ses positions avec scrollLeft, qui devient
    // négatif dans un conteneur de droite à gauche.
    // Sur grand écran (lg), la fenêtre s'élargit jusqu'aux traits de néon des bords de la section
    // (NeonFrame, environ 260 px chacun) : toute la largeur, moins 36 rem pour les deux côtés, sans dépasser 1100 px
    // (25/11) : la sélection du dessous (ArrivalsCarousel) doit rester plus large que les catégories.
    <div dir="ltr" className="card cards-shelf sm:mx-auto sm:max-w-[600px] lg:max-w-[calc(min(1100px,100vw-36rem)+3rem)]">
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        {...scrollerHandlers}
        role="region"
        aria-label="Catégories"
        // Ni scroll-snap ni scroll-smooth : voir l'avertissement en tête de useInfiniteCarousel.
        // `py-4 -my-4` : overflow-x force overflow-y à « auto », ce qui rognerait l'ombre et le
        // léger soulèvement des cartes au survol ; on rend l'espace sans décaler la page.
        // `overflow-y-hidden` (25/11) : sans lui la piste défile aussi à la verticale de quelques pixels, et sur
        // iPhone un doigt posé dessus pour faire défiler la page restait accroché à la piste.
        className="category-scroller scrollbar-hide -mx-4 -my-4 max-sm:-mx-1 max-sm:px-1 overflow-x-auto overflow-y-hidden overscroll-x-contain px-4 py-4 sm:mx-0 sm:px-1 sm:[mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
      >
        {/* La piste : le conteneur défile sous le doigt, elle glisse toute seule (useInfiniteCarousel). */}
        <div ref={trackRef} className="category-track flex w-full gap-3 sm:gap-4">
          {/* Trois copies : c'est ce qui donne la boucle. Les deux latérales sont cachées aux
              lecteurs d'écran et hors parcours clavier : la liste ne doit être lue qu'une fois. */}
          {[0, 1, 2].map((copy) =>
            categories.map((category) => (
              <Link
                key={`${copy}-${category.slug}`}
                href={`/boutique/${category.slug}`}
                data-copy={copy}
                aria-hidden={copy !== 1}
                tabIndex={copy !== 1 ? -1 : undefined}
                className="card neon-deco neon-plain category-card group block shrink-0 basis-[32%] transition-[border-color,transform] sm:basis-[250px] sm:hover:-translate-y-0.5"
              >
                {/* overflow-hidden : le cadre de CategoryArt dépasse un peu sous la vignette, ce qui
                    ferait défiler le carrousel à la verticale (voir plus haut, overflow-x). */}
                <span className="relative block h-20 overflow-hidden sm:h-48">
                  <CategoryArt
                    category={{ kind: category.kind, photos: category.photos, fallbackImage: category.fallbackImage }}
                    className="absolute inset-x-2 top-3 bottom-0 sm:inset-x-3 sm:top-4"
                    sizes="(min-width: 640px) 250px, 45vw"
                    eager
                  />
                </span>
                <span className="block px-1 pt-1 pb-2 text-center font-display text-[clamp(0.6rem,3.2vw,0.8rem)] font-bold sm:px-3 sm:pb-4 sm:text-lg">{category.name}</span>
              </Link>
            )),
          )}
        </div>
      </div>
    </div>
  );
}
