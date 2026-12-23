import Link from "next/link";
import type { ReactNode } from "react";
import type { Category } from "@/types/api";
import CategoryArt from "./CategoryArt";
import { categoryCaption, topBrands } from "./labels";

// La page `/boutique` en « Rayons » (12/12, choix de Mehdi parmi trois pistes) : la page montrait quatre noms et laissait
// la moitié de l'écran vide.
// - Ordinateur : une mosaïque sur 3 colonnes et 2 rangées, dont la hauteur suit celle de la fenêtre : toute la page tient
//   sur un écran, sans défiler (demande de Mehdi). Le premier rayon (l'ordre de l'API) prend la grande colonne de gauche,
//   le deuxième le haut à droite, les suivants une colonne chacun. Hors de la grande tuile, la photo est à droite du texte :
//   au-dessus, elle était minuscule (sur 4 colonnes, remarque de Mehdi).
// - Téléphone : des bandes toutes de la même hauteur (demande de Mehdi, pas de grande et de petite), le texte à gauche et
//   la photo à droite, pour que les quatre rayons tiennent sur un écran. Trois marques au plus partout, sur une seule ligne.
// Sur chaque rayon, ses marques les plus fournies mènent directement à la page de la marque : une étape de moins.
//
// Un lien ne peut pas en contenir un autre : la carte n'est donc pas un <a>. Le lien du rayon est étiré sur toute la carte
// (`after:absolute after:inset-0`), et les marques passent au-dessus (`relative z-10`), chacune avec son propre lien.
// Un rayon sans produit reste visible, grisé, barré et sans lien (règle du parcours).
//
// Au back-office (23/12), la même mosaïque s'ouvre dans une fenêtre : avec `onPick`, les liens deviennent des boutons, et la page
// ne change pas. `evenEmpty` : l'appareil d'un client (réparation, reprise) n'a rien à voir avec ce qui est en vente, un rayon
// vide se choisit aussi, et ni les prix ni les quantités ne s'affichent.
type Pick = (category: Category, brand?: string) => void;

export default function CategoryGrid({ categories, onPick, evenEmpty = false }: { categories: Category[]; onPick?: Pick; evenEmpty?: boolean }) {
  return (
    <ul className="grid gap-2.5 sm:grid-cols-2 sm:gap-4 lg:auto-rows-[clamp(9.5rem,calc((100svh-21rem)/2),15rem)] lg:grid-cols-[1.25fr_1fr_1fr]">
      {categories.map((category, index) => (
        <li key={category.slug} className={`flex ${tileSpan(index)}`}>
          <CategoryTile category={category} layout={index === 0 ? "large" : index === 1 ? "wide" : "small"} onPick={onPick} evenEmpty={evenEmpty} />
        </li>
      ))}
    </ul>
  );
}

// La place d'une tuile dans la mosaïque d'ordinateur.
function tileSpan(index: number) {
  if (index === 0) return "lg:row-span-2";
  if (index === 1) return "lg:col-span-2";
  return "";
}

// Le dernier mot et la flèche ne se séparent jamais : la flèche seule à la ligne faisait désordre.
function TileName({ name }: { name: string }) {
  const cut = name.lastIndexOf(" ") + 1;
  return (
    <>
      {name.slice(0, cut)}
      <span className="whitespace-nowrap">
        {name.slice(cut)}
        <span aria-hidden="true" className="ms-1.5 inline-block text-blue-ink transition-transform duration-200 group-hover:translate-x-1">
          →
        </span>
      </span>
    </>
  );
}

// Un lien sur le site, un bouton dans une fenêtre.
function Go({ href, onClick, className, children }: { href: string; onClick?: () => void; className: string; children: ReactNode }) {
  return onClick ? (
    <button type="button" onClick={onClick} className={`text-left ${className}`}>
      {children}
    </button>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

function CategoryTile({ category, layout, onPick, evenEmpty }: { category: Category; layout: "large" | "wide" | "small"; onPick?: Pick; evenEmpty: boolean }) {
  const large = layout === "large";
  const empty = category.productCount === 0 && !evenEmpty;
  const caption = evenEmpty ? null : categoryCaption(category);
  const { shown, more } = topBrands(category.brands, 3);
  const href = `/boutique/${category.slug}`;

  return (
    <div
      className={`category-card neon-deco max-sm:[--art-scale:1] ${large ? "lg:[--art-scale:0.82] lg:[--art-shift:0.1]" : "lg:[--art-scale:1.2]"} group relative flex h-[8.25rem] w-full flex-row-reverse items-stretch overflow-hidden rounded-[var(--radius-block)] border border-line bg-surface sm:h-40 lg:h-auto ${large ? "lg:flex-col" : ""} ${
        empty
          ? "opacity-45"
          : "transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-1 hover:border-blue-ink hover:shadow-lg has-[:focus-visible]:-translate-y-1 has-[:focus-visible]:border-blue-ink"
      }`}
    >
      {/* `--art-scale` règle la taille de la composition. Les appareils avaient été réduits pour laisser dépasser les néons ;
          sans eux, ils sont plus grands (20/12). */}
      {/* La photo : à droite sur téléphone, en haut sur ordinateur, où elle prend toute la place libre.
          `pointer-events-none` (remarque de Mehdi, 12/12) : les appareils, empilés au-dessus du lien étiré, prenaient le
          clic pour eux ; seul le nom menait au rayon. Le clic traverse maintenant la photo jusqu'au lien. */}
      <span className={`pointer-events-none relative block w-[46%] shrink-0 transition-transform duration-300 group-hover:scale-[1.04] ${large ? "lg:w-auto lg:flex-1" : layout === "wide" ? "lg:w-[55%]" : "lg:w-1/2"}`}>
        <CategoryArt
          category={{ kind: category.kind, photos: category.photos, fallbackImage: category.fallbackImage }}
          className={`absolute inset-1 sm:inset-2 ${large ? "lg:inset-4" : "lg:inset-2"}`}
          fill={large ? 0.92 : 0.88}
          sizes={layout === "small" ? "(min-width: 1024px) 300px, 45vw" : "(min-width: 1024px) 600px, 45vw"}
        />
      </span>

      <div className={`flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 py-2 ${large ? "lg:flex-none lg:p-6 lg:pt-1" : "lg:p-5"}`}>
        <h2 className={`font-display font-bold ${large ? "text-lg lg:text-2xl" : "text-lg"} ${empty ? "line-through" : ""}`}>
          {empty ? (
            category.name
          ) : (
            <Go href={href} onClick={onPick && (() => onPick(category))} className="outline-none after:absolute after:inset-0 after:content-['']">
              {/* Sur téléphone, « Ordinateurs portables » passait sur deux lignes et cassait le rythme des bandes (19/12). */}
              {category.kind === "laptop" ? (
                <>
                  <span className="sm:hidden">
                    <TileName name="PC portables" />
                  </span>
                  <span className="max-sm:hidden">
                    <TileName name={category.name} />
                  </span>
                </>
              ) : (
                <TileName name={category.name} />
              )}
            </Go>
          )}
        </h2>
        {caption ? (
          <p className="text-sm text-ink-muted">
            {caption.from ?? caption.count}
            {/* Le nombre de modèles, en plus du prix, seulement là où il y a la place. */}
            {caption.from ? <span className="hidden sm:inline">{` · ${caption.count}`}</span> : null}
          </p>
        ) : null}
        {!empty && shown.length > 0 ? (
          <ul aria-label={`Marques de ${category.name}`} className="mt-1 flex h-6 flex-wrap gap-1.5 overflow-hidden">
            {shown.map((brand) => (
              <li key={brand.slug}>
                <Go
                  href={`${href}/${brand.slug}`}
                  onClick={onPick && (() => onPick(category, brand.slug))}
                  className="relative z-10 inline-block rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-xs font-medium transition-colors hover:border-blue-ink hover:text-blue-ink"
                >
                  {brand.name}
                </Go>
              </li>
            ))}
            {more > 0 ? (
              <li className="px-1 py-0.5 text-xs text-ink-muted" aria-label={`et ${more} autres`}>
                +{more}
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
