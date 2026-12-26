import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";
import StandPhoto from "@/components/ui/StandPhoto";
import { CONDITION_LABELS } from "@/config/catalog";
import { formatPrice } from "@/lib/format";
import type { ProductCard } from "@/types/api";
import { modelHref } from "./links";

// La carte d'un autre modèle de la série, sous une fiche (SeriesOffers) : la photo, le nom, une ligne de prix par état en stock. Elle
// ouvre la page de la catégorie sur ce modèle.
export default function ModelCard({
  category,
  product,
  sizes,
  wide = false,
}: {
  category: string;
  product: Pick<ProductCard, "name" | "slug" | "image" | "newFrom" | "refurbishedFrom">;
  sizes: string;
  // Couchée : la photo à gauche, le nom et les prix à droite.
  wide?: boolean;
}) {
  return (
    <Link
      href={modelHref(category, product.slug)}
      className={`card group flex w-full gap-3 p-2.5 transition-[border-color,box-shadow] hover:border-blue-ink hover:shadow-[var(--shadow)] sm:p-3 ${wide ? "items-center sm:gap-5" : "flex-col"}`}
    >
      <div className={`relative aspect-square overflow-hidden rounded-[10px] bg-surface-2 ${wide ? "w-2/5 max-w-48 shrink-0" : ""}`}>
        <StandPhoto src={product.image} alt="" sizes={sizes} plinth={false} />
      </div>
      <div className={`flex flex-1 flex-col gap-1 px-1 pb-0.5 ${wide ? "min-w-0 sm:gap-2" : ""}`}>
        <h3 className={`leading-snug group-hover:text-blue-ink ${wide ? "text-base sm:text-xl" : "text-sm sm:text-[0.95rem]"}`}>{product.name}</h3>
        <div className={`space-y-0.5 pt-1 text-ink-muted ${wide ? "text-xs sm:text-sm" : "mt-auto text-xs"}`}>
          {product.newFrom !== null ? (
            <p>
              {CONDITION_LABELS.new} dès <span className="font-display text-sm font-bold whitespace-nowrap text-ink">{formatPrice(product.newFrom)}</span>
            </p>
          ) : null}
          {product.refurbishedFrom !== null ? (
            <p>
              {CONDITION_LABELS.refurbished} dès{" "}
              <span className="font-display text-sm font-bold whitespace-nowrap text-ink">
                {formatPrice(product.refurbishedFrom)}
              </span>
            </p>
          ) : null}
        </div>
        {/* Couchée : un bouton pour remplir la carte, sous les prix (26/12, capture de Mehdi : à côté, il écrasait le nom et les
            prix sur un écran moyen). Toute la carte est le lien. */}
        {wide ? (
          <span aria-hidden="true" className="btn btn-primary mt-2 gap-2 self-start whitespace-nowrap max-md:hidden">
            Voir le modèle
            <ArrowRightIcon size={16} />
          </span>
        ) : null}
      </div>
    </Link>
  );
}
