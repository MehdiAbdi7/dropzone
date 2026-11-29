import { type Palette, swatchOf } from "@/config/colors";
import AddToCartButton from "@/features/cart/AddToCartButton";
import GiftList from "@/features/products/GiftList";
import { formatPrice } from "@/lib/format";
import type { Variant } from "@/types/api";
import { dealFacts } from "./dealLabels";

// La fiche d'un neuf scellé (29/11, remarque de Mehdi : « même structure que la fiche de l'occasion, la mieux construite »).
// Mêmes blocs, dans le même ordre que RefurbishedCard : le prix, la couleur et les options choisies, la garantie, l'origine et la
// référence, une pastille à la place de la note d'état, les détails du gérant, un encadré (ici ce que garantit un neuf, là
// l'état de l'occasion), les articles offerts, puis l'ajout au panier de cet appareil précis.
export default function NewCard({ variant, palette }: { variant: Variant; palette: Palette }) {
  const { Couleur: color, ...otherOptions } = variant.options;
  const swatch = color ? swatchOf(color, palette) : null;
  const facts = dealFacts(variant);

  return (
    <article className="card neon-edge grid gap-4 p-5 pl-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-display text-2xl font-bold">
            {formatPrice(variant.price)} <span className="text-sm font-semibold text-ink-muted">TTC</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            {color ? (
              <span className="inline-flex items-center gap-1.5 font-semibold">
                {swatch ? (
                  <span aria-hidden="true" className="size-3.5 rounded-full border border-black/20" style={{ background: swatch }} />
                ) : null}
                {color}
              </span>
            ) : null}
            {Object.values(otherOptions).map((value) => (
              <span key={value} className="text-ink-muted">
                · {value}
              </span>
            ))}
          </p>
          {/* La garantie, l'origine et la référence à donner au téléphone. */}
          {facts.length > 0 ? <p className="text-sm text-ink-muted">{facts.join(" · ")}</p> : null}
        </div>
        <p className="flex flex-col items-center leading-none" aria-label="Neuf scellé">
          <span className="font-display text-2xl font-bold">Neuf</span>
          <span className="mt-1 text-xs text-ink-muted">scellé</span>
        </p>
      </header>

      {variant.details ? <p className="break-words font-semibold">{variant.details}</p> : null}

      <div className="space-y-1.5 rounded-lg border border-line p-3 text-sm">
        <p className="font-semibold">Neuf, jamais ouvert, dans sa boîte d&apos;origine scellée.</p>
        <p className="text-ink-muted">Aucune pièce changée, aucun défaut.</p>
      </div>

      <GiftList gifts={variant.gifts} />
      <AddToCartButton variant={variant} />
    </article>
  );
}
