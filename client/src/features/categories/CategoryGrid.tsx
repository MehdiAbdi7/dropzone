import Link from "next/link";
import type { Category } from "@/types/api";
import CategoryArt from "./CategoryArt";
import { categoryCaption } from "./labels";

// La page `/boutique` (refonte du 12/11, décision de Mehdi) : les catégories seules, en cartes
// (la composition de photos réglée dans Personnalisation, et le nom). Plus de marques ni de
// types en dessous : on les choisit sur la page de la catégorie. Une catégorie sans produit
// reste visible, grisée, barrée et sans lien (règle du parcours).
// Refonte du 30/11 (conseils UI/UX de Claude, validés par Mehdi) : sous le nom, une ligne « 38 modèles · dès 38 000 DA » pour aider à
// choisir, une flèche qui dit « on peut cliquer », et un survol plus net (la carte se soulève, son bord devient bleu, la photo grossit
// un peu). Le clavier a le même retour que la souris (`focus-visible`).
export default function CategoryGrid({ categories }: { categories: Category[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
      {categories.map((category) => {
        const empty = category.productCount === 0;
        const caption = categoryCaption(category);
        const body = (
          <>
            <span className="relative mx-3 mt-3 block aspect-[5/4] overflow-hidden transition-transform duration-300 group-hover:scale-[1.03]">
              <CategoryArt
                category={{ kind: category.kind, photos: category.photos, fallbackImage: category.fallbackImage }}
                className="absolute inset-0"
                sizes="(min-width: 768px) 260px, 45vw"
              />
            </span>
            <span className="block px-3 pt-1 pb-4 text-center">
              <span className={`flex items-center justify-center gap-1.5 font-display text-sm font-bold sm:text-base ${empty ? "line-through" : ""}`}>
                {category.name}
                {empty ? null : (
                  <span aria-hidden="true" className="text-blue-ink transition-transform duration-200 group-hover:translate-x-1 group-focus-visible:translate-x-1">
                    →
                  </span>
                )}
              </span>
              {caption ? (
                // Téléphone : le nombre sur une ligne, le prix dessous (« dès 24 000 DA » ne se coupe jamais, `DA` seul à la
                // ligne faisait désordre) ; dès 640 px, tout tient sur une ligne séparée par « · ».
                <span className="mt-0.5 block text-xs text-ink-muted sm:text-sm">
                  <span className="block sm:inline">{caption.count}</span>
                  {caption.from ? (
                    <>
                      <span aria-hidden="true" className="hidden sm:inline">
                        {" · "}
                      </span>
                      <span className="block whitespace-nowrap sm:inline">{caption.from}</span>
                    </>
                  ) : null}
                </span>
              ) : null}
            </span>
          </>
        );
        const frame = "neon-deco block h-full rounded-[var(--radius-block)] border bg-surface";
        return (
          <li key={category.slug} className="flex">
            {empty ? (
              <div aria-disabled="true" className={`${frame} w-full border-line opacity-45`}>
                {body}
              </div>
            ) : (
              <Link
                href={`/boutique/${category.slug}`}
                className={`${frame} group w-full border-line transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-1 hover:border-blue-ink hover:shadow-lg focus-visible:-translate-y-1 focus-visible:border-blue-ink focus-visible:shadow-lg`}
              >
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
