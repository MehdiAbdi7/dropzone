import Image from "next/image";
import Link from "next/link";
import { CONDITION_LABELS } from "@/config/catalog";
import { formatPrice } from "@/lib/format";
import type { ViewerColor, ViewerStock } from "./colorViewerRules";
import { colorHref } from "./colors";
import type { JourneyCondition } from "./journey";

const priceText = (stock: ViewerStock) => (stock.count > 1 ? `dès ${formatPrice(stock.from)}` : formatPrice(stock.from));

// Ce que montre la visionneuse à côté d'une couleur épuisée (23/12, demande de Mehdi) : à la place d'un cul-de-sac, les couleurs
// en stock en cartes (photo, nom, prix) sur lesquelles on clique, et la même couleur dans l'autre état si elle existe.
export default function SoldOutColor({
  slug,
  color,
  condition,
  others,
  photoOf,
  outOfBudget,
  onPick,
}: {
  slug: string;
  color: ViewerColor;
  condition: JourneyCondition;
  others: { color: ViewerColor; index: number }[];
  photoOf: (index: number) => string;
  outOfBudget: (name: string) => boolean;
  onPick: (index: number) => void;
}) {
  const otherState: JourneyCondition = condition === "new" ? "refurbished" : "new";
  const elsewhere = color[otherState];
  return (
    <div className="viewer-offers">
      <div className="viewer-none card neon-deco">
        <div className="flex flex-col items-center gap-2.5">
          <p className="font-display text-2xl font-bold lg:text-3xl">{color.name}</p>
          <span className="viewer-badge">Pas disponible pour le moment</span>
        </div>

        {others.length > 0 ? (
          <div className="flex w-full flex-col gap-3">
            <p className="spec-group-title !mb-0 !border-0 !pb-0">En stock en {CONDITION_LABELS[condition].toLowerCase()}</p>
            <ul className="flex flex-wrap justify-center gap-3">
              {others.map(({ color: other, index }) => {
                const stock = other[condition];
                return (
                  <li key={other.name} className="flex min-w-30 max-w-52 flex-1">
                    <button
                      type="button"
                      className={`viewer-none-card ${outOfBudget(other.name) ? "out-of-budget" : ""}`}
                      onClick={() => onPick(index)}
                    >
                      <span className="relative block h-24 w-full lg:h-[clamp(6rem,calc(100svh-41rem),9rem)]">
                        <Image src={photoOf(index)} alt="" fill unoptimized draggable={false} sizes="200px" className="object-contain" />
                      </span>
                      <span className="mt-auto text-sm font-semibold">{other.name}</span>
                      {stock ? <span className="font-display font-bold text-blue-ink">{priceText(stock)}</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {elsewhere ? (
          <Link href={colorHref(slug, color.name, otherState === "new" ? "neuf" : "occasion")} className="btn btn-outline">
            {color.name} en {CONDITION_LABELS[otherState].toLowerCase()} · {priceText(elsewhere)} →
          </Link>
        ) : null}
      </div>
    </div>
  );
}
