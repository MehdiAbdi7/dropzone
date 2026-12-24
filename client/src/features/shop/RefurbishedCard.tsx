import type { ReactNode } from "react";
import { CONDITION_LABELS } from "@/config/catalog";
import { type Palette, swatchOf } from "@/config/colors";
import AddToCartButton from "@/features/cart/AddToCartButton";
import BatteryGauge from "@/features/products/BatteryGauge";
import GiftList from "@/features/products/GiftList";
import type { ProductKind, Variant } from "@/types/api";
import { partOrigin } from "./dealLabels";
import DeviceDiagram from "./DeviceDiagram";
import { diagramKindOf } from "./diagramShapes";
import { zonesOf } from "./diagramZones";
import BuyAssurances from "./BuyAssurances";
import ConditionPills from "./ConditionPills";
import SpecList from "./SpecList";
import { type SpecRow, chargeCycles, unitRows, withoutRows } from "./specRows";
import GradeBadge from "./GradeBadge";

// La carte d'une affaire, fusionnée avec les caractéristiques (29/11, remarque de Mehdi) : le prix et la note, les détails du
// gérant, les limitations en rouge, le schéma avec sa légende et la batterie (visibles tout de suite), puis UN tableau de
// caractéristiques (la couleur, le stockage, la boîte, la garantie… de cet appareil, puis celles du modèle), les articles offerts
// et, tout en bas, l'ajout au panier de cet appareil précis. Ce qui n'est pas renseigné (note, batterie, boîte) ne s'affiche pas.
export default function RefurbishedCard({
  variant,
  kind,
  palette,
  specs = [],
  options,
  action,
  roomy = false,
}: {
  variant: Variant;
  kind: ProductKind;
  palette: Palette;
  // Les caractéristiques du modèle, à fondre dans la carte (modelSpecs).
  specs?: SpecRow[];
  // Les puces des autres appareils (UnitPicker), en tête de carte comme le stockage d'un neuf.
  options?: ReactNode;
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
  // Le nombre de cycles est rangé dans le tableau : il ne se répète pas en tête de fiche.
  const details = chargeCycles(variant.details) === null ? variant.details : null;
  const summary = [color, variant.options.Stockage].filter(Boolean).join(" · ");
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

  // À côté de la note quand il y en a une : sur une ligne à elles, les pastilles poussaient le prix derrière la barre du bas.
  const state = action ? null : <ConditionPills variant={variant} />;

  return (
    <article
      className={`card neon-deco flex flex-col gap-4 px-4 py-5 lg:gap-2 lg:px-5 lg:py-2.5`}
    >
      {/* Plus de prix en tête de carte (30/11, remarque de Mehdi) : il est déjà en clair sur le bouton d'ajout au panier, en bas.
          La note passe sur la même ligne que les détails du gérant (« Comme neuf, vendu avec sa boîte d'origine »).
          Sans note (une annonce importée, souvent un PC) : rien, on n'invente pas de chiffre et on ne dit pas qu'il manque. */}
      {options || details || typeof variant.grade === "number" ? (
        // La note remonte à côté du schéma seulement quand elle est seule : un texte passerait sous le schéma.
        <header className={`flex items-start justify-between gap-2 lg:gap-3 ${options || details ? "" : "lg:-mb-12"}`}>
          <div className={`min-w-0 ${options ? "flex-1 space-y-2" : "max-lg:space-y-1.5"}`}>
            {options}
            {/* Sous lg, la place à gauche de la note restait vide (20/12) : la couleur et le stockage de cet appareil (l'état
                est déjà en pastille sous le nom du modèle), puis son résumé.
                Sur ordinateur, le schéma remonte à cet endroit. */}
            {options ? null : <p className="font-display font-bold leading-tight lg:hidden">{summary || CONDITION_LABELS.refurbished}</p>}
            {state}
            {details ? <p className="break-words font-semibold max-lg:mt-1">{details}</p> : null}
          </div>
          {typeof variant.grade === "number" ? (
            <GradeBadge key={variant.reference} grade={variant.grade} />
          ) : null}
        </header>
      ) : (
        state
      )}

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

      {/* La barre d'achat ne flotte que dans ce bloc (`.buy-dock`) : elle ne couvre jamais ce qui est au-dessus. `key` : un autre
          appareil repart de zéro (jauge, panier), mais la puce qu'on vient de choisir reste sous le clavier. */}
      <div key={variant.reference} className="flex flex-col gap-4 lg:contents">
        <div
          className={`grid items-center gap-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] ${roomy ? "lg:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] lg:gap-5" : "lg:grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] lg:gap-4"}`}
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
                    <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-full bg-gold" />
                    <span>{defect}</span>
                  </li>
                ))}
              </ul>
            )}
            {typeof variant.batteryHealth === "number" ? <BatteryGauge value={variant.batteryHealth} /> : null}
          </div>
        </div>

        {ownRows.length + modelRows.length > 0 ? (
          // Sur téléphone, les caractéristiques passent avant le schéma (23/12, remarque de Mehdi) : juste sous la photo, il
          // gâchait l'aperçu de l'appareil. L'accueil (`action`) garde le schéma en tête.
          <section aria-label="Caractéristiques de cet appareil" className={`border-line lg:border-t ${roomy ? "lg:pt-2.5" : "lg:pt-2"} ${action ? "max-lg:border-t max-lg:pt-3" : "max-lg:-order-1"}`}>
            <h3 className="sr-only">Caractéristiques</h3>
            <SpecList rows={[...ownRows, ...modelRows]} compact roomy={roomy} />
          </section>
        ) : null}

        <GiftList gifts={variant.gifts} />
        {action ?? (
          <>
            <div className="buy-dock">
              <AddToCartButton variant={variant} />
            </div>
            <BuyAssurances warrantyMonths={variant.warrantyMonths} />
          </>
        )}
      </div>
    </article>
  );
}
