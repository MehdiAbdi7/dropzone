import type { ReactNode } from "react";
import { type Palette, swatchOf } from "@/config/colors";
import AddToCartButton from "@/features/cart/AddToCartButton";
import GiftList from "@/features/products/GiftList";
import type { Variant } from "@/types/api";
import SpecList from "./SpecList";
import { type SpecRow, unitRows, withoutRows } from "./specRows";

// La fiche d'un neuf scellé : la même mise en page que la carte d'une occasion (RefurbishedCard), fusionnée avec les
// caractéristiques. Le prix et la pastille « Neuf scellé » (à la place de la note d'état), les détails du gérant, UN tableau de
// caractéristiques, les articles offerts, puis l'ajout au panier tout en bas. Pas de phrase d'explication : des titres seulement.
export default function NewCard({ variant, palette, specs = [] }: { variant: Variant; palette: Palette; specs?: SpecRow[] }) {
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
  // Comme la carte d'une occasion : les lignes de l'appareil toujours là, celles du modèle sur téléphone seulement (sur
  // ordinateur, elles sont dans le tableau pleine largeur sous la visionneuse, voir ProductFacts).
  const ownRows: [string, ReactNode][] = [...colorRow, ...own];
  const modelRows = withoutRows(specs, own);

  return (
    <article className="card neon-deco neon-edge flex flex-col gap-4 p-5 pl-6 lg:gap-3 lg:p-4 lg:pl-5">
      {/* Plus de prix en tête de carte (30/11, remarque de Mehdi) : il est en clair sur le bouton d'ajout au panier. */}
      <header className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 break-words font-semibold">{variant.details}</p>
        <p className="shrink-0 font-display text-xl font-bold">
          Neuf <span className="text-sm font-semibold text-ink-muted">scellé</span>
        </p>
      </header>

      {ownRows.length + modelRows.length > 0 ? (
        <section aria-label="Caractéristiques de cet appareil" className="border-t border-line pt-3">
          <h3 className="mb-1 font-display text-lg font-bold">Caractéristiques</h3>
          {/* Téléphone et tablette : un seul tableau (deux colonnes dès la tablette). Ordinateur : seulement les lignes de l'appareil,
              celles du modèle sont dans le tableau pleine largeur sous la visionneuse (ProductFacts). */}
          <div className="lg:hidden">
            <SpecList rows={[...ownRows, ...modelRows]} wide />
          </div>
          <div className="max-lg:hidden">
            <SpecList rows={ownRows} compact />
          </div>
        </section>
      ) : null}

      <GiftList gifts={variant.gifts} />
      <div className="buy-dock">
        <AddToCartButton variant={variant} />
      </div>
    </article>
  );
}
