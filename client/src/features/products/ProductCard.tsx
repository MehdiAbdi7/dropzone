import Link from "next/link";
import ProductImage from "@/components/ui/ProductImage";
import { CONDITION_LABELS } from "@/config/catalog";
import { formatPrice } from "@/lib/format";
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
}: {
  product: ProductCardData;
  sizes: string;
  href?: string;
  tabIndex?: -1;
  // Image chargée tout de suite : les copies d'un carrousel en boucle (voir ProductImage).
  eager?: boolean;
  // Le décor néon des conteneurs (accueil, 03/12) ; le fond de la photo le laisse alors transparaître.
  deco?: boolean;
}) {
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
      className={`card ${deco ? "neon-deco" : ""} group flex w-full flex-col gap-2 p-2 transition-[border-color,box-shadow] sm:gap-3 sm:p-3 sm:hover:border-blue-ink sm:hover:shadow-[var(--shadow)]`}
    >
      <div className={`relative aspect-[1/0.9] overflow-hidden rounded-[10px] sm:aspect-square ${deco ? "bg-surface-2/60" : "bg-surface-2"}`}>
        <ProductImage src={product.image} alt="" sizes={sizes} eager={eager} />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
          {!product.inStock ? <span className="badge badge-out">Rupture</span> : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 px-0 pb-0.5 sm:px-1">
        <div className="flex min-h-5 flex-wrap items-center gap-1">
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
          <p className="truncate text-[0.7rem] text-ink-muted sm:text-xs">
            <span className="max-sm:sr-only">Couleur : </span>
            <span className="font-semibold text-ink">{product.arrivalColor}</span>
          </p>
        ) : null}
        {chips.length ? (
          <ul className="flex flex-wrap gap-1 pt-0.5">
            {chips.map((chip) => (
              <li key={chip} className="max-w-full truncate rounded-md border border-line px-1.5 py-0.5 text-[0.65rem] font-semibold text-ink-muted sm:text-[0.7rem]">
                {chip}
              </li>
            ))}
          </ul>
        ) : null}
        {/* Le prix, séparé par un trait et toujours en bas : les cartes d'une rangée s'alignent. */}
        <div className="mt-auto pt-1.5 sm:pt-2">
          <div className="border-t border-line pt-1.5 sm:pt-2">
            {product.inStock ? (
              <p className="flex flex-col leading-tight sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                <span className="text-[0.7rem] text-ink-muted sm:text-xs">{product.arrivalVariantId ? "Prix" : "À partir de"}</span>
                <span className="font-display text-sm font-bold whitespace-nowrap text-blue-ink sm:text-base">{formatPrice(product.minPrice)}</span>
              </p>
            ) : (
              <p className="text-sm text-ink-muted">Bientôt de retour</p>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
