import Link from "next/link";
import { type Palette, swatchOf } from "@/config/colors";
import CardPrice from "@/components/ui/CardPrice";
import StandPhoto from "@/components/ui/StandPhoto";
import { CONDITION_LABELS } from "@/config/catalog";
import { colorHref } from "@/features/shop/colors";
import { arrivalChips } from "./arrivalChips";
import type { ProductCard as ProductCardData } from "@/types/api";

// Toute la carte est un seul lien vers la fiche : il faut choisir une variante (ou
// un appareil reconditionné) avant d'ajouter au panier. Pas de pastille du panier sur la
// carte (retirée le 13/11, décision de Mehdi) : elle ressemblait à un bouton d'ajout
// alors qu'elle ne faisait qu'ouvrir la fiche.
// `href` : une autre page que la fiche (la liste des reconditionnés mène à leur radiographie).
// `tabIndex` : -1 pour une copie de carrousel en boucle (voir features/carousel/copies.ts).
export default function ProductCard({
  product,
  sizes,
  href,
  tabIndex,
  eager = false,
  deco = false,
  palette = {},
}: {
  product: ProductCardData;
  sizes: string;
  href?: string;
  tabIndex?: -1;
  // Image chargée tout de suite : les copies d'un carrousel en boucle (voir ProductImage).
  eager?: boolean;
  // La carte de « Notre sélection » : texte centré, « Voir le produit ». Plus de décor dans les coins
  // (19/12, avis design : trois couches de néon, le produit ne respirait plus).
  deco?: boolean;
  // Les teintes réglées dans Listes, pour la pastille devant la couleur ; une couleur sans teinte reste un nom seul.
  palette?: Palette;
}) {
  const swatch = product.arrivalColor ? swatchOf(product.arrivalColor, palette) : null;
  const chips = arrivalChips(product);
  const arrivalStep = product.hasRefurbished ? "occasion" : product.hasNew ? "neuf" : null;
  const productHref =
    href ??
    (product.arrivalVariantId && arrivalStep
      ? product.arrivalColor
        ? colorHref(product.slug, product.arrivalColor, arrivalStep)
        : `/produits/${product.slug}/${arrivalStep}`
      : `/produits/${product.slug}`);

  return (
    <Link
      href={productHref}
      tabIndex={tabIndex}
      className={`card ${deco ? "neon-deco " : ""}group flex w-full flex-col gap-2 p-2 transition-[border-color,box-shadow] sm:gap-3 sm:p-3 sm:hover:border-blue-ink sm:hover:shadow-[var(--shadow)]`}
    >
      {/* « Notre sélection » (20/12) : la photo est posée sur la carte elle-même, sans rectangle d'une autre teinte. Sans découpe non
          plus : elle tranchait net l'ombre sous le socle, ce qui se voyait comme une coupure. */}
      <div className={`relative aspect-[4/3] rounded-[10px] ${deco ? "" : "overflow-hidden bg-surface-2"}`}>
        <StandPhoto src={product.image} alt="" sizes={sizes} eager={eager} />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
          {!product.inStock ? <span className="badge badge-out">Rupture</span> : null}
        </div>
      </div>
      {/* « Notre sélection » : tout est centré, comme le prix et le bouton (19/12, « équilibre-la bien »). */}
      <div className={`flex flex-1 flex-col gap-1 px-0 sm:px-1 ${deco ? "relative z-[1] items-center text-center" : "pb-0.5"}`}>
        <div className={`flex min-h-5 flex-wrap items-center gap-1 ${deco ? "justify-center" : ""}`}>
          {product.hasRefurbished ? (
            <span className="badge badge-refurb">{CONDITION_LABELS.refurbished}</span>
          ) : null}
          {product.hasNew ? <span className="badge badge-new">{CONDITION_LABELS.new}</span> : null}
        </div>
        <p className="text-[0.7rem] font-semibold text-ink-muted sm:text-xs">{product.brand ?? product.category.name}</p>
        <h3 className="line-clamp-3 sm:line-clamp-2 text-[0.8rem] leading-snug sm:text-[0.95rem] sm:group-hover:text-blue-ink">
          {product.name}
        </h3>
        {product.arrivalColor ? (
          <p className="max-w-full truncate text-[0.7rem] text-ink-muted sm:text-xs">
            <span className="max-sm:sr-only">Couleur : </span>
            {swatch ? (
              <span aria-hidden="true" className="me-1 inline-block size-3 rounded-full border border-white/40 align-[-0.125rem]" style={{ background: swatch }} />
            ) : null}
            <span className="font-semibold text-ink">{product.arrivalColor}</span>
          </p>
        ) : null}
        {chips.length ? (
          <ul className={`flex flex-wrap gap-1 pt-0.5 ${deco ? "justify-center" : ""}`}>
            {chips.map((chip) => (
              <li key={chip} className="max-w-full truncate rounded-md border border-line px-1.5 py-0.5 text-[0.65rem] font-semibold text-ink-muted sm:text-[0.7rem]">
                {chip}
              </li>
            ))}
          </ul>
        ) : null}
        {/* Le prix, séparé par un trait et toujours en bas : les cartes d'une rangée s'alignent. */}
        <div className={`mt-auto pt-1.5 sm:pt-2 ${deco ? "w-full" : ""}`}>
          <div className="border-t border-line pt-1.5 sm:pt-2">
            {product.inStock ? (
              <CardPrice label={product.arrivalVariantId ? "Prix" : "À partir de"} price={product.minPrice} />
            ) : (
              <p className="text-sm text-ink-muted">Bientôt de retour</p>
            )}
          </div>
        </div>
        {/* « Notre sélection » (19/12) : on voit que la carte s'ouvre. Ce n'est qu'un habillage (`span`), pas un second lien :
            toute la carte est déjà le lien, et un bouton dans un lien est interdit en HTML. */}
        {deco ? (
          <span className="btn btn-primary btn-calm btn-small mt-0.5 w-full sm:mt-1">Voir le produit</span>
        ) : null}
      </div>
    </Link>
  );
}
