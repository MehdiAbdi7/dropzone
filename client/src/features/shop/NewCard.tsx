import type { ReactNode } from "react";
import { type Palette, swatchOf } from "@/config/colors";
import AddToCartButton from "@/features/cart/AddToCartButton";
import GiftList from "@/features/products/GiftList";
import type { Variant } from "@/types/api";
import BudgetNote from "./BudgetNote";
import SpecList from "./SpecList";
import { type SpecRow, unitRows, withoutRows } from "./specRows";

// La fiche d'un neuf scellé : la même mise en page que la carte d'une occasion (RefurbishedCard), fusionnée avec les
// caractéristiques. Le prix et la pastille « Neuf scellé » (à la place de la note d'état), les détails du gérant, UN tableau de
// caractéristiques, les articles offerts, puis l'ajout au panier tout en bas. Pas de phrase d'explication : des titres seulement.
export default function NewCard({ variant, palette, specs = [], budgeted = true, options }: { variant: Variant; palette: Palette; specs?: SpecRow[]; budgeted?: boolean; options?: ReactNode }) {
  const color = variant.options.Couleur;
  const swatch = color ? swatchOf(color, palette) : null;
  const own = unitRows(variant);
  const colorRow: [string, ReactNode][] = color
    ? [
        [
          "Couleur",
          <span key="color" className="inline-flex items-center gap-1.5">
            {swatch ? (
              <span aria-hidden="true" className="size-3.5 rounded-full border border-black/20" style={{ background: swatch }} />
            ) : null}
            {color}
          </span>,
        ],
      ]
    : [];
  // Un seul tableau, sur tous les écrans (05/12) : les lignes de l'appareil, puis celles du modèle qu'elles ne disent pas déjà.
  const ownRows: [string, ReactNode][] = [...colorRow, ...own];
  const modelRows = withoutRows(specs, own);

  return (
    <article className="card neon-deco flex flex-col gap-4 p-5 lg:gap-2 lg:px-4 lg:py-3">
      {budgeted ? <BudgetNote price={variant.price} /> : null}
      {/* Plus de prix en tête de carte (30/11, remarque de Mehdi) : il est en clair sur le bouton d'ajout au panier. */}
      <header className={`flex justify-between gap-3 ${options ? "flex-wrap items-center" : "items-baseline"}`}>
        {/* `options` : les choix (stockage…), dans le coin haut gauche, en face de « Neuf scellé ». */}
        {options ? (
          <div className="min-w-0 flex-1 basis-64 space-y-2">
            {options}
            {variant.details ? <p className="break-words font-semibold">{variant.details}</p> : null}
          </div>
        ) : (
          <p className="min-w-0 break-words font-semibold">{variant.details}</p>
        )}
        <p className="shrink-0 font-display text-xl font-bold">
          Neuf <span className="text-sm font-semibold text-ink-muted">scellé</span>
        </p>
      </header>

      {ownRows.length + modelRows.length > 0 ? (
        <section aria-label="Caractéristiques de cet appareil" className="border-t border-line pt-3 lg:pt-1.5">
          <h3 className="sr-only">Caractéristiques</h3>
          <SpecList rows={[...ownRows, ...modelRows]} compact />
        </section>
      ) : null}

      <GiftList gifts={variant.gifts} />
      <div className="buy-dock">
        <AddToCartButton variant={variant} />
      </div>
    </article>
  );
}
