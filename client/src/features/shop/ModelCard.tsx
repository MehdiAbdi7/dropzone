import Link from "next/link";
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
}: {
  category: string;
  product: Pick<ProductCard, "name" | "slug" | "image" | "newFrom" | "refurbishedFrom">;
  sizes: string;
}) {
  return (
    <Link
      href={modelHref(category, product.slug)}
      className="card group flex w-full flex-col gap-3 p-2.5 transition-[border-color,box-shadow] hover:border-blue-ink hover:shadow-[var(--shadow)] sm:p-3"
    >
      <div className="relative aspect-square overflow-hidden rounded-[10px] bg-surface-2">
        <StandPhoto src={product.image} alt="" sizes={sizes} plinth={false} />
      </div>
      <div className="flex flex-1 flex-col gap-1 px-1 pb-0.5">
        <h3 className="text-sm leading-snug group-hover:text-blue-ink sm:text-[0.95rem]">{product.name}</h3>
        <div className="mt-auto space-y-0.5 pt-1 text-xs text-ink-muted">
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
      </div>
    </Link>
  );
}
