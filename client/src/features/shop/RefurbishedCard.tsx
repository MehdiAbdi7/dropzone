import type { ReactNode } from "react";
import { type Palette, swatchOf } from "@/config/colors";
import AddToCartButton from "@/features/cart/AddToCartButton";
import BatteryGauge from "@/features/products/BatteryGauge";
import { defectTip } from "@/features/products/ConditionReport";
import GiftList from "@/features/products/GiftList";
import type { ProductKind, Variant } from "@/types/api";
import { partOrigin } from "./dealLabels";
import DeviceDiagram from "./DeviceDiagram";
import { diagramKindOf } from "./diagramShapes";
import { zonesOf } from "./diagramZones";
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
}: {
  variant: Variant;
  kind: ProductKind;
  palette: Palette;
  // Les caractéristiques du modèle, à fondre dans la carte (modelSpecs).
  specs?: SpecRow[];
  // Un autre bouton en bas de la carte (l'accueil, 30/11 : « Voir l'appareil ») ; sans lui, l'ajout au panier de cet appareil.
  action?: ReactNode;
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
  // Les lignes de l'appareil (couleur, stockage, boîte, garantie…), toujours là ; celles du modèle (écran, puce…) suivent sur
  // téléphone, mais sur ordinateur elles passent dans le tableau pleine largeur sous la visionneuse (voir ProductFacts).
  const ownRows: [string, ReactNode][] = [...colorRow, ...own];
  const modelRows = withoutRows(specs, own);

  return (
    <article className="card neon-edge grid gap-4 p-5 pl-6 lg:gap-3 lg:p-4 lg:pl-5">
      {/* Plus de prix en tête de carte (30/11, remarque de Mehdi) : il est déjà en clair sur le bouton d'ajout au panier, en bas.
          La note passe sur la même ligne que les détails du gérant (« Comme neuf, vendu avec sa boîte d'origine »).
          Sans note (une annonce importée, souvent un PC) : rien, on n'invente pas de chiffre et on ne dit pas qu'il manque. */}
      {variant.details || typeof variant.grade === "number" ? (
        <header className="flex items-start justify-between gap-3">
          <p className="min-w-0 break-words font-semibold">{variant.details}</p>
          {typeof variant.grade === "number" ? (
            <p className="ml-auto flex shrink-0 items-baseline gap-1.5 leading-none" aria-label={`État ${variant.grade} sur 10`}>
              <span className="font-display text-2xl font-bold tabular-nums">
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

      <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)]">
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
              {variant.defects.map((defect) => {
                const tip = defectTip(defect);
                return (
                  <li key={defect} className="flex items-baseline gap-2">
                    <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-full bg-red" />
                    <span>
                      {defect}
                      {tip ? <span className="text-ink-muted"> ({tip})</span> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {typeof variant.batteryHealth === "number" ? <BatteryGauge value={variant.batteryHealth} /> : null}
        </div>
      </div>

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
      {action ?? <AddToCartButton variant={variant} />}
    </article>
  );
}
