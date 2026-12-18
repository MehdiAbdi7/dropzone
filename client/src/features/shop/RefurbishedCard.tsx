import type { ReactNode } from "react";
import { type Palette, swatchOf } from "@/config/colors";
import AddToCartButton from "@/features/cart/AddToCartButton";
import BatteryGauge from "@/features/products/BatteryGauge";
import GiftList from "@/features/products/GiftList";
import type { ProductKind, Variant } from "@/types/api";
import { partOrigin } from "./dealLabels";
import DeviceDiagram from "./DeviceDiagram";
import { diagramKindOf } from "./diagramShapes";
import { zonesOf } from "./diagramZones";
import BudgetNote from "./BudgetNote";
import SpecList from "./SpecList";
import { type SpecRow, unitRows, withoutRows } from "./specRows";

// La carte d'une affaire, fusionnée avec les caractéristiques (29/11, remarque de Mehdi) : le prix et la note, les détails du
// gérant, les limitations en rouge, le schéma avec sa légende et la batterie (visibles tout de suite), puis UN tableau de
// caractéristiques (la couleur, le stockage, la boîte, la garantie… de cet appareil, puis celles du modèle), les articles offerts
// et, tout en bas, l'ajout au panier de cet appareil précis. Ce qui n'est pas renseigné (note, batterie, boîte) ne s'affiche pas.
export default function RefurbishedCard({
  variant,
  kind,
  palette,
  specs = [],
  action,
  roomy = false,
}: {
  variant: Variant;
  kind: ProductKind;
  palette: Palette;
  // Les caractéristiques du modèle, à fondre dans la carte (modelSpecs).
  specs?: SpecRow[];
  // Un autre bouton en bas de la carte (l'accueil, 30/11 : « Voir l'appareil ») ; sans lui, l'ajout au panier de cet appareil.
  action?: ReactNode;
  // Sur ordinateur, une carte plus grande : le schéma des deux téléphones, le texte et le tableau (18/12, remarque de Mehdi :
  // « trop petit » sur l'accueil). Les pages produit gardent la carte compacte, pensée pour tout voir sans défiler.
  roomy?: boolean;
}) {
  const color = variant.options.Couleur;
  const swatch = color ? swatchOf(color, palette) : null;
  const zones = zonesOf(variant, kind);
  const diagramKind = diagramKindOf(kind);
  const pristine = variant.replacedParts.length === 0 && variant.defects.length === 0;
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
    <article
      className={`card neon-deco flex flex-col gap-4 p-5 ${roomy ? "lg:gap-3 lg:px-5 lg:py-4" : "lg:gap-2 lg:px-4 lg:py-3"}`}
    >
      <BudgetNote price={variant.price} />
      {/* Plus de prix en tête de carte (30/11, remarque de Mehdi) : il est déjà en clair sur le bouton d'ajout au panier, en bas.
          La note passe sur la même ligne que les détails du gérant (« Comme neuf, vendu avec sa boîte d'origine »).
          Sans note (une annonce importée, souvent un PC) : rien, on n'invente pas de chiffre et on ne dit pas qu'il manque. */}
      {variant.details || typeof variant.grade === "number" ? (
        <header className="flex items-start justify-between gap-3">
          <p className="min-w-0 break-words font-semibold">{variant.details}</p>
          {typeof variant.grade === "number" ? (
            <p className="ml-auto flex shrink-0 items-baseline gap-1.5 leading-none" aria-label={`État ${variant.grade} sur 10`}>
              <span className={`font-display text-2xl font-bold tabular-nums ${roomy ? "lg:text-3xl" : ""}`}>
                {variant.grade}
                <span className="text-base text-ink-muted">/10</span>
              </span>
              <span className="text-xs text-ink-muted">état</span>
            </p>
          ) : null}
        </header>
      ) : null}

      {variant.limitations.length > 0 ? (
        <div role="note" className="rounded-lg border border-red bg-red-soft p-3 text-sm">
          <p className="font-bold text-red">
            {variant.limitations.length > 1 ? "Limitations de cet appareil" : "Limitation de cet appareil"}
          </p>
          <ul className="mt-1 list-disc pl-5">
            {variant.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div
        className={`grid items-center gap-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] ${roomy ? "lg:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] lg:gap-5" : "lg:grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)]"}`}
      >
        <DeviceDiagram
          kind={diagramKind}
          replaced={zones.replaced}
          defects={zones.defects}
          replacedDots={zones.replacedDots}
          defectDots={zones.defectDots}
        />
        <div className="space-y-3 text-sm">
          {pristine ? (
            <p className="font-semibold">Aucune pièce changée, aucun défaut.</p>
          ) : (
            <ul className="space-y-1.5">
              {variant.replacedParts.map((part) => {
                const origin = partOrigin(variant, part);
                return (
                  <li key={part} className="flex items-baseline gap-2">
                    <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-sm border-2 border-blue bg-blue-soft" />
                    <span>
                      {part} <span className="text-ink-muted">: pièce changée{origin ? `, ${origin}` : ""}</span>
                    </span>
                  </li>
                );
              })}
              {variant.defects.map((defect) => (
                <li key={defect} className="flex items-baseline gap-2">
                  <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-full bg-amber" />
                  <span>{defect}</span>
                </li>
              ))}
            </ul>
          )}
          {typeof variant.batteryHealth === "number" ? <BatteryGauge value={variant.batteryHealth} /> : null}
        </div>
      </div>

      {ownRows.length + modelRows.length > 0 ? (
        <section aria-label="Caractéristiques de cet appareil" className={`border-t border-line pt-3 ${roomy ? "lg:pt-2.5" : "lg:pt-1.5"}`}>
          <h3 className="mb-1 font-display text-lg font-bold">Caractéristiques</h3>
          <SpecList rows={[...ownRows, ...modelRows]} compact roomy={roomy} />
        </section>
      ) : null}

      <GiftList gifts={variant.gifts} />
      {action ?? (
        <div className="buy-dock">
          <AddToCartButton variant={variant} />
        </div>
      )}
    </article>
  );
}
