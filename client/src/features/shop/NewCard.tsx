import type { ReactNode } from "react";
import AddToCartButton from "@/features/cart/AddToCartButton";
import GiftList from "@/features/products/GiftList";
import type { ProductKind, Variant } from "@/types/api";
import CardTabs from "./CardTabs";
import FactSheet from "./FactSheet";
import IncludedList from "./IncludedList";
import { performanceTab } from "./PerformancePanel";
import { deliverySheet, paperRows, technicalSheet } from "./factSheets";
import { type SpecRow, unitRows, withoutRows, unitSpecs } from "./specRows";
import DealBand from "@/components/ui/DealBand";

// La fiche d'un neuf scellé : la même mise en page que la carte d'une occasion (RefurbishedCard), fusionnée avec les
// caractéristiques. Les choix (stockage), les détails du gérant, les onglets, les articles offerts, puis l'ajout au panier tout en
// bas. Pas de phrase d'explication : des titres seulement.
export default function NewCard({
  variant,
  kind,
  specs: ofModel = [],
  options,
  alone = false,
  hideDeal = false,
}: {
  variant: Variant;
  kind: ProductKind;
  specs?: SpecRow[];
  options?: ReactNode;
  // La fiche d'un accessoire : sa page n'écrit ni la couleur sous la photo ni « Neuf scellé » à côté du titre, la carte le fait.
  alone?: boolean;
  hideDeal?: boolean;
}) {
  const specs = unitSpecs(ofModel, variant);
  const own = unitRows(variant);
  const color: SpecRow[] = alone && variant.options.Couleur ? [["Couleur", variant.options.Couleur]] : [];
  // Les lignes de l'appareil, puis celles du modèle qu'elles ne disent pas déjà.
  const rows = [...color, ...own, ...withoutRows(specs, own)];
  const technical = technicalSheet(rows, kind);
  const tabs = [
    ...(rows.length > 0 && (technical.keys?.length || technical.groups.length) ? [{ label: "Fiche technique", content: <FactSheet {...technical} plain /> }] : []),
    ...performanceTab(rows, variant.runs),
    // Un neuf n'a pas d'état à raconter : sa garantie va avec la livraison.
    { label: "Garantie et livraison", content: (
      <div className="flex flex-col gap-4">
        <IncludedList items={variant.included} />
        <FactSheet {...deliverySheet(variant.price, kind, paperRows(rows).filter(([label]) => label !== "Référence"))} />
      </div>
    ) },
  ];
  // Le texte libre du gérant, souvent absent.
  const details = variant.details ? <p className="min-w-0 break-words font-semibold">{variant.details}</p> : null;

  return (
    <article className="card neon-deco flex flex-col gap-4 p-5 lg:gap-2 lg:px-4 lg:py-3">
      {variant.featured && !hideDeal ? <DealBand /> : null}
      {/* Plus de prix en tête de carte (30/11, remarque de Mehdi) : il est en clair sur le bouton d'ajout au panier. */}
      {options || details || alone ? (
        <header className="space-y-2">
          {alone ? (
            <p className="font-display text-xl font-bold">
              Neuf <span className="text-sm font-semibold text-ink-muted">scellé</span>
            </p>
          ) : null}
          {options}
          {details}
        </header>
      ) : null}

      {/* La barre d'achat (`.buy-dock`) reste en bas de la fiche sur ordinateur ; sur téléphone et tablette, elle suit l'écran tant
          que la fiche est affichée (components.css). */}
      <div className="flex flex-col gap-4 lg:contents">
        <CardTabs tabs={tabs} />

        <GiftList gifts={variant.gifts} />
        <div className="buy-dock">
          <AddToCartButton variant={variant} />
        </div>
      </div>
    </article>
  );
}
