import Image from "next/image";
import Link from "next/link";
import { CONDITION_LABELS } from "@/config/catalog";
import { formatPrice } from "@/lib/format";
import type { ProductDetail } from "@/types/api";
import { offerVariants, unitSummary, type ViewerColor, type ViewerStock } from "./colorViewerRules";
import { colorHref } from "./colors";
import type { JourneyCondition } from "./journey";
import SpecList from "./SpecList";
import { modelSpecs } from "./specRows";
import { conditionHref } from "./variantViewerRules";

// Une ligne de ce qui est en stock : la photo en miniature, le nom, l'essentiel des appareils, le prix.
function OfferLine({ photo, name, summary, stock }: { photo: string; name: string; summary: string; stock: ViewerStock }) {
  return (
    <>
      <Image src={photo} alt="" width={48} height={48} unoptimized draggable={false} className="size-12 shrink-0 object-contain" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2 text-[0.9375rem] font-bold">
          {name}
          <span className="shrink-0 font-display">
            {stock.count > 1 ? <span className="text-xs font-semibold text-ink-muted">dès </span> : null}
            {formatPrice(stock.from)}
          </span>
        </span>
        <span className="block text-xs text-ink-muted">{summary}</span>
      </span>
      <span aria-hidden="true" className="text-blue-ink">
        →
      </span>
    </>
  );
}

// La fiche d'une couleur épuisée (23/12, demande de Mehdi) : la même que celle d'un appareil en stock, en texte. Les autres
// couleurs n'ont qu'une miniature : en grand, elles voleraient la vedette à celle que le client regarde. Dessous, ce qu'il peut acheter : d'abord cette
// couleur dans l'autre état, puis les autres couleurs dans le même.
export default function SoldOutColor({
  product,
  color,
  condition,
  others,
  photoOf,
  outOfBudget,
  onPick,
}: {
  product: ProductDetail;
  color: ViewerColor;
  condition: JourneyCondition;
  others: { color: ViewerColor; index: number }[];
  photoOf: (color: ViewerColor) => string;
  outOfBudget: (name: string) => boolean;
  onPick: (index: number) => void;
}) {
  const otherState: JourneyCondition = condition === "new" ? "refurbished" : "new";
  const elsewhere = color[otherState];
  const summary = (name: string, state: JourneyCondition) => unitSummary(offerVariants(product, name, state));
  const inOtherState = product.variants.some((variant) => variant.condition === otherState && variant.stock > 0);
  // Plus d'une rangée de lignes (elles vont par deux) : le bloc peut défiler, voir color-viewer.css.
  const long = others.length > 2 || (elsewhere !== null && others.length > 0);

  return (
    <div className="viewer-offers">
      <div className="viewer-none card neon-deco" data-long={long ? "" : undefined}>
        <div className="viewer-none-head">
          <p className="font-display text-2xl font-bold">{color.name}</p>
          <span className="viewer-badge">Pas disponible pour le moment</span>
        </div>

        <SpecList compact rows={modelSpecs(product, condition === "new")} />

        <div className="mt-auto grid gap-4">
          {elsewhere ? (
            <section>
              <h4 className="spec-group-title">Cette couleur en {CONDITION_LABELS[otherState].toLowerCase()}</h4>
              <Link href={colorHref(product.slug, color.name, otherState === "new" ? "neuf" : "occasion")} className="viewer-none-row">
                <OfferLine photo={photoOf(color)} name={color.name} summary={summary(color.name, otherState)} stock={elsewhere} />
              </Link>
            </section>
          ) : null}

          {others.length > 0 ? (
            <section>
              <h4 className="spec-group-title">En stock en {CONDITION_LABELS[condition].toLowerCase()}</h4>
              <ul className={others.length > 1 ? "grid gap-x-8 md:grid-cols-2" : undefined}>
                {others.map(({ color: other, index }) => {
                  const stock = other[condition];
                  return stock ? (
                    <li key={other.name}>
                      <button type="button" className={`viewer-none-row ${outOfBudget(other.name) ? "out-of-budget" : ""}`} onClick={() => onPick(index)}>
                        <OfferLine photo={photoOf(other)} name={other.name} summary={summary(other.name, condition)} stock={stock} />
                      </button>
                    </li>
                  ) : null;
                })}
              </ul>
            </section>
          ) : null}

          {!elsewhere && others.length === 0 ? (
            <Link href={inOtherState ? conditionHref(product, otherState) : "/boutique"} className="btn btn-outline">
              {inOtherState ? `Voir ce modèle en ${CONDITION_LABELS[otherState].toLowerCase()}` : "Voir les autres modèles"}
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
