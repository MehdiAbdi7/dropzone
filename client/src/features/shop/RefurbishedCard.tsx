import type { ReactNode } from "react";
import { CheckIcon, SpecGlyph } from "@/components/ui/icons";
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
import CardTabs from "./CardTabs";
import FactSheet from "./FactSheet";
import FitHeight from "./FitHeight";
import IncludedList from "./IncludedList";
import { performanceTab } from "./PerformancePanel";
import { deliverySheet, type FactRow, type KeyFact, paperRows, technicalSheet } from "./factSheets";
import SpecList from "./SpecList";
import { specIcon } from "./series";
import { type SpecRow, chargeCycles, unitRows, withoutRows, unitSpecs } from "./specRows";
import GradeBadge from "./GradeBadge";
import DealBand from "@/components/ui/DealBand";

// « Aucune », avec la même rondelle verte que sur le schéma : la bonne nouvelle se voit d'un coup d'œil.
function NothingToReport({ children }: { children: ReactNode }) {
  return (
    <span className="all-good inline-flex items-center gap-2.5">
      {children}
      <span aria-hidden="true" className="grid size-5 place-items-center rounded-full bg-green text-white ring-3 ring-green/20">
        <CheckIcon size={13} />
      </span>
    </span>
  );
}

// La carte d'une affaire, fusionnée avec les caractéristiques (29/11, remarque de Mehdi) : le prix et la note, les détails du
// gérant, les limitations en rouge, le schéma avec sa légende et la batterie (visibles tout de suite), puis UN tableau de
// caractéristiques (la couleur, le stockage, la boîte, la garantie… de cet appareil, puis celles du modèle), les articles offerts
// et, tout en bas, l'ajout au panier de cet appareil précis. Ce qui n'est pas renseigné (note, batterie, boîte) ne s'affiche pas.
export default function RefurbishedCard({
  variant,
  kind,
  palette,
  specs: ofModel = [],
  options,
  action,
  roomy = false,
  hideDeal = false,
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
  // Dans la visionneuse, le ticket « Bonne affaire » est déjà en haut (28/12).
  hideDeal?: boolean;
}) {
  const specs = unitSpecs(ofModel, variant);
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

  const diagram = (
    <DeviceDiagram
      kind={diagramKind}
      replaced={zones.replaced}
      defects={zones.defects}
      replacedDots={zones.replacedDots}
      defectDots={zones.defectDots}
      intact={pristine && variant.limitations.length === 0}
    />
  );
  // Ce que montre le schéma, en toutes lettres : un carré bleu par pièce changée, un rond jaune par défaut. `named` : la case s'appelle
  // déjà « Pièces changées », on ne le répète pas à chaque ligne.
  // La même origine pour toutes les pièces : écrite une seule fois, à côté du titre, et la liste tient sur moins de lignes.
  const origins = new Set(variant.replacedParts.map((part) => partOrigin(variant, part)));
  const commonOrigin = variant.replacedParts.length > 1 && origins.size === 1 ? [...origins][0] : undefined;
  const partList = (named: boolean) =>
    variant.replacedParts.length > 0 ? (
      <ul className="space-y-1">
        {variant.replacedParts.map((part) => {
          const origin = commonOrigin ? undefined : partOrigin(variant, part);
          const words = [named ? null : ": pièce changée", origin].filter(Boolean).join(", ");
          return (
            <li key={part} className="flex items-baseline gap-2">
              <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-sm bg-blue" />
              <span>
                {part}
                {words ? <span className="font-normal text-ink-muted">{named ? ", " : " "}{words}</span> : null}
              </span>
            </li>
          );
        })}
      </ul>
    ) : null;
  const defects =
    variant.defects.length > 0 ? (
      <ul className="space-y-1">
        {variant.defects.map((defect) => (
          <li key={defect} className="flex items-baseline gap-2">
            <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-full bg-gold" />
            <span>{defect}</span>
          </li>
        ))}
      </ul>
    ) : null;
  // L'état d'abord (le schéma, les points et les pièces changées passent avant tout, 24/12), puis la fiche technique. Pas la
  // couleur dans les onglets : elle est écrite sous la photo.
  const technical = technicalSheet([...own.filter(([label]) => label !== "Cycle de charge"), ...modelRows], kind);
  const parts = partList(true);
  const papers = paperRows(own);
  const limitations =
    variant.limitations.length > 0 ? (
      <ul className="space-y-1">
        {variant.limitations.map((limitation) => (
          <li key={limitation} className="flex items-baseline gap-2">
            <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-full bg-red" />
            <span>{limitation}</span>
          </li>
        ))}
      </ul>
    ) : null;
  // Sous le schéma, ce qu'il y a sur l'appareil (26/12, demande de Mehdi) : les trois lignes sont toujours là, pour comparer d'un
  // coup d'œil deux appareils.
  // Chacune a sa couleur, la même que sur le schéma : bleu, jaune, rouge.
  const condition: [label: string, tone: "part" | "defect" | "limit", value: ReactNode][] = [
    ["Pièces changées", "part", parts ?? <NothingToReport>Aucune</NothingToReport>],
    ["Défauts visibles", "defect", defects ?? <NothingToReport>Aucun</NothingToReport>],
    ["Limites", "limit", limitations ?? <NothingToReport>Aucune</NothingToReport>],
  ];
  const cycles = chargeCycles(variant.details);
  const battery: KeyFact[] =
    typeof variant.batteryHealth === "number"
      ? [{ label: "Santé batterie", value: <BatteryGauge value={variant.batteryHealth} max={variant.batteryHealthMax} bare />, detail: cycles ? `${cycles} cycles de charge` : undefined }]
      : [];
  // Plus bas : la garantie, les papiers, puis le mot du gérant : souvent long, il ne bouscule pas les autres en dernier. La
  // référence n'en est pas : elle est avec le prix (27/12, remarque de Mehdi).
  const stateRows: FactRow[] = papers.filter(([label]) => label === "Garantie");
  stateRows.push(...papers.filter(([label]) => label !== "Garantie" && label !== "Référence"));
  if (details) stateRows.push(["Le mot du magasin", details]);
  const tabs = [
    {
      label: "État et garantie",
      content: (
        <FitHeight className="state-sheet">
          {/* Le schéma et ce qu'il montre restent collés, sur tous les écrans (26/12, demande de Mehdi). */}
          <div className="state-board">
            <div className="state-scan">
              {diagram}
              {/* La note, en haut à droite du schéma. */}
              {typeof variant.grade === "number" ? (
                <div className="state-grade">
                  <GradeBadge key={variant.reference} grade={variant.grade} />
                </div>
              ) : null}
            </div>
            <div className="state-summary">
              {battery.length > 0 ? <FactSheet keys={battery} groups={[]} /> : null}
              <dl className="state-list">
                {condition.map(([label, tone, value]) => (
                  <div key={label} data-tone={tone}>
                    <dt>
                      <SpecGlyph icon={specIcon(label)} size={15} />
                      {tone === "part" && commonOrigin ? `${label}, ${commonOrigin}` : label}
                    </dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          <FactSheet groups={stateRows.length > 0 ? [{ title: "Son état", rows: stateRows }] : []} />
        </FitHeight>
      ),
    },
    ...(own.length + modelRows.length > 0 ? [{ label: "Fiche technique", content: <FactSheet {...technical} plain /> }] : []),
    ...performanceTab([...own, ...modelRows], variant.runs),
    // « Fourni avec » est ici : le premier onglet tient juste dans l'écran d'un ordinateur.
    { label: "Livraison et paiement", content: (
      <div className="flex flex-col gap-4">
        <IncludedList items={variant.included} />
        <FactSheet {...deliverySheet(variant.price, kind)} />
      </div>
    ) },
  ];

  return (
    <article
      className="card neon-deco flex flex-col gap-4 px-4 py-5 lg:gap-2 lg:px-5 lg:py-2.5"
    >
      {variant.featured && !hideDeal ? <DealBand /> : null}
      {/* Plus de prix en tête de carte (30/11, remarque de Mehdi) : il est déjà en clair sur le bouton d'ajout au panier, en bas.
          La note passe sur la même ligne que les détails du gérant (« Comme neuf, vendu avec sa boîte d'origine »).
          Sans note (une annonce importée, souvent un PC) : rien, on n'invente pas de chiffre et on ne dit pas qu'il manque. */}
      {options || (roomy && details) || typeof variant.grade === "number" ? (
        // La grande carte de l'accueil : la note remonte à côté du schéma quand elle est seule, un texte passerait sous le schéma.
        // Dans une fiche à onglets, elle est déjà sur le schéma : sans choix à montrer, cette ligne disparaît sur ordinateur.
        <header className={`flex items-start justify-between gap-2 lg:gap-3 ${options || details ? "" : roomy ? "lg:-mb-12" : ""} ${options || roomy ? "" : "lg:hidden"}`}>
          <div className={`min-w-0 ${options ? "flex flex-1 flex-col gap-2" : "max-lg:space-y-1.5"}`}>
            {options}
            {/* Sous lg, la place à gauche de la note restait vide (20/12) : la couleur et le stockage de cet appareil (l'état
                est déjà en pastille sous le nom du modèle), puis son résumé.
                Sur ordinateur, le schéma remonte à cet endroit. */}
            {options ? null : <p className="font-display font-bold leading-tight lg:hidden">{summary || CONDITION_LABELS.refurbished}</p>}
            {roomy && details ? <p className="break-words font-semibold max-lg:mt-1">{details}</p> : null}
          </div>
          {/* Dans la fiche à onglets, la note est dans le bloc du schéma, sur tous les écrans (29/12). */}
          {roomy && typeof variant.grade === "number" ? (
            <div>
              <GradeBadge key={variant.reference} grade={variant.grade} />
            </div>
          ) : null}
        </header>
      ) : null}

      {/* La barre d'achat (`.buy-dock`) reste en bas de la fiche sur ordinateur ; sur téléphone et tablette, elle suit l'écran tant
          que la fiche est affichée (components.css). `key` : un autre appareil repart de zéro (jauge, panier), mais la puce qu'on
          vient de choisir reste sous le clavier. */}
      <div key={variant.reference} className="flex flex-col gap-4 lg:contents">
        {roomy ? (
          // La grande carte de l'accueil montre tout d'un coup.
          <>
            <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] lg:gap-5">
              {diagram}
              <div className="space-y-3 text-sm">
                {pristine && !limitations ? (
                  <p className="font-semibold">Aucune pièce changée, aucun défaut.</p>
                ) : (
                  <div className="space-y-1.5">
                    {partList(false)}
                    {defects}
                    {limitations}
                  </div>
                )}
                {typeof variant.batteryHealth === "number" ? <BatteryGauge value={variant.batteryHealth} max={variant.batteryHealthMax} /> : null}
              </div>
            </div>
            {ownRows.length + modelRows.length > 0 ? (
              <section aria-label="Caractéristiques de cet appareil" className="border-t border-line max-lg:pt-3 lg:pt-2.5">
                <h3 className="sr-only">Caractéristiques</h3>
                <SpecList rows={[...ownRows, ...modelRows]} compact roomy />
              </section>
            ) : null}
          </>
        ) : (
          <CardTabs tabs={tabs} />
        )}

        <GiftList gifts={variant.gifts} />
        {action ?? (
          <div className="buy-dock">
            <AddToCartButton variant={variant} />
          </div>
        )}
      </div>
    </article>
  );
}
