import type { ReactNode } from "react";
import { CheckIcon } from "@/components/ui/icons";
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
import ConditionPills from "./ConditionPills";
import CardTabs from "./CardTabs";
import FactSheet from "./FactSheet";
import { deliverySheet, type FactRow, type KeyFact, paperRows, technicalSheet } from "./factSheets";
import SpecList from "./SpecList";
import { type SpecRow, chargeCycles, unitRows, withoutRows } from "./specRows";
import GradeBadge from "./GradeBadge";

// « Aucune », avec une coche verte : la bonne nouvelle se voit d'un coup d'œil.
function NothingToReport({ children }: { children: ReactNode }) {
  return (
    <span className="all-good inline-flex items-center gap-1.5">
      {children}
      <CheckIcon size={18} className="text-green" />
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

  const diagram = (
    <DeviceDiagram
      kind={diagramKind}
      replaced={zones.replaced}
      defects={zones.defects}
      replacedDots={zones.replacedDots}
      defectDots={zones.defectDots}
    />
  );
  // Ce que montre le schéma, en toutes lettres : un carré bleu par pièce changée, un rond jaune par défaut. `named` : la case s'appelle
  // déjà « Pièces changées », on ne le répète pas à chaque ligne.
  const partList = (named: boolean) =>
    variant.replacedParts.length > 0 ? (
      <ul className="space-y-1">
        {variant.replacedParts.map((part) => {
          const origin = partOrigin(variant, part);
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
  // En grand : ce qui rassure (rien de changé, aucun défaut, la batterie, la garantie). Une pièce changée : « Aucun défaut » serait
  // trompeur à côté (24/12, remarque de Mehdi). Dessous, en toutes lettres : le mot du gérant, les pièces, les défauts, les papiers.
  const stateKeys: KeyFact[] = [];
  if (!parts) stateKeys.push({ label: "Pièces changées", value: <NothingToReport>Aucune</NothingToReport> });
  if (!parts && !defects) stateKeys.push({ label: "Défauts visibles", value: <NothingToReport>Aucun</NothingToReport> });
  if (typeof variant.batteryHealth === "number") {
    const cycles = chargeCycles(variant.details);
    stateKeys.push({ label: "Santé batterie", value: <BatteryGauge value={variant.batteryHealth} bare />, detail: cycles ? `${cycles} cycles de charge` : undefined });
  }
  for (const [label, value] of papers) if (label === "Garantie") stateKeys.push({ label, value });
  const stateRows: FactRow[] = [];
  if (details) stateRows.push(["Le mot du magasin", details]);
  if (parts) stateRows.push(["Pièces changées", parts]);
  if (defects) stateRows.push(["Défauts visibles", defects]);
  stateRows.push(...papers.filter(([label]) => label !== "Garantie"));
  const tabs = [
    {
      label: "État et garantie",
      short: "État",
      content: (
        <div className="state-sheet">
          <div className="state-scan">
            {diagram}
            {/* Sur ordinateur, la note est sur le schéma ; sur téléphone, elle est en tête de fiche. */}
            {typeof variant.grade === "number" ? (
              <div className="state-grade">
                <GradeBadge key={variant.reference} grade={variant.grade} />
              </div>
            ) : null}
          </div>
          <FactSheet keys={stateKeys} groups={stateRows.length > 0 ? [{ title: "Son état", rows: stateRows }] : []} />
        </div>
      ),
    },
    ...(own.length + modelRows.length > 0 ? [{ label: "Fiche technique", content: <FactSheet {...technical} /> }] : []),
    { label: "Livraison et paiement", follows: true, content: <FactSheet {...deliverySheet(variant.price, kind)} /> },
  ];

  return (
    <article
      className="card neon-deco flex flex-col gap-4 px-4 py-5 lg:gap-2 lg:px-5 lg:py-2.5"
    >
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
            {state}
            {roomy && details ? <p className="break-words font-semibold max-lg:mt-1">{details}</p> : null}
          </div>
          {typeof variant.grade === "number" ? (
            <div className={roomy ? undefined : "lg:hidden"}>
              <GradeBadge key={variant.reference} grade={variant.grade} />
            </div>
          ) : null}
        </header>
      ) : (
        state
      )}

      {variant.limitations.length > 0 ? (
        // Sur ordinateur, tout sur une ligne : la place va aux onglets.
        <div role="note" className="rounded-lg border border-red bg-red-soft p-3 text-sm lg:flex lg:flex-wrap lg:gap-x-2.5 lg:py-1.5">
          <p className="font-bold text-red">
            {variant.limitations.length > 1 ? "Limitations de cet appareil" : "Limitation de cet appareil"}
          </p>
          <ul className="mt-1 list-disc pl-5 lg:mt-0 lg:list-none lg:pl-0">
            {variant.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        </div>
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
                {pristine ? (
                  <p className="font-semibold">Aucune pièce changée, aucun défaut.</p>
                ) : (
                  <div className="space-y-1.5">
                    {partList(false)}
                    {defects}
                  </div>
                )}
                {typeof variant.batteryHealth === "number" ? <BatteryGauge value={variant.batteryHealth} /> : null}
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
