import { type Palette, swatchOf } from "@/config/colors";
import AddToCartButton from "@/features/cart/AddToCartButton";
import BatteryGauge from "@/features/products/BatteryGauge";
import { defectTip } from "@/features/products/ConditionReport";
import GiftList from "@/features/products/GiftList";
import { formatPrice } from "@/lib/format";
import type { ProductKind, Variant } from "@/types/api";
import { boxLabel, dealFacts, gradeLabel, partOrigin } from "./dealLabels";
import DeviceDiagram from "./DeviceDiagram";
import { diagramKindOf } from "./diagramShapes";
import { zonesOf } from "./diagramZones";

// La carte d'une affaire (refonte « le verdict d'abord », 29/11, choix de Mehdi) :
//   1. en tête, le verdict : le mot de l'état avec sa note, puis des puces (batterie, boîte, garantie) ;
//   2. les limitations en rouge, ce qui empêche un usage, toujours visibles ;
//   3. le prix collé au bouton d'achat (collant en bas de l'écran sur téléphone) ;
//   4. le détail replié : pièces changées (en bleu, rassurant) et défauts (en rouge) séparés, le schéma avec la batterie ;
//   5. les articles offerts.
// Les défauts s'ouvrent d'eux-mêmes : on ne cache pas ce qui pèse dans la décision.
export default function RefurbishedCard({
  variant,
  kind,
  palette,
}: {
  variant: Variant;
  kind: ProductKind;
  palette: Palette;
}) {
  const { Couleur: color, ...otherOptions } = variant.options;
  const swatch = color ? swatchOf(color, palette) : null;
  const zones = zonesOf(variant, kind);
  const diagramKind = diagramKindOf(kind);
  const box = boxLabel(variant.withBox);
  const facts = dealFacts(variant);
  const verdict = gradeLabel(variant.grade);
  const hasGrade = typeof variant.grade === "number";
  const hasBattery = typeof variant.batteryHealth === "number";
  const replaced = variant.replacedParts.length;
  const defects = variant.defects.length;

  return (
    <article className="card neon-edge grid gap-4 p-5 pl-6">
      <header className="space-y-3">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {color ? (
            <span className="inline-flex items-center gap-1.5 font-semibold">
              {swatch ? (
                <span aria-hidden="true" className="size-3.5 rounded-full border border-black/20" style={{ background: swatch }} />
              ) : null}
              {color}
            </span>
          ) : null}
          {Object.values(otherOptions).map((value) => (
            <span key={value} className="text-ink-muted">
              · {value}
            </span>
          ))}
        </p>

        {/* Le verdict : un mot et la note. Une annonce sans note (souvent un PC) : on le dit, on n'invente pas de chiffre. */}
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {hasGrade ? (
            <>
              <span className="font-display text-2xl font-bold">{verdict}</span>
              <span className="text-sm font-semibold text-ink-muted" aria-label={`État ${variant.grade} sur 10`}>
                {variant.grade}/10
              </span>
            </>
          ) : (
            <span className="text-sm font-semibold text-ink-muted">Note d&apos;état non précisée</span>
          )}
        </p>

        <ul className="flex flex-wrap gap-2 text-sm font-semibold">
          <li className="rounded-full border border-line px-3 py-1">{hasBattery ? `Batterie ${variant.batteryHealth} %` : "Batterie non mesurée"}</li>
          {box ? <li className="rounded-full border border-line px-3 py-1">{box}</li> : null}
          {facts.map((fact) => (
            <li key={fact} className="rounded-full border border-line px-3 py-1">
              {fact}
            </li>
          ))}
        </ul>
      </header>

      {/* Les détails du gérant (« Comme neuf, vendu avec sa boîte d'origine »). */}
      {variant.details ? <p className="break-words font-semibold">{variant.details}</p> : null}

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

      {/* Le prix collé au bouton : sur téléphone, cette ligne reste en bas de l'écran pendant qu'on lit les détails. */}
      <div className="card sticky bottom-3 z-10 grid gap-3 p-3 shadow-lg md:static md:border-0 md:p-0 md:shadow-none">
        <p className="font-display text-2xl font-bold">
          {formatPrice(variant.price)} <span className="text-sm font-semibold text-ink-muted">TTC</span>
        </p>
        <AddToCartButton variant={variant} />
      </div>

      <div className="grid gap-2">
        <Section title="Pièces changées" count={replaced} none="Aucune pièce changée" open={false} tone="blue">
          <ul className="space-y-1.5 text-sm">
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
          </ul>
        </Section>

        <Section title="Défauts" count={defects} none="Aucun défaut" open tone="red">
          <ul className="space-y-1.5 text-sm">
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
        </Section>

        <details className="group rounded-lg border border-line" open={defects > 0}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 font-semibold">
            <span>Schéma de l&apos;appareil</span>
            <span aria-hidden="true" className="text-ink-muted transition-transform group-open:rotate-90">
              ›
            </span>
          </summary>
          <div className="grid items-center gap-4 border-t border-line p-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
            <DeviceDiagram
              kind={diagramKind}
              replaced={zones.replaced}
              defects={zones.defects}
              replacedDots={zones.replacedDots}
              defectDots={zones.defectDots}
            />
            <div className="space-y-3 text-sm">
              {replaced === 0 && defects === 0 ? <p className="font-semibold">Aucune pièce changée, aucun défaut.</p> : null}
              {hasBattery ? <BatteryGauge value={variant.batteryHealth as number} /> : <p className="text-ink-muted">Batterie : non mesurée</p>}
            </div>
          </div>
        </details>
      </div>

      <GiftList gifts={variant.gifts} />
    </article>
  );
}

// Une section repliable : « Pièces changées (2) ». À zéro, une simple ligne sans flèche (rien à déplier).
function Section({
  title,
  count,
  none,
  open,
  tone,
  children,
}: {
  title: string;
  count: number;
  none: string;
  open: boolean;
  tone: "blue" | "red";
  children: React.ReactNode;
}) {
  if (count === 0) {
    return <p className="rounded-lg border border-line p-3 text-sm font-semibold text-ink-muted">{none}</p>;
  }
  return (
    <details className="group rounded-lg border border-line" open={open}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 font-semibold">
        <span className={tone === "red" ? "text-red" : "text-blue-ink"}>
          {title} ({count})
        </span>
        <span aria-hidden="true" className="text-ink-muted transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      <div className="border-t border-line p-3">{children}</div>
    </details>
  );
}
